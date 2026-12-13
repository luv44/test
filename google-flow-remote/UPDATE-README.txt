UPDATE PACK 2 - fixes "Google still shows a login page" (no reinstall needed)
=============================================================================
Why: Google Flow now runs at flow.google.com. The old tool only recognised labs.google, so it reported
you as signed out even though Flow showed your account. This update teaches it the new address.
(It includes everything from update pack 1: safe TEMP/TMP folders and the C:-drive checks.)

1. Close the "Google Flow Remote" window (Ctrl+C) and any Chrome window opened by it.
2. Unzip this file INTO the folder that CONTAINS your existing "google-flow-remote" folder,
   choose Extract All, and say Yes/Replace for existing files.
   (Your installed packages, passcode, config and Google login live elsewhere and are NOT touched.)
3. Double-click 2-Start.cmd. You should see the line:  Flow compatibility patch: patched
   (next starts say: already-patched). A backup of the original file is kept as flow-adapter.js.orig.
4. The quick-tunnel web address is new after every start: remove and re-add the connector in Claude.
5. In Claude say "retry flow_confirm_login", type YES in the Google Flow Remote window when asked.
