. "$PSScriptRoot\common.ps1"
Set-Location $script:Root
Set-SafeTemp
$null = Clear-OffDriveOverrides
Say '=== Google Flow Remote - installer ===' Cyan
Say 'Installs the local server and the Cloudflare tunnel program. Your Google login stays on this laptop.' DarkGray

# 1. Node.js
if (-not (Test-NodeOk)) {
  $v = Get-NodeVersion
  if ($v) { Say "Node.js $v is too old (need 22.13 or newer)." Yellow } else { Say 'Node.js is not installed.' Yellow }
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if ($winget) {
    $a = Read-Host 'Install Node.js LTS now with winget? (Y/N)'
    if ($a -match '^[Yy]') {
      & winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
      Say "`nNode.js installed. CLOSE this window and run 1-Install.cmd again (so Windows picks up the new PATH)." Green
      Read-Host 'Press Enter to close'; exit 0
    }
  }
  Fail 'Install Node.js 22.13+ (LTS) from https://nodejs.org and run this installer again.'
}
Say ("Node.js " + (Get-NodeVersion) + " OK") Green

# 2. Browser
$b = Find-Browser
if ($b) { Say "Browser found: $b" Green } else { Say 'WARNING: Chrome or Edge not found. Install Google Chrome before signing in to Flow.' Yellow }

# 3. ffprobe (optional; only used to validate downloaded media)
if (-not (Get-Command ffprobe -ErrorAction SilentlyContinue)) {
  Say 'ffprobe (FFmpeg) not found. Optional: it lets the tool double-check downloaded videos.' Yellow
  if (Get-Command winget -ErrorAction SilentlyContinue) {
    $a = Read-Host 'Install FFmpeg with winget? (Y/N)'
    if ($a -match '^[Yy]') { & winget install --id Gyan.FFmpeg -e --accept-package-agreements --accept-source-agreements; Say 'FFmpeg installed (open a new window for it to be on PATH).' Green }
  }
} else { Say 'ffprobe OK' Green }

# 4. packages. The zip already contains them (plain JavaScript, nothing to compile), so this is normally instant.
$sdk = Join-Path $script:Root 'node_modules\@modelcontextprotocol\sdk\package.json'
$flow = Join-Path $script:Root 'node_modules\google-flow-browser-mcp\package.json'
$haveAll = (Test-Path $sdk) -and (Test-Path $flow)
if ($haveAll) {
  & node -e "import('./src/app.mjs').then(()=>process.exit(0),e=>{console.error(e.message);process.exit(1)})"
  $haveAll = ($LASTEXITCODE -eq 0)
}
if ($haveAll) { Say "`nPackages are already included and load correctly - no download needed." Green } else {
  Say "`nDownloading packages from npmjs.org. This can take 2-5 minutes on a slow connection or while antivirus scans the files." Cyan
  Say 'You will see lines scrolling - that means it is working. Do not close this window.' DarkGray
  $env:npm_config_cache = Join-Path $script:Home_ 'npm-cache'
  & npm ci --omit=dev --no-audit --no-fund --loglevel=http --fetch-retries=3 --fetch-timeout=60000
  if ($LASTEXITCODE -ne 0) { Fail 'npm install failed. Check your internet connection and try again.' }
}

# 5. config with random passcode + API key
& node src\cli.mjs init
if ($LASTEXITCODE -ne 0) { Fail 'Could not create the config file.' }

# 6. cloudflared
$cf = Find-Cloudflared
if ($cf) { Say "cloudflared found: $cf" Green } else {
  Say "`nDownloading cloudflared (Cloudflare's tunnel program, about 55 MB) from GitHub - usually under a minute..." Cyan
  New-Item -ItemType Directory -Force -Path (Join-Path $script:Root 'bin') | Out-Null
  $dest = Join-Path $script:Root 'bin\cloudflared.exe'
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  try {
    Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile $dest
  } catch { Fail "Download failed: $($_.Exception.Message)`nYou can install it manually instead:  winget install Cloudflare.cloudflared" }
  $sig = Get-AuthenticodeSignature $dest
  if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'Cloudflare') {
    Remove-Item $dest -Force
    Fail "The downloaded file is NOT signed by Cloudflare (status: $($sig.Status)). It was deleted. Install with:  winget install Cloudflare.cloudflared"
  }
  Say 'cloudflared downloaded and its Cloudflare signature is valid.' Green
}

Say "`n=== Install finished ===" Green
& node src\cli.mjs info
Say 'Next: double-click 2-Start.cmd, then follow README-WINDOWS.txt to add the connector in Claude.' Cyan
Read-Host 'Press Enter to close'
