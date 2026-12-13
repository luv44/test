# Shared helpers (dot-sourced). Compatible with Windows PowerShell 5.1 and PowerShell 7.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # the PS 5.1 progress bar makes downloads 10-50x slower
$script:Root = Split-Path -Parent $PSScriptRoot
$script:Home_ = Join-Path $env:LOCALAPPDATA 'GoogleFlowRemote'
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
