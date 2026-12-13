# Unit tests for the storage/temp logic in scripts/common.ps1 (run with PowerShell 7:  pwsh -File test/storage.test.ps1)
$ErrorActionPreference = 'Stop'
$work = Join-Path ([IO.Path]::GetTempPath()) ('gfr-ps-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $work | Out-Null
$env:GFR_HOME = Join-Path $work 'home'
$env:SystemDrive = 'C:'
. "$PSScriptRoot\..\scripts\common.ps1"
$fail = 0
function Check($name, $cond) { if ($cond) { Write-Host "PASS  $name" -ForegroundColor Green } else { Write-Host "FAIL  $name" -ForegroundColor Red; $script:fail++ } }

# --- drive detection
Check 'C: path is on system drive'            (Test-OnSystemDrive 'C:\Users\singh\.google-flow-creator')
Check 'lower-case c: path accepted'           (Test-OnSystemDrive 'c:/Users/x')
Check 'D: path rejected'                      (-not (Test-OnSystemDrive 'D:\Nami\Temp'))
Check 'UNC path rejected'                     (-not (Test-OnSystemDrive '\\nas\share\flow'))
Check 'relative path rejected'                (-not (Test-OnSystemDrive 'downloads'))

# --- Resolve-StoragePaths keeps C: paths (login preserved) and moves D: paths
$env:USERPROFILE = 'C:\Users\singh'
$keep = Resolve-StoragePaths ([pscustomobject]@{ flowDataDir = 'C:\Users\singh\.google-flow-creator'; downloadDir = 'C:\Users\singh\.google-flow-creator\downloads'; uploadDir = 'C:\Users\singh\.google-flow-creator\uploads' })
Check 'existing C: config unchanged'          ($keep.changes.Count -eq 0 -and $keep.flowDataDir -eq 'C:\Users\singh\.google-flow-creator')
$mv = Resolve-StoragePaths ([pscustomobject]@{ flowDataDir = 'D:\Nami\FlowData'; downloadDir = 'D:\Nami\Downloads'; uploadDir = 'C:\Users\singh\up' })
Check 'D: flowDataDir moved to profile on C:' ($mv.flowDataDir -eq 'C:\Users\singh\.google-flow-creator')
Check 'D: downloadDir moved under flow data'  ($mv.downloadDir -eq 'C:\Users\singh\.google-flow-creator\downloads')
Check 'C: uploadDir kept'                     ($mv.uploadDir -eq 'C:\Users\singh\up')
Check 'old flowDataDir reported for copy'     ($mv.oldFlowDataDir -eq 'D:\Nami\FlowData')
$env:USERPROFILE = 'D:\Users\singh'
$fb = Resolve-StoragePaths ([pscustomobject]@{ flowDataDir = 'D:\x'; downloadDir = 'D:\y'; uploadDir = 'D:\z' })
Check 'profile on D: falls back to LOCALAPPDATA data' ($fb.flowDataDir -eq (Join-Path $script:Home_ 'FlowData'))

# --- env overrides pointing at D: are dropped, C: ones kept
$env:FLOW_DOWNLOAD_DIR = 'D:\Nami\dl'; $env:FLOW_PROFILE_DIR = 'C:\ok\profile'; $env:TEMP = 'D:\Nami\Temp'
$removed = Clear-OffDriveOverrides
Check 'D: FLOW_DOWNLOAD_DIR removed'          ($null -eq $env:FLOW_DOWNLOAD_DIR -and ($removed -join ';') -match 'FLOW_DOWNLOAD_DIR')
Check 'C: FLOW_PROFILE_DIR kept'              ($env:FLOW_PROFILE_DIR -eq 'C:\ok\profile')

# --- Set-SafeTemp replaces a bad TEMP (the original failure: TEMP=D:\Nami\Temp which does not exist)
Set-SafeTemp
$expected = Join-Path $script:Home_ 'Temp'
Check 'TEMP now under program data'           ($env:TEMP -eq $expected)
Check 'TMP and TMPDIR match TEMP'             ($env:TMP -eq $expected -and $env:TMPDIR -eq $expected)
Check 'temp folder exists'                    (Test-Path $expected)
$old = Join-Path $expected 'playwright-artifacts-OLD'; $new = Join-Path $expected 'playwright-artifacts-NEW'; $other = Join-Path $expected 'keepme'
New-Item -ItemType Directory $old, $new, $other | Out-Null
(Get-Item $old).LastWriteTime = (Get-Date).AddDays(-3); (Get-Item $other).LastWriteTime = (Get-Date).AddDays(-3)
Set-SafeTemp
Check 'stale playwright temp removed'         (-not (Test-Path $old))
Check 'fresh playwright temp kept'            (Test-Path $new)
Check 'unrelated folder never touched'        (Test-Path $other)

# --- writability
Check 'writable dir passes'                   (Test-WritableDir (Join-Path $work 'a\b\c'))
$ro = Join-Path $work 'ro'; New-Item -ItemType Directory $ro | Out-Null
$isRoot = ((& id -u) -eq '0')
if (-not $isRoot) { & chmod 555 $ro; Check 'read-only dir fails' (-not (Test-WritableDir $ro)); & chmod 755 $ro } else { Write-Host 'SKIP  read-only dir (running as root)' -ForegroundColor Yellow }
$file = Join-Path $work 'afile'; 'x' | Set-Content $file
Check 'path that is a file fails'             (-not (Test-WritableDir (Join-Path $file 'sub')))

# --- config save is BOM-free and round-trips
$cfg = [pscustomobject]@{ port = 8787; downloadDir = 'C:\a\b'; tunnel = [pscustomobject]@{ mode = 'quick'; token = ''; hostname = '' } }
New-Item -ItemType Directory -Force $script:Home_ | Out-Null
Save-Config $cfg
$bytes = [IO.File]::ReadAllBytes((Join-Path $script:Home_ 'config.json'))
Check 'config has no UTF-8 BOM'               (-not ($bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB))
Check 'config round-trips'                    ((Read-Config).downloadDir -eq 'C:\a\b' -and (Read-Config).tunnel.mode -eq 'quick')

# --- integration: Invoke-StorageCheck end to end. Disk probes are stubbed (Linux cannot create C:\ paths); Fail must not wait for Enter.
$script:probed = @()
function Test-WritableDir([string]$dir) { $script:probed += $dir; return $true }
function Fail($msg) { throw "FAIL called: $msg" }
$env:USERPROFILE = 'C:\Users\singh'; Remove-Item Env:\FLOW_PROFILE_DIR -ErrorAction SilentlyContinue
$env:TEMP = 'C:\Users\singh\AppData\Local\GoogleFlowRemote\Temp'
$script:LogDir = Join-Path $script:Home_ 'logs'
New-Item -ItemType Directory -Force $script:Home_ | Out-Null
Save-Config ([pscustomobject]@{ port = 8787; flowDataDir = 'D:\Nami\FlowData'; downloadDir = 'D:\Nami\dl'; uploadDir = 'D:\Nami\up'; tunnel = [pscustomobject]@{ mode = 'quick' } })
$r = Invoke-StorageCheck -Quiet
$saved = Read-Config
Check 'migration rewrote config to C:'        ($saved.flowDataDir -eq 'C:\Users\singh\.google-flow-creator' -and $saved.downloadDir -eq 'C:\Users\singh\.google-flow-creator\downloads' -and $saved.uploadDir -eq 'C:\Users\singh\.google-flow-creator\uploads')
Check 'no D: path left in config'             (-not ((Get-Content (Join-Path $script:Home_ 'config.json') -Raw) -match '"[Dd]:'))
foreach ($need in @($script:Home_, $env:TEMP, $script:LogDir, $saved.flowDataDir, 'C:\Users\singh\.google-flow-creator\browser-profile', $saved.downloadDir, $saved.uploadDir)) {
  Check "folder verified writable: $need" ($script:probed -contains $need)
}
$before = (Get-Content (Join-Path $script:Home_ 'config.json') -Raw)
$r2 = Invoke-StorageCheck -Quiet
Check 'second run changes nothing (idempotent)' ($before -eq (Get-Content (Join-Path $script:Home_ 'config.json') -Raw) -and $r2.changes.Count -eq 0)
function Test-WritableDir([string]$dir) { return ($dir -notmatch 'downloads$') }
$threw = $false; try { $null = Invoke-StorageCheck -Quiet } catch { $threw = ($_.Exception.Message -match 'FAIL called: 1 folder') }
Check 'an unwritable folder stops startup'    $threw

Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
if ($fail) { Write-Host "`n$fail FAILED" -ForegroundColor Red; exit 1 } else { Write-Host "`nALL PASSED" -ForegroundColor Green }
