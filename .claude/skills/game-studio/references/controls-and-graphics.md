# Controls and procedural graphics

## Controls (`src/game-studio/Controls.js`)
    this.controls = new Controls(this);                 // in create()
    const { x, y, action, actionPressed } = this.controls.read();   // in update(), x/y in -1..1
- Desktop: arrows or WASD, SPACE = action. Touch: drag anywhere = floating stick; second finger tap = action.
- Pure maths is in `inputMath.js` (unit-tested): `stickVector`, `keyAxis`, `mergeAxes`, `deadzone`.
- Rules: every action reachable on both input types; touch targets at least ~48 px on the screen; no hover-only UI; no right-click/keyboard-only features; never rely on `window.devicePixelRatio` for layout; use `Phaser.Scale.FIT` (portrait 720x1280 design) or `EXPAND`.
- Single-tap games: use `input.on('pointerdown')` and SPACE for the same handler.

## Procedural graphics (`src/game-studio/procedural.js`)
- `makeTexture(scene, key, w, h, (g) => ...)` draws with Phaser Graphics and caches a texture; helpers `orbTexture`, `shardTexture`, `starfieldTexture`; `seededRandom(seed)` for repeatable art and levels.
- Benefits: zero asset licences, tiny builds, crisp at any size. Keep palettes consistent; add glow with low-alpha larger shapes.
- Audio: if you add sound, generate it with WebAudio, and honour the SDK audio setting (`YouTubePlayables.isAudioEnabled()` / `setAudioChangeCallback`).
