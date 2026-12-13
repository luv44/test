# DISABLE Google Flow Remote. Stops the server and tunnel, revokes all connector access, rotates the exposed
# passcode / API key, disables the start scripts (source code is kept), and - ONLY after you type an approval -
# removes the saved Google login from the DEDICATED browser profile. Compatible with Windows PowerShell 5.1.
param([switch]$NoPause)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

function Say($m, $c = 'White') { Write-Host $m -ForegroundColor $c }

function Get-HomeDir { if ($env:GFR_HOME) { return $env:GFR_HOME } else { return (Join-Path $env:LOCALAPPDATA 'GoogleFlowRemote') } }

function New-RandomBytes([int]$n) { $b = New-Object byte[] $n; $r = [Security.Cryptography.RandomNumberGenerator]::Create(); $r.GetBytes($b); $r.Dispose(); return $b }
function New-Passcode {
  $alpha = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; $out = ''
  while ($out.Length -lt 12) { $b = (New-RandomBytes 1)[0]; if ($b -lt 248) { $out += $alpha[$b % 31] } }
  return ($out.Substring(0, 4) + '-' + $out.Substring(4, 4) + '-' + $out.Substring(8, 4))
}
function New-Token { return ([Convert]::ToBase64String((New-RandomBytes 32)).TrimEnd('=').Replace('+', '-').Replace('/', '_')) }
function New-Hex32 { $sb = New-Object Text.StringBuilder; foreach ($b in (New-RandomBytes 32)) { [void]$sb.Append($b.ToString('x2')) }; return $sb.ToString() }

