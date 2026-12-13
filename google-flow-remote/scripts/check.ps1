. "$PSScriptRoot\common.ps1"
Set-Location $script:Root
Set-SafeTemp
Say '=== Folder check (everything must be on the system drive and writable) ===' Cyan
$res = Invoke-StorageCheck
Say "`nAll folders exist and are writable." Green
Read-Host 'Press Enter to close'
