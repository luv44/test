# Blizmatt AI Video Skill · India Edition · V1.1.1

Make ready-to-post vertical videos (Instagram Reels, YouTube Shorts) from one sentence, in **Hindi, English, Hinglish
and 24 more languages**, in **49 original styles**: an AI voice (or your own), word-timed captions in your language,
original music, sound effects, an automatic quality check and a clean export. You talk to Claude Code; it researches,
writes, animates, checks and renders.

```
/rupee-cards SIP vs FD, 30 second reel in Hinglish
/utsav-glow Diwali wishes for my shop's customers, with a 20% offer
/map-story which states grow the most mangoes, in Hindi
/stadium-live India vs Australia match preview
/blizmatt roz ₹100 bachaane se saal mein kitna banega? Hindi mein
```

## 1 · Set up (about 5 minutes, once)
1. Install **Claude Code** (https://claude.com/claude-code) and **Node.js LTS** (https://nodejs.org).
2. Unzip this folder somewhere you keep projects (not inside a cloud-sync folder if you can avoid it).
3. Open the **Blizmatt AI Video Skill India** folder in Claude Code and type: **setup** (or **सेटअप**)

First, a **1-minute licence check**: Claude asks for the email you bought with and sends a 6-digit code to it. Type
the code, and this computer is licensed (once per computer). Then Claude walks you through 5 short steps, in your language:
- **Render tools:** Claude downloads the free tools the engine runs on (a headless browser and two libraries, about
  150 MB, once) and checks ffmpeg. It asks before downloading.
- **Language:** Hindi, English (India), Hinglish, Marathi, Gujarati, Bengali, Tamil, Telugu, Kannada, Malayalam,
  Punjabi, Odia, Assamese, Urdu, and world languages (Chinese, Spanish, Arabic, French, German, Japanese, Korean ...).
  You can still make any single reel in another language: just ask ("Tamil mein banao").
- **Voice (optional):** connects your ElevenLabs account, even your own cloned voice. Your API key is copied straight
  from your clipboard into a private file: it never appears in the chat. No ElevenLabs? Make music-only reels or use
  your own recording.
- **Style:** answer 3 quick questions (what you make, the look you like, presenter or not) and Claude shows the
  **3 best styles** for you. Want to see all 49? The **style gallery** opens in your browser: tap **Use this style**
  and it is saved. Or choose **Auto** and Claude picks the best style for every topic.
- **Claude plan:** Pro, Max, Team or API, so it can pace its work for your usage limits.

Tip: when Claude Code asks permission to run `node blizmatt/tools/blz.mjs`, choose **"Yes, and don't ask again"**:
setup and every reel then run without interruptions. Prefer to do it by hand? Everything is in **SETUP.md**.

## 2 · Make a reel
Type a style command with your topic, or just describe the reel (your default style, or Auto, is used). Attach
images or clips if you have them. Claude first understands and researches the topic (real numbers, real facts),
plans one visual per line in your style, writes the script the way people speak (बोलचाल Hindi, natural Hinglish),
records the voice, builds the animation, looks at its own frames, fixes problems, runs the quality check and exports
`videos/<name>/out/<name>.mp4` (+ `.srt` captions + a cover image).

## 3 · The 49 styles
Open **STYLE GALLERY.html** (or ask "show me the styles" / "style dikhao"). Each style has a guide and reference
frames in `blizmatt/styles/<id>/` (`STYLE.md`, `reference/sheet.jpg`, `reference/preview.mp4`). Every style also answers
to its number: `/style-1` … `/style-49`.

| | | |
|---|---|---|
| 1 `/blizmatt-sketch` sketchbook doodles | 18 `/transit-map` metro-map journey | 35 `/terminal-hacker` green terminal |
| 2 `/liquid-motion` code-made showreel | 19 `/case-file` detective case file | 36 `/luxe-noir` black & gold luxury |
| 3 `/blizmatt-glass` dark glass + orange | 20 `/paper-popup` pop-up book | 37 `/rupee-cards` money cards on peach |
| 4 `/lantern-glow` warm storybook light | 21 `/living-screencast` mascot app tour | 38 `/crayon-host` crayon presenter |
| 5 `/showroom-3d` 3D exhibition walk | 22 `/proof-paper` results on graph paper | 39 `/acid-beat` beat-synced promo |
| 6 `/paper-steps` paper step-by-step | 23 `/blue-editorial` clean offer + host | 40 `/cut-paper` paper-cut journeys |
| 7 `/peach-float` soft floating cards | 24 `/footage-pop` your clips, punched up | 41 `/block-steps` blocky step guide |
| 8 `/narrator-editorial` presenter + editorial | 25 `/versus-arena` X vs Y fight night | 42 `/chat-story` story as a phone chat |
| 9 `/orange-editorial` bold orange editorial | 26 `/tech-grid` neon cyberspace | 43 `/filmy-poster` Bollywood poster drama |
| 10 `/kinetic-minimal` kinetic typography | 27 `/breaking-news` spinning front page | 44 `/map-story` globe to India map |
| 11 `/app-promo` app launch promo | 28 `/chalkboard` classroom chalk | 45 `/clay-pop` claymation 3D |
| 12 `/swiss-grid` Swiss design grid | 29 `/comic-pop` pop-art comic | 46 `/stadium-live` cricket broadcast |
| 13 `/blueprint` technical drawing | 30 `/neon-glow` neon signs | 47 `/utsav-glow` festivals: diyas, rangoli |
| 14 `/whiteboard` marker diagrams | 31 `/voxel-world` 3D voxel island | 48 `/collage-zine` paper collage, stop-motion |
| 15 `/pixel-rpg` retro game world | 32 `/cinematic-3d` gold 3D trailer | 49 `/3d-story` HD 3D story shorts (Blender) |
| 16 `/iso-system` isometric system map | 33 `/aurora-glass` aurora + glass | |
| 17 `/dark-keynote` keynote spotlight | 34 `/data-story` animated data | |

## Things you can say any time
"connect my voice" · "change my language" · "change my default style" · "show me the styles" · "check my setup" ·
"what have we made" · "licence status" · "move my licence" · in Hindi too: "मेरी आवाज़ जोड़ो" · "भाषा बदलो" · "स्टाइल दिखाओ"

Claude remembers what you want in **every** reel: say "always end with my handle @yourname", "use my logo" (give the
file), "no music, voice only" or "keep reels under 30 seconds" once, and it is saved (`blz prefs`). Ask "what did I
tell you to always do?" to see the list, or "forget that" to remove one.

## What's where
```
START HERE.md   START HERE - HINDI.md   STYLE GALLERY.html   SETUP.md   CHANGELOG.md   LICENCE HELP.html
LICENSE.txt   RESELLING WARNING.txt   THIRD-PARTY NOTICES.txt (fonts, map data, sounds and tools made by others)
blizmatt/
  SKILL.md        how Claude makes a reel (the workflow)    SETUP-FLOW.md  the guided setup
  guides/         topic research, scripting, direction, engine, audio, captions, languages, review, legal
  styles/<id>/    STYLE.md + kit + demo + reference frames for each of the 49 styles
  engine/         the animation engine    tools/  the blz command line    fonts/ audio/  bundled fonts and sounds
  blender/        the HD 3D Story kit: people, faces, hands, rooms, light (optional, needs the free 3D tools)
videos/<name>/    your reels (script, scenes, audio, out/)
.blizmatt/        your settings and keys (private, never share)
.claude/skills/   the slash commands
```

## Good to know
- Works best with Claude Max/Team/API (full mode: more review rounds). On Pro it runs in lean mode.
- Voices use your own ElevenLabs account (about 700 characters per 40-second reel). You can also record yourself.
- Hindi and every Indian script render with system fonts (Windows and Mac have them; Devanagari is also bundled).
  Numbers follow Indian style: ₹2,50,000 · 2.5 lakh · ₹1 crore.
- **3D Story** (style 49) makes HD 3D story shorts with realistic people (faces with expressions, natural hands, blinks,
  lip sync) in the hard-sun, saturated look of popular 3D explainer shorts, rendered by **Blender** (free) on your
  computer. It is optional: the first time, Claude asks once and `node blizmatt/tools/blz.mjs blender setup --yes`
  installs everything (Blender 4.5 LTS in its own folder, the people, CC0 textures and sky; about 1 GB). 3D renders take
  time: with a graphics card (NVIDIA, AMD or Apple) a 3-second shot takes roughly 10-40 minutes; Claude measures your
  computer (`blz blender bench`) and tells you the estimate first.
- The 3D styles (voxel-world, cinematic-3d, clay-pop) and the 3D chapter of `/liquid-motion` need WebGL; setup checks it.
- Maps (`/map-story`) use Natural Earth data (public domain) and always show India's official boundary.
- Sound effects include a public-domain (CC0) library of real recorded sounds. Find more with
  `node blizmatt/tools/blz.mjs sounds search "whoosh"` and add one with `sounds add <id> --name <name>`.

## Your licence
Made by **Blizmatt**. You may do everything with it (unlimited videos, commercial and client work, change and extend
styles for yourself), **except resell or share the skill itself, or get around its licence**. Details: **LICENSE.txt**
and **RESELLING WARNING.txt** (parts made by others: **THIRD-PARTY NOTICES.txt**).
- **One licence = one computer at a time** (or the number of computers you bought).
- **New computer?** Activate on it and Claude moves the licence for you (5 free moves a year).
- **Same computer, fresh copy?** Already licensed, nothing to do.
- **It checks itself** once a day when online and works offline for up to 7 days.

**Help or more seats:** WhatsApp or call **+91 92342 20213** or **+91 99735 96593** (10 AM - 8 PM IST) ·
**contact@blizmatt.com** · or open **LICENCE HELP.html**.
Bought this from anyone other than Blizmatt? Then it is an illegal copy and will not activate. Please tell us where you got it.
