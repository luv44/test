. "$PSScriptRoot\common.ps1"
Set-Location $script:Root
Set-SafeTemp                                   # TEMP/TMP -> %LOCALAPPDATA%\GoogleFlowRemote\Temp before Node, Playwright or Chrome start
Say "Temp folder: $env:TEMP" DarkGray
Say 'Checking folders (all on the system drive)...' Cyan
$null = Invoke-StorageCheck
if (-not (Test-NodeOk)) { Fail 'Node.js 22.13+ is missing. Run 1-Install.cmd first.' }
if (-not (Test-Path (Join-Path $script:Root 'node_modules'))) { Fail 'Packages are not installed. Run 1-Install.cmd first.' }
$cfg = Read-Config   # re-read: the storage check may have updated it
if (-not $cfg) { Fail 'No config found. Run 1-Install.cmd first.' }
$port = [int]$cfg.port
New-Item -ItemType Directory -Force -Path $script:LogDir | Out-Null

$mode = $cfg.tunnel.mode
$cf = Find-Cloudflared
$cfProc = $null
$publicUrl = $null

try {
  if ($mode -eq 'quick' -or $mode -eq 'named') {
    if (-not $cf) { Fail 'cloudflared is missing. Run 1-Install.cmd first.' }
    $out = Join-Path $script:LogDir 'cloudflared.out.log'
    $err = Join-Path $script:LogDir 'cloudflared.err.log'
    Remove-Item $out, $err -ErrorAction SilentlyContinue
    if ($mode -eq 'quick') {
      if (Test-Path "$env:USERPROFILE\.cloudflared\config.yaml") { Say 'NOTE: ~\.cloudflared\config.yaml exists; quick tunnels may refuse to start. Rename it if the tunnel fails.' Yellow }
      Say 'Starting free Cloudflare quick tunnel (the web address changes every time)...' Cyan
      $cfProc = Start-Process -FilePath $cf -ArgumentList @('tunnel', '--no-autoupdate', '--url', "http://127.0.0.1:$port") -PassThru -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err
    } else {
      if (-not $cfg.tunnel.token -or -not $cfg.tunnel.hostname) { Fail 'Named tunnel is not configured. Run 3-Setup-Named-Tunnel.cmd first.' }
      Say "Starting your named Cloudflare tunnel ($($cfg.tunnel.hostname))..." Cyan
      $env:TUNNEL_TOKEN = $cfg.tunnel.token     # via environment, not the command line
      $cfProc = Start-Process -FilePath $cf -ArgumentList @('tunnel', '--no-autoupdate', 'run') -PassThru -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err
      Remove-Item Env:\TUNNEL_TOKEN
      $publicUrl = 'https://' + $cfg.tunnel.hostname
    }
    $deadline = (Get-Date).AddSeconds(60)
    while ((Get-Date) -lt $deadline) {
      Start-Sleep -Milliseconds 700
      $log = ''
      foreach ($f in @($out, $err)) { if (Test-Path $f) { $log += (Get-Content $f -Raw -ErrorAction SilentlyContinue) } }
      if ($cfProc.HasExited) { Fail "cloudflared stopped immediately. See $err" }
      if ($mode -eq 'quick') {
        $m = [regex]::Matches($log, 'https://([a-z0-9-]+)\.trycloudflare\.com') | Where-Object { $_.Groups[1].Value -ne 'api' } | Select-Object -First 1
        if ($m) { $publicUrl = $m.Value; break }
      }
      if ($mode -eq 'named' -and $log -match 'Registered tunnel connection') { break }
    }
    if (-not $publicUrl) { Fail "The tunnel did not come up in 60 seconds. See $err" }
  } elseif ($mode -eq 'none') {
    $publicUrl = $env:GFR_PUBLIC_URL
    if (-not $publicUrl) { Fail 'tunnel.mode is "none": set the GFR_PUBLIC_URL environment variable to your own https address.' }
  } else { Fail "Unknown tunnel.mode '$mode' in config.json (use quick, named or none)." }

  $env:GFR_PUBLIC_URL = $publicUrl
  Say "`nConnector URL (paste into Claude):`n    $publicUrl/mcp" Green
  try { Set-Clipboard -Value "$publicUrl/mcp"; Say '(copied to clipboard)' DarkGray } catch { }
  Say "Passcode for the Authorise page: $($cfg.passcode)" Yellow
  Say 'Keep this window open. Credit approvals are typed HERE. Close it or press Ctrl+C to stop everything.' Cyan
  Say '----------------------------------------------------------------------' DarkGray
  & node src\cli.mjs start
} finally {
  if ($cfProc -and -not $cfProc.HasExited) { Stop-Process -Id $cfProc.Id -Force -ErrorAction SilentlyContinue }
  Remove-Item Env:\GFR_PUBLIC_URL -ErrorAction SilentlyContinue
}
