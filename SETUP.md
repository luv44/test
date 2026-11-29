# Setup

**The easy way:** open this folder in Claude Code and type **setup**. Claude does everything below with you, one step
at a time. This page is the same thing by hand (or for when something needs fixing).

You need: Windows 10/11, macOS 12+ or Linux · about 1.5 GB of free space · Claude Code · optionally an ElevenLabs
account for AI voices. Run every command from this folder (the one with `START HERE.md`).

## 0 · Activate your licence (once per computer, needs internet)
```bash
node blizmatt/tools/blz.mjs licence activate --email <the email you bought with>
node blizmatt/tools/blz.mjs licence activate --code <the 6-digit code from that email>
node blizmatt/tools/blz.mjs licence
```
Already active on another computer? Add `--move` to the second command (uses 1 of your 5 free moves a year).
Can't open your purchase email? `blz licence recover --phone <checkout phone> --date <order date>`, then
`--email <an email you can open>`, then `--code <code>`. Help: `blz licence help` · WhatsApp or call +91 92342 20213 or
+91 99735 96593 (10 AM - 8 PM IST) · contact@blizmatt.com

## 1 · Tools
| tool | how |
|---|---|
| **Node.js 18 or newer** | https://nodejs.org (LTS). Windows: `winget install OpenJS.NodeJS.LTS` · macOS: `brew install node`. Check: `node -v` |
| **ffmpeg** | Windows: `winget install --id Gyan.FFmpeg -e` · macOS: `brew install ffmpeg` · Linux: `sudo apt install -y ffmpeg`. Check: `ffmpeg -version` |
| **Claude Code** | https://claude.com/claude-code |

## 2 · Render tools (once, about 150 MB)
The Blizmatt engine is already in this folder. These two commands download the free tools it runs on: a headless
browser (Chromium) and two libraries (Playwright, three.js). They differ per computer, so they are fetched, not bundled.
```bash
npm --prefix blizmatt install
npm --prefix blizmatt run browser
```
Windows PowerShell says *"npm.ps1 cannot be loaded because running scripts is disabled on this system"*? Use `npm.cmd`
instead of `npm` (`npm.cmd --prefix blizmatt install`, then `npm.cmd --prefix blizmatt run browser`). No settings to change.

## 3 · Your ElevenLabs key (optional: AI voices)
1. On https://elevenlabs.io/app/settings/api-keys create a key that allows *Text to Speech*, *Speech to Text*,
   *Voices (read)* and *User (read)*, and **copy** it.
2. Save it straight from the clipboard (it is tested, saved to `.blizmatt/elevenlabs.key` and never shown):
   ```bash
   node blizmatt/tools/blz.mjs key elevenlabs --clipboard
   ```
   No clipboard access? `node blizmatt/tools/blz.mjs key elevenlabs --edit` opens the file in a text editor: paste the
   key on the first line, save, close, then `node blizmatt/tools/blz.mjs key elevenlabs --check`.
3. Pick a voice: your own (`node blizmatt/tools/blz.mjs voices mine`) or from the library
   (`node blizmatt/tools/blz.mjs voices search "warm friendly female narrator" --lang en`), then
   `node blizmatt/tools/blz.mjs voices use <voice_id> --name "<name>"`.
4. Never paste keys into a chat or share the `.blizmatt` folder.

No ElevenLabs? `node blizmatt/tools/blz.mjs setup voice off`: reels run on music, or on your own recordings.

## 4 · Your default style, language and plan
```bash
node blizmatt/tools/blz.mjs gallery              # opens STYLE GALLERY.html: every style moving, in your browser
node blizmatt/tools/blz.mjs setup style 2        # your default (number, id or name)
node blizmatt/tools/blz.mjs setup lang en        # en, hi, es, pt, fr, de, ar, ja, ...
node blizmatt/tools/blz.mjs setup plan max       # max, team, api (full mode) · pro, other (lean mode)
```

## 5 · Check everything
```bash
node blizmatt/tools/blz.mjs setup     # the 4 steps at a glance
node blizmatt/tools/blz.mjs doctor    # every check with its exact fix
```

## Optional fonts (hand-made styles)
```bash
node blizmatt/tools/blz.mjs fonts install
```
Free open-licence fonts from Google Fonts (Caveat, Kalam, Permanent Marker, Bangers and more) into
`blizmatt/fonts/extra/`. The four hand-made styles look best with them; everything works without them.

## Optional: HD 3D for the 3D Story style
```bash
node blizmatt/tools/blz.mjs blender doctor        # what is installed
node blizmatt/tools/blz.mjs blender setup --yes   # Blender 4.5 LTS (its own copy), the MPFB people, CC0 human packs, textures, sky (~1 GB)
node blizmatt/tools/blz.mjs blender bench         # seconds per HD frame on this computer
```
Everything goes into one folder outside this workspace (`%LOCALAPPDATA%\Blizmatt` on Windows,
`~/Library/Application Support/Blizmatt` on macOS, `~/.local/share/Blizmatt` on Linux). Short on space on that drive?
Set `BLIZMATT_DATA` to another folder first (Windows: `setx BLIZMATT_DATA D:\Blizmatt`, then restart Claude Code).
A Blender you already have is never changed. A graphics card makes it fast; without one, HD still works (EEVEE).

## Make your first reel
```
/blizmatt-sketch make me a 20 second reel about phone vs notebook for focus
```

## Troubleshooting
| problem | fix |
|---|---|
| `node` not found | install Node.js LTS, then fully restart Claude Code (PATH is read at start) |
| `ffmpeg` not found right after installing it | run the command again: the tools find a fresh install; else restart Claude Code |
| "render browser is not installed" | `npm --prefix blizmatt run browser` |
| "render tools not downloaded yet" | `npm --prefix blizmatt install`, then `npm --prefix blizmatt run browser` |
| PowerShell: "npm.ps1 cannot be loaded … running scripts is disabled" | use `npm.cmd` instead of `npm` in the same command |
| WebGL ✗ (3D styles only) | update your graphics driver; on servers use the 2D styles |
| voice: key rejected / no credits | `node blizmatt/tools/blz.mjs key elevenlabs --check` shows what is wrong; top up on elevenlabs.io |
| render waits "another render is running" | another render in this folder is still going; it continues when that one finishes |
| renders are slow or the computer gets hot | close heavy apps (browsers with many tabs); renders use fewer workers when memory is low |
| fonts look plain in sketch/comic styles | `node blizmatt/tools/blz.mjs fonts install` |
