. "$PSScriptRoot\common.ps1"
Set-Location $script:Root
Say '=== Stable address with a named Cloudflare Tunnel (free tunnel; needs a domain on your Cloudflare account) ===' Cyan
Say @'
1. Cloudflare dashboard -> Zero Trust -> Networks -> Tunnels -> Create a tunnel (type: Cloudflared).
2. Copy the TOKEN shown in the install command (the long text after "--token").
3. In the tunnel's "Public Hostname" tab add:  hostname = e.g. flow.yourdomain.com,  service = HTTP,  URL = 127.0.0.1:8787
   (do NOT put Cloudflare Access in front of it; Claude cannot pass a login page, the server has its own OAuth.)
'@ White
$hostname = (Read-Host 'Public hostname (e.g. flow.yourdomain.com)').Trim()
if ($hostname -notmatch '^[a-z0-9.-]+\.[a-z]{2,}$') { Fail 'That does not look like a hostname.' }
$sec = Read-Host 'Tunnel token (input hidden)' -AsSecureString
$token = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
if ($token.Length -lt 40) { Fail 'That token looks too short.' }
$f = Join-Path $script:Home_ 'config.json'
if (-not (Test-Path $f)) { Fail 'Run 1-Install.cmd first.' }
$c = Get-Content $f -Raw | ConvertFrom-Json
$c.tunnel.mode = 'named'; $c.tunnel.hostname = $hostname; $c.tunnel.token = $token
$c | ConvertTo-Json -Depth 6 | Set-Content -Path $f -Encoding UTF8
& icacls $f /inheritance:r /grant:r "$($env:USERNAME):(F)" | Out-Null
Say "`nSaved. The connector address will now always be https://$hostname/mcp . Use 2-Start.cmd as usual." Green
Read-Host 'Press Enter to close'
