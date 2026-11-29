# Changelog

## India Edition V1.1.1 · 24 November 2026
**Windows fix:** in setup, "Pick default style" now opens your 3 best styles in the browser. On Windows it opened File
Explorer (the Documents folder) instead. Claude now also gives you the link to click, in case a browser ever doesn't
open by itself. Macs were not affected.

*Updating from V1.1:* extract V1.1.1 over your existing folder. Your licence, reels, voice, key and settings stay.

## India Edition V1.1 · 22 November 2026
**3D Story (style 49) is now HD:** 3D story shorts with realistic people, in the hard-sun, saturated look of the popular
3D explainer shorts.

**Licence activation:** a 1-minute step before setup: the email you bought with gets a 6-digit code, and the computer
is licensed. One licence = one computer at a time; moving to a new computer is built in (5 free moves a year), a fresh
copy on the same computer needs nothing, and it works offline for up to 7 days. Help: `blz licence help`.

*Updating from V1.0:* extract V1.1 over your existing folder (or copy your `videos/` and `.blizmatt/` folders into the
new one). Your reels, voice, key and settings stay; nothing else changes outside the 3D Story style. Shot scripts written
for V1.0 still run and get the new look.
- **One-step 3D setup:** `blz blender setup --yes` installs everything the style needs, automatically, in its own
  folder: Blender 4.5 LTS (any Blender you have is left alone, including newer versions the 3D kit does not support), the
  MPFB add-on, the MakeHuman CC0 people packs (people, facial expressions, shoes) and a CC0 texture and sky set from Poly
  Haven. It checks the GPU and the free space, can be run again to continue after a dropped connection, and
  `blz blender bench` measures render speed so the time can be told up front. `BLIZMATT_DATA` puts it on another drive.
- **The look:** native 1080x1920 renders on the GPU (Cycles, denoised), a cyan sky that lights the scene through a
  real HDRI, a hard sun, a Standard-view grade that keeps colours saturated, bloom only on real highlights; draft (fast
  preview), hd and ultra quality.
- **People:** Indian looks by default, facial expressions (smile, happy, thinking, worried, surprised, angry ...),
  glasses, teeth and tongue, recoloured outfits with real fabric weave, skin pores, hair colours, kids to elders.
- **Hands and life:** straight wrists, relaxed hanging hands, real pointing, fists, grips; 17 poses incl. explain,
  present, stop, arms crossed and holding a cup or glass; a hand placed exactly where it belongs (`B.reach`: chin in hand
  when thinking, a glass held at the chest); aiming at a point; turning toward people; blinks, breathing, a drifting head
  and lip sync on the reel's voice. Outfits recolour garment by garment (a shirt keeps its colour down to the hem, a suit
  keeps jacket, shirt and tie apart) and never show socks through slim trousers.
- **Places:** a lesson-studio sweep and 8 furnished rooms (home, classroom, office, bedroom, a kitchen with a gas stove,
  pressure cooker and wall cabinets, hospital, old building, shop) with two-tone painted walls and windows the sun shines
  through; new props (desk, chair, shelf, board with text, bed, counter, laptop, phone, cup, book, crate, stove, cooker,
  cabinets) and photo-real materials. Glasses, bottles and water render crystal clear.
- **Explainer effects:** glows inside objects, x-ray shells, decals that move with clothes, and screen anchors
  (`anchors.json`) so labels and rings sit exactly beside the subject. Framing helpers (`shot_camera`, `push`, `orbit`).
- **Polish loop:** `blz blender check` finds missing, dark, clipped or flickering frames and makes a contact sheet per shot;
  `--resume` continues an interrupted render; STYLE.md has the full shot grammar and polish checklist.
- **Story layer:** bold captions with the key word on a lime box, dark pill labels with a coloured dot (`ds.pill`); the
  classic outlined look stays as `ds.say(md, {look: 'outline'})`. Older shot scripts keep working.

## India Edition V1.0 · 20 November 2026
The Blizmatt AI Video Skill made for Indian creators and brands, made by Blizmatt.

- **Languages:** Hindi and English (India) by default, plus Hinglish, Marathi, Gujarati, Bengali, Tamil, Telugu,
  Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu and 13 world languages (27 in all). Scripts are written natively
  (बोलचाल Hindi, natural Hinglish), every Indian script renders with the right fonts (Devanagari is bundled), letters
  never break apart in captions or animations, numbers use lakh / crore (₹2,50,000), and the ElevenLabs voice speaks
  each language with exact word timings. One reel can be in another language any time ("Tamil mein banao").
- **Easier setup:** 5 steps in your language. The style step is 3 plain questions (what you make, the look, presenter
  or not) that show your **3 best styles**, plus the redesigned **style gallery** (English / हिंदी switch, top picks,
  Popular in India, categories, search) with a **Use this style** button that saves your choice. **Auto** picks the
  best style for every topic (`blz styles --for "<topic>"`).
- **13 new styles (49 in all):**
  - from Indian reel trends: **rupee-cards** (money cards on peach), **crayon-host** (crayon presenter),
    **acid-beat** (beat-synced promo), **cut-paper** (paper-cut journeys), **block-steps** (blocky step guide);
  - **chat-story** (a story told as a phone chat), **filmy-poster** (Bollywood poster drama with realistic backlit hero
    silhouettes), **map-story** (3D globe that dives into India, always with its official boundary; states, pins,
    routes, heat maps), **clay-pop** (claymation 3D on twos), **stadium-live** (an original cricket broadcast package:
    scorebug, SIX! stingers, ball tracker, win predictor), **utsav-glow** (festivals: mandala, rangoli, diyas, toran,
    fireworks, gulal), **collage-zine** (paper collage, ransom letters, stop-motion);
  - **3d-story**: realistic 3D people rendered in Blender (free, optional: `blz blender setup`), with rooms, props,
    poses and camera moves, composed with huge outlined captions.