# Only a folder named browser-profile inside our own data folder may ever be deleted - never a normal browser profile.
function Test-SafeProfilePath([string]$path) {
  if (-not $path) { return $false }
  $p = $path.TrimEnd('\', '/')
  if ($p -match '(?i)[\\/](Google[\\/]Chrome|Microsoft[\\/]Edge|Chromium|BraveSoftware|Mozilla)[\\/]') { return $false }
  if ($p -match '(?i)User Data') { return $false }
  return [bool]($p -match '(?i)[\\/](\.google-flow-creator|GoogleFlowRemote[\\/]FlowData)[\\/]browser-profile$')
}

function Get-ProfilePath($cfg) {
  $flow = $null
  if ($cfg -and $cfg.flowDataDir) { $flow = [string]$cfg.flowDataDir }
  if (-not $flow) { $flow = (Join-Path $env:USERPROFILE '.google-flow-creator') }
  return ($flow.TrimEnd('\', '/') + '\browser-profile')
}

function Write-JsonNoBom($obj, [string]$file) {
  [IO.File]::WriteAllText($file, ($obj | ConvertTo-Json -Depth 6), (New-Object Text.UTF8Encoding($false)))
}

# Replace passcode, static API key and signing key with new random values (never printed). Clears a named-tunnel token.
function Invoke-RotateSecrets([string]$homeDir) {
  $f = Join-Path $homeDir 'config.json'
  if (-not (Test-Path $f)) { return $false }
  $cfg = (Get-Content $f -Raw).TrimStart([char]0xFEFF) | ConvertFrom-Json
  $cfg | Add-Member -NotePropertyName passcode -NotePropertyValue (New-Passcode) -Force
  $cfg | Add-Member -NotePropertyName staticToken -NotePropertyValue (New-Token) -Force
  $cfg | Add-Member -NotePropertyName signingKey -NotePropertyValue (New-Hex32) -Force
  if ($cfg.tunnel -and $cfg.tunnel.token) { $cfg.tunnel.token = '' }
  Write-JsonNoBom $cfg $f
  return $true
}

# All OAuth clients, access tokens and refresh tokens live in oauth.json: deleting it revokes every connector.
function Invoke-RevokeTokens([string]$homeDir) {
  $n = 0
  foreach ($name in 'oauth.json', 'oauth.json.tmp') { $p = Join-Path $homeDir $name; if (Test-Path $p) { Remove-Item $p -Force; $n++ } }
  return $n
}

# Rename (not delete) every start / secret-printing entry point so the source stays for future fixes.
function Invoke-DisableStartScripts([string]$root) {
  $done = @()
  foreach ($rel in '2-Start.cmd', 'scripts\start.ps1', '3-Setup-Named-Tunnel.cmd', 'scripts\named-tunnel.ps1', 'Show-Connector-Info.cmd', 'scripts\info.ps1') {
    $p = Join-Path $root $rel
    if (Test-Path $p) { Rename-Item -Path $p -NewName ((Split-Path $p -Leaf) + '.DISABLED'); $done += $rel }
  }
  $note = "GOOGLE FLOW REMOTE IS DISABLED (security shutdown).`r`nThe start scripts were renamed to *.DISABLED, the connector tokens were deleted and the passcode / API key were replaced.`r`nDo NOT re-enable until a new security audit has been approved and the audit findings are fixed.`r`n"
  [IO.File]::WriteAllText((Join-Path $root 'DISABLED-README.txt'), $note, (New-Object Text.UTF8Encoding($false)))
  return $done
}

function Get-Descendants($all, [int[]]$rootIds) {
  $found = New-Object System.Collections.Generic.List[int]
  $queue = New-Object System.Collections.Generic.Queue[int]
  foreach ($r in $rootIds) { $queue.Enqueue($r) }
  while ($queue.Count -gt 0) {
    $cur = $queue.Dequeue()
    foreach ($c in ($all | Where-Object { $_.ParentProcessId -eq $cur -and $_.ProcessId -ne $cur })) {
      if (-not $found.Contains([int]$c.ProcessId)) { $found.Add([int]$c.ProcessId); $queue.Enqueue([int]$c.ProcessId) }
    }
  }
  return $found
}

# Identify ONLY our processes: the start window + its children, whatever listens on our port, the dedicated-profile Chrome,
# and cloudflared that lives in our bin folder / tunnels our port.
function Get-OurProcesses([string]$root, [int]$port, [string]$profile) {
  $all = @(Get-CimInstance Win32_Process)
  $ids = New-Object System.Collections.Generic.HashSet[int]
  $starters = @($all | Where-Object { $_.Name -match '^(powershell|pwsh)\.exe$' -and $_.CommandLine -and ($_.CommandLine -like "*$root\scripts\start.ps1*") })
  foreach ($s in $starters) { [void]$ids.Add([int]$s.ProcessId) }
  foreach ($d in (Get-Descendants $all @($starters | ForEach-Object { [int]$_.ProcessId }))) { [void]$ids.Add($d) }
  foreach ($l in @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)) {
    $p = $all | Where-Object { $_.ProcessId -eq $l.OwningProcess }
    if ($p -and $p.Name -eq 'node.exe' -and $p.CommandLine -match 'cli\.mjs') { [void]$ids.Add([int]$p.ProcessId) }
  }
  foreach ($p in $all) {
    if ($p.Name -eq 'node.exe' -and $p.CommandLine -and $p.CommandLine -like "*$root\node_modules\google-flow-browser-mcp*") { [void]$ids.Add([int]$p.ProcessId) }
    if ($p.Name -eq 'chrome.exe' -and $p.CommandLine -and $profile -and $p.CommandLine -like "*--user-data-dir=*$profile*") { [void]$ids.Add([int]$p.ProcessId) }
    if ($p.Name -eq 'cloudflared.exe' -and (($p.ExecutablePath -and $p.ExecutablePath -like "$root\bin\*") -or ($p.CommandLine -and $p.CommandLine -like "*127.0.0.1:$port*"))) { [void]$ids.Add([int]$p.ProcessId) }
  }
  [void]$ids.Remove([int]$PID)
  return @($ids | ForEach-Object { $id = $_; $all | Where-Object { $_.ProcessId -eq $id } } | Where-Object { $_ })
}

function Invoke-Main {
  $root = Split-Path -Parent $PSScriptRoot
  $homeDir = Get-HomeDir
  $cfgFile = Join-Path $homeDir 'config.json'
  $cfg = $null
  if (Test-Path $cfgFile) { $cfg = (Get-Content $cfgFile -Raw).TrimStart([char]0xFEFF) | ConvertFrom-Json }
  $port = 8787; if ($cfg -and $cfg.port) { $port = [int]$cfg.port }
  $profile = Get-ProfilePath $cfg
  $lastUrl = $null
  $errLog = Join-Path $homeDir 'logs\cloudflared.err.log'
  if (Test-Path $errLog) { $m = [regex]::Matches((Get-Content $errLog -Raw), 'https://[a-z0-9-]+\.trycloudflare\.com') | Where-Object { $_.Value -ne 'https://api.trycloudflare.com' } | Select-Object -Last 1; if ($m) { $lastUrl = $m.Value } }

  Say '=== DISABLE Google Flow Remote ===' Cyan
  Say "Package folder : $root`nData folder    : $homeDir`nPort          : $port" DarkGray

  # 1. stop server + tunnel + dedicated browser
  Say "`n[1/5] Stopping the local server, the Cloudflare tunnel and the dedicated Flow browser..." Cyan
  $procs = Get-OurProcesses $root $port $profile
  if ($procs.Count -eq 0) { Say '  nothing of ours is running.' Green }
  foreach ($p in $procs) { Say ("  stopping {0} (PID {1})" -f $p.Name, $p.ProcessId) Yellow; Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Seconds 2
  $others = @(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'cloudflared.exe' })
  foreach ($o in $others) { Say ("  NOTE: a cloudflared.exe (PID {0}) is still running. It was not started by this package, so it was left alone. Check it in Task Manager." -f $o.ProcessId) Yellow }

  # 2. revoke
  Say "`n[2/5] Revoking connector access and replacing the exposed secrets..." Cyan
  $n = Invoke-RevokeTokens $homeDir
  Say "  deleted $n token file(s): every Claude connector authorisation is now invalid." Green
  if (Invoke-RotateSecrets $homeDir) { Say '  passcode, static API key and signing key replaced with new random values (not shown).' Green } else { Say '  no config.json found; nothing to rotate.' Yellow }
  if ($cfg -and $cfg.tunnel -and $cfg.tunnel.token) { Say '  A named-tunnel token was stored; it was cleared here. ALSO delete that tunnel in the Cloudflare dashboard (Zero Trust > Networks > Tunnels).' Yellow }

  # 3. disable
  Say "`n[3/5] Disabling the start scripts (source code is kept)..." Cyan
  $d = Invoke-DisableStartScripts $root
  foreach ($x in $d) { Say "  renamed $x -> $x.DISABLED" Green }

  # 4. approval-gated profile removal
  Say "`n[4/5] Saved Google login in the DEDICATED Flow browser profile" Cyan
  Say "  Folder: $profile" White
  if (-not (Test-Path $profile)) { Say '  (does not exist - nothing to remove)' Green }
  elseif (-not (Test-SafeProfilePath $profile)) { Say '  REFUSED: this folder does not look like the dedicated Flow profile, so it will NOT be touched.' Red }
  else {
    Say '  Removing it signs the dedicated browser out of Google. It does NOT touch: your normal Chrome, your Flow projects (stored by Google),' DarkGray
    Say '  your downloads/generated files, the local project database, your Google subscription, or any Windows setting.' DarkGray
    $a = Read-Host '  Type exactly  DELETE PROFILE  to remove it (anything else keeps it)'
    if ($a -ceq 'DELETE PROFILE') {
      Remove-Item -Path $profile -Recurse -Force
      if (Test-Path $profile) { Say '  Could not remove everything (a file is in use). Close Chrome windows and run this again.' Red } else { Say '  Removed. The dedicated browser no longer holds a Google session.' Green }
    } else { Say '  Kept. Run this script again later if you want to remove it.' Yellow }
  }

  # 5. verify
  Say "`n[5/5] Verifying..." Cyan
  $fail = 0
  $listening = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
  if ($listening.Count -eq 0) { Say "  PASS  nothing is listening on port $port" Green } else { Say "  FAIL  something still listens on port $port (PID $($listening[0].OwningProcess))" Red; $fail++ }
  try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 4 -Uri "http://127.0.0.1:$port/healthz"; Say "  FAIL  local server still answers (HTTP $($r.StatusCode))" Red; $fail++ } catch { Say '  PASS  local server does not answer' Green }
  if ($lastUrl) {
    try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 15 -Uri "$lastUrl/healthz"; Say "  FAIL  the old public address still answers (HTTP $($r.StatusCode)): $lastUrl" Red; $fail++ }
    catch { $code = $null; if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }; Say "  PASS  the old public address no longer reaches your laptop (response: $code $($_.Exception.Message.Split([char]10)[0]))" Green }
  } else { Say '  (no previous tunnel address found in the log)' DarkGray }
  if (-not (Test-Path (Join-Path $homeDir 'oauth.json'))) { Say '  PASS  no connector tokens remain' Green } else { Say '  FAIL  oauth.json still exists' Red; $fail++ }
  $left = @(Get-OurProcesses $root $port $profile)
  if ($left.Count -eq 0) { Say '  PASS  no Flow Remote server, tunnel or dedicated-profile browser process is running' Green } else { Say "  FAIL  $($left.Count) process(es) still running" Red; $fail++ }

  Say "`nLAST STEP YOU MUST DO YOURSELF: in claude.ai > Settings > Connectors, REMOVE the 'Google Flow' connector." Yellow
  Say "OPTIONAL: Google Account > Security > Your devices: sign out of any session you do not recognise (deleting the local profile does not end Google's server-side session)." Yellow
  if ($fail -eq 0) { Say "`nGoogle Flow Remote is DISABLED. Nothing can reach it and it cannot spend credits." Green } else { Say "`n$fail check(s) failed - see above." Red }
  if (-not $NoPause) { Read-Host 'Press Enter to close' | Out-Null }
}

if ($MyInvocation.InvocationName -ne '.') { Invoke-Main }
