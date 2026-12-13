UPDATE PACK - fixes "mkdtemp D:\Nami\Temp" (no reinstall needed)
==================================================================
1. Close the "Google Flow Remote" window (Ctrl+C) and any Chrome window opened by it.
2. Unzip this file INTO your existing folder, so that it merges with the old one:
   right-click the zip > Extract All, choose the folder that CONTAINS "google-flow-remote",
   and say Yes/Replace when Windows asks about existing files.
   (Your installed packages, passcode, config and Google login live elsewhere and are NOT touched.)
3. Double-click 4-Check-Folders.cmd (optional) - you should see seven [OK] lines, all on C:.
4. Double-click 2-Start.cmd as usual.
   The quick-tunnel web address is new after every start, so remove and re-add the connector in Claude,
   then continue with the Google Flow login check.
What changed: TEMP/TMP now point to %LOCALAPPDATA%\GoogleFlowRemote\Temp before anything starts; folders and
settings are kept on the system drive; every folder is write-tested at start-up.
