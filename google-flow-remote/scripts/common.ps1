# Shared helpers (dot-sourced). Compatible with Windows PowerShell 5.1 and PowerShell 7.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # the PS 5.1 progress bar makes downloads 10-50x slower
$script:Root = Split-Path -Parent $PSScriptRoot
if ($env:GFR_HOME) { $script:Home_ = $env:GFR_HOME } else { $script:Home_ = Join-Path $env:LOCALAPPDATA 'GoogleFlowRemote' }
$script:LogDir = Join-Path $script:Home_ 'logs'

function Say($msg, $color = 'White') { Write-Host $msg -ForegroundColor $color }
function Fail($msg) { Say "`nERROR: $msg" Red; Say 'Nothing was changed on your Google account.' DarkGray; Read-Host 'Press Enter to close'; exit 1 }

function Get-NodeVersion {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if (-not $cmd) { return $null }
  $v = (& node -v) -replace '^v', ''
  try { return [version]$v } catch { return $null }
}
function Test-NodeOk { $v = Get-NodeVersion; return ($v -and $v -ge [version]'22.13.0') }

function Find-Browser {
  $c = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
  )
  foreach ($p in $c) { if ($p -and (Test-Path $p)) { return $p } }
  return $null
}

function Find-Cloudflared {
  $local = Join-Path $script:Root 'bin\cloudflared.exe'
  if (Test-Path $local) { return $local }
  $cmd = Get-Command cloudflared -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  return $null
}

function Read-Config {
  $f = Join-Path $script:Home_ 'config.json'
  if (-not (Test-Path $f)) { return $null }
  return Get-Content $f -Raw | ConvertFrom-Json
}


# ---------------- storage safety: everything lives on the Windows system drive (normally C:) ----------------
function Get-PathRoot([string]$p) {
  if ($p -match '^([A-Za-z]):[\\/]') { return ($Matches[1].ToUpper() + ':') }
  if ($p -match '^[\\/]{2}') { return 'UNC' }
  return $null
}
function Test-OnSystemDrive([string]$p) {
  $sys = $env:SystemDrive; if (-not $sys) { $sys = 'C:' }
  $r = Get-PathRoot $p
  return [bool]($r -and ($r -eq $sys.ToUpper()))
}
function Test-WritableDir([string]$dir) {
  try {
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    $f = Join-Path $dir ('.write-test-' + [guid]::NewGuid().ToString('N'))
    [IO.File]::WriteAllText($f, 'ok')
    $ok = ([IO.File]::ReadAllText($f) -eq 'ok')
    Remove-Item $f -Force
    return $ok
  } catch { return $false }
}

# TEMP/TMP must be set BEFORE Node, Playwright or Chrome start (Chrome reads TMP first, Node/Playwright read TEMP).
function Set-SafeTemp {
  $tmp = Join-Path $script:Home_ 'Temp'
  if (-not (Test-WritableDir $tmp)) { Fail "Cannot create or write the temp folder: $tmp" }
  $env:TEMP = $tmp; $env:TMP = $tmp; $env:TMPDIR = $tmp
  # tidy leftovers from earlier browser runs (only our own temp folder, only old items)
  Get-ChildItem -Path $tmp -Directory -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -match '^(playwright|chrome_|scoped_dir|\.org\.chromium)' -and $_.LastWriteTime -lt (Get-Date).AddDays(-1) } |
    Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
}

# Environment overrides that point off the system drive (for example to a missing D: drive) are dropped for this run.
function Clear-OffDriveOverrides {
  $names = 'FLOW_DATA_DIR', 'FLOW_PROFILE_DIR', 'FLOW_STATE_FILE', 'FLOW_DATABASE_FILE', 'FLOW_DOWNLOAD_DIR', 'GFR_DOWNLOAD_DIR', 'GFR_UPLOAD_DIR', 'GFR_HOME', 'FLOW_BROWSER_EXECUTABLE', 'CHROME_PATH', 'npm_config_cache'
  $removed = @()
  foreach ($n in $names) {
    $v = [Environment]::GetEnvironmentVariable($n, 'Process')
    if ($v -and -not (Test-OnSystemDrive $v)) {
      [Environment]::SetEnvironmentVariable($n, $null, 'Process')
      $removed += "$n=$v"
    }
  }
  return $removed
}

