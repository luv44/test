. "$PSScriptRoot\common.ps1"
Set-Location $script:Root
& node src\cli.mjs info
Read-Host 'Press Enter to close'
