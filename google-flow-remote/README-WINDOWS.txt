GOOGLE FLOW REMOTE  -  Windows setup (about 10 minutes)
=======================================================
What this does: lets Claude (web / phone) drive Google Flow, which runs in a normal Chrome
window ON YOUR LAPTOP. You sign in to Google yourself, on the laptop. Your Google password,
cookies and browser profile never leave the laptop. Claude reaches the laptop through a free
Cloudflare tunnel, protected by a sign-in (passcode) that only you know.

Credits: Flow uses your Google AI Pro allowance (no separate API bill). Every action that
could spend credits stops and waits for you to type YES in the laptop window.

STEP 1  Double-click  1-Install.cmd
        (installs Node.js if missing, the server, and Cloudflare's tunnel program; ~2 minutes)
STEP 2  Double-click  2-Start.cmd   and LEAVE THE WINDOW OPEN
        It prints a "Connector URL" (also copied to your clipboard) and a Passcode.
        Keep the laptop awake and online while you use it.
STEP 3  Add it to Claude (do this on claude.ai in a browser; connectors you add there are
        also available in the Claude phone app after you sign in with the same account):
        Settings > Connectors > Add custom connector
          Name: Google Flow        URL: the Connector URL  (ends with /mcp)
        Leave OAuth client fields empty, press Add / Connect.
        A page opens asking for the Passcode: type the one shown in the laptop window.
        (Alternative to OAuth if the dialog offers "API key": run Show-Connector-Info.cmd and
         use the line  Authorization: Bearer <key>  as the request header.)
STEP 4  In a Claude chat enable the Google Flow connector and say, for example:
        "Create a Google Flow project, start the login, and wait for me."
        A Chrome window opens ON THE LAPTOP. Sign in to Google yourself, confirm you see Flow with
        credits, CLOSE that Chrome window, then tell Claude "I'm signed in".
        Type YES in the laptop window when it asks to confirm login.
STEP 5  Ask for one image first. Before it uses credits, the laptop window shows
        "APPROVAL NEEDED" with the exact prompt. Type YES to allow that one action.
        Downloaded images/videos are saved in  %USERPROFILE%\.google-flow-creator\downloads
        and Claude gives you a 15-minute HTTPS link to open/save them on your phone.

IMPORTANT ABOUT THE FREE QUICK TUNNEL
  The web address changes EVERY time you press 2-Start.cmd. After each restart you must remove and
  re-add the connector in Claude with the new URL. For one permanent address, use
  3-Setup-Named-Tunnel.cmd (needs a free Cloudflare account and a domain you own on Cloudflare;
  the tunnel itself is free, domains are not).

REFERENCE IMAGES: put files in  %USERPROFILE%\.google-flow-creator\uploads  (only that folder is allowed).
FOLDERS: everything lives on the Windows system drive (normally C:). Each start sets TEMP/TMP to
  %LOCALAPPDATA%\GoogleFlowRemote\Temp, moves any setting that points at another drive (for example D:) onto C:,
  keeps your existing Google login, and checks every folder is writable. Run 4-Check-Folders.cmd to see the report.
STOP: close the 2-Start window (or Ctrl+C). The tunnel stops with it.
NEVER share: the Passcode, the API key, or the folder %LOCALAPPDATA%\GoogleFlowRemote.
More: docs\SECURITY.md  and  docs\TEST-REPORT.md