function Join-Win([string]$a, [string]$b) { return ($a.TrimEnd('\', '/') + '\' + $b) }   # Windows-style join (also works for paths that Join-Path cannot resolve)
function Get-DefaultFlowData {
  $up = $env:USERPROFILE
  if ($up -and (Test-OnSystemDrive $up)) { return (Join-Win $up '.google-flow-creator') }
  return (Join-Path $script:Home_ 'FlowData')
}

# Pure function: decides the storage folders. Existing folders on the system drive are KEPT (this preserves the Google login profile).
function Resolve-StoragePaths($cfg) {
  $changes = @()
  $defFlow = Get-DefaultFlowData
  $flow = [string]$cfg.flowDataDir
  if (-not $flow -or -not (Test-OnSystemDrive $flow)) { $changes += "flowDataDir: '$flow' -> '$defFlow'"; $flow = $defFlow }
  $dl = [string]$cfg.downloadDir
  if (-not $dl -or -not (Test-OnSystemDrive $dl)) { $new = Join-Win $flow 'downloads'; $changes += "downloadDir: '$dl' -> '$new'"; $dl = $new }
  $up = [string]$cfg.uploadDir
  if (-not $up -or -not (Test-OnSystemDrive $up)) { $new = Join-Win $flow 'uploads'; $changes += "uploadDir: '$up' -> '$new'"; $up = $new }
  return [pscustomobject]@{ flowDataDir = $flow; downloadDir = $dl; uploadDir = $up; changes = $changes; oldFlowDataDir = [string]$cfg.flowDataDir }
}

function Save-Config($cfg) {
  $f = Join-Path $script:Home_ 'config.json'
  $json = $cfg | ConvertTo-Json -Depth 6
  [IO.File]::WriteAllText($f, $json, (New-Object Text.UTF8Encoding($false)))   # UTF-8 without BOM
}

# Run at every start: fix off-drive settings, keep the login profile, create folders, prove they are writable.
function Invoke-StorageCheck([switch]$Quiet) {
  $removed = Clear-OffDriveOverrides
  foreach ($r in $removed) { Say "Ignoring environment setting that is not on the system drive: $r" Yellow }
  $cfg = Read-Config
  if (-not $cfg) { Fail 'No config found. Run 1-Install.cmd first.' }
  $res = Resolve-StoragePaths $cfg
  if ($res.changes.Count -gt 0) {
    foreach ($ch in $res.changes) { Say "Moving setting off a non-system drive: $ch" Yellow }
    $oldProfile = if ($res.oldFlowDataDir) { Join-Win $res.oldFlowDataDir 'browser-profile' } else { $null }
    $newProfile = Join-Win $res.flowDataDir 'browser-profile'
    if (Test-WritableDir $res.flowDataDir) {
      if ($oldProfile -and (Test-Path $oldProfile) -and -not (Test-Path $newProfile) -and (Get-Command robocopy -ErrorAction SilentlyContinue)) {
        Say 'Copying your existing Google login profile to the new location...' Cyan
        & robocopy $oldProfile $newProfile /E /COPY:DAT /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
      } elseif ($oldProfile) { Say 'Old login profile is not reachable; you will need to sign in to Google once again.' Yellow }
    }
    $cfg.flowDataDir = $res.flowDataDir; $cfg.downloadDir = $res.downloadDir; $cfg.uploadDir = $res.uploadDir
    Save-Config $cfg
  }
  $checks = @(
    @('Program data', $script:Home_),
    @('Temp (TEMP/TMP)', $env:TEMP),
    @('Logs', $script:LogDir),
    @('Flow data', $res.flowDataDir),
    @('Browser profile (Google login)', (Join-Win $res.flowDataDir 'browser-profile')),
    @('Downloads (images/videos)', $res.downloadDir),
    @('Reference uploads', $res.uploadDir)
  )
  $bad = 0
  foreach ($c in $checks) {
    $ok = Test-WritableDir $c[1]
    if (-not $ok) { $bad++ }
    if (-not $Quiet -or -not $ok) { Say ('  {0,-34} {1}  {2}' -f $c[0], $(if ($ok) { '[OK]  ' } else { '[FAIL]' }), $c[1]) $(if ($ok) { 'Green' } else { 'Red' }) }
  }
  if ($bad -gt 0) { Fail "$bad folder(s) are missing or not writable (see [FAIL] above). Fix permissions or free disk space on the system drive." }
  return $res
}