- **Understand, research, then plan:** every reel starts with a topic brief (sourced facts, hook, angle, CTA) and one
  visual per beat (`guides/topic-to-visuals.md`); every style guide now has a **Visual vocabulary** table so any topic
  fits any style.
- **Sounds:** new boom, swell, dhol, temple bell (ghanti), firework, crackle, bat, crowd and stumps effects.
- **Understands how you ask:** name a style by its name, number, Hindi name or a description ("woh chat wala",
  "क्रिकेट स्कोरबोर्ड जैसा", "#43"), even with typos. `blz styles find` matches it and shows the closest styles when two
  could fit, so Claude asks instead of guessing. Language names work in any script too ("तमिल में", "gujrati").
- **Built for the phone screen:** every style keeps its text clear of Instagram's header, caption area and side
  buttons. `blz check` measures the letters themselves, so short centred lines are no longer flagged.
- **Safe by design:** the preview and gallery pages answer only this computer, never serve files from outside the
  reel folder, and accept a style pick only from the gallery itself. Keys are never shown, and Blender receives file
  paths separately, never written into the code it runs.
- **Remembers what you want:** say it once ("always end with my handle @name", "use my logo", "no music") and it is
  saved for every reel (`blz prefs`); new reels print your instructions and get your logo in `assets/`. Setup asks for
  your handle, call to action, logo and colours (optional).
- **Remembers each reel's voice and music:** your own recording is kept inside the reel, and its voice, speed and music
  (a mood or your own track: `blz music <reel> --file song.mp3`) are saved in `reel.json`, so a script fix never loses
  them. Silent recordings, a recording that does not match the script, and an empty script are caught with a clear
  message.
- **Reliable on a busy computer:** a render that loses its browser (low memory) tries again by itself with one worker,
  brief Windows network and screenshot errors are retried, scene code stuck in a loop ends with a clear message instead
  of hanging, every font loads before the first frame, `setup`, `doctor` and `check` name any missing font file or
  photo, and settings are saved safely (a crash mid-save can no longer wipe them; a damaged settings file is kept and
  reported, never silently replaced).
- **Fixes:** fonts in non-Latin reels no longer replace a style's English text with a fallback font; Hindi captions
  break at the danda (।); reel folders can have Hindi names; .srt subtitles end each cue at a sentence end in any
  script and never overlap; a script line starting "#1" is spoken (only "# notes" are skipped); voice style tags like
  [excited] never show up in captions; "my own videos" in the style questions puts Footage Pop first.

## V1.0 · 15 November 2026
First release of the Blizmatt AI Video Skill, made by Blizmatt.

- **36 original styles**, each with a style guide, a component kit, a working demo, 8-12 reference frames and a
  preview video: blizmatt-sketch, liquid-motion, blizmatt-glass, lantern-glow, showroom-3d, paper-steps, peach-float,
  narrator-editorial, orange-editorial, kinetic-minimal, app-promo, swiss-grid, blueprint, whiteboard, pixel-rpg,
  iso-system, dark-keynote, transit-map, case-file, paper-popup, living-screencast, proof-paper, blue-editorial,
  footage-pop, versus-arena, tech-grid, breaking-news, chalkboard, comic-pop, neon-glow, voxel-world, cinematic-3d,
  aurora-glass, data-story, terminal-hacker, luxe-noir.
- **Guided setup:** type "setup" and Claude downloads the render tools, connects ElevenLabs (the key goes from your
  clipboard into a private file, never into the chat), lets you pick your default style in the visual
  **STYLE GALLERY.html** (every style moving, no AI usage) and sets your Claude plan. `blz setup` shows what is left.
- **Engine:** frame-exact timeline with springs and custom eases, word-cued timing, 31 entrances, 16 exits,
  10 word animations, 23 transitions (+ style transitions), camera moves, CSS 3D, canvas particles, gooey liquid
  shapes, hand-drawn strokes and filters, an original narrator and mascot, 132 original icons, 50+ UI components,
  real footage (frame sequences), and three.js 3D with reflections and bloom. 30 or 60 fps, motion blur.
- **/liquid-motion:** a 60 fps "made in code" showreel: one technique per beat inside a viewfinder HUD (light,
  kinetic type, 3D, data, particles, product UI, metaballs), with the wide Archivo wordmark font included.
- **Audio:** ElevenLabs voices with word timings, your own cloned voice, or your own recording (timed with
  ElevenLabs speech-to-text, or estimated from your script without a key). 12 original music moods with tempo and
  intro control, 26 original sound effects plus a CC0 library of 14 real recorded sounds from Openverse
  (`blz sounds` finds and adds more), ducking and -14 LUFS loudness.
- **Captions:** word-timed chunk/word captions in every style's look; safe-zone aware; .srt export.
- **Quality check:** `blz check` scores safe zones, cut-off and tiny text, contrast, overlaps, frozen stretches,
  pacing, dead air and loudness.
- **Robust on any machine:** paths with spaces and any language, a fresh ffmpeg found without restarting, render
  workers sized to free memory, stale render locks cleared, friendly messages for every missing piece.
- **Slash commands** for every style (`/blizmatt-sketch`, `/style-1` …), `/blizmatt` (your default or auto style),
  `/blizmatt-styles` and `/blizmatt-setup`.
- **Guides:** scripting, direction, engine, audio, captions and platforms, localisation, review, rights and disclosure.
