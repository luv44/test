# Construction Master

Original stylized 3D construction simulator (Three.js, Jolt Physics, Recast Navigation). One codebase, two builds:
`npm run build:all` → `dist/web` (Netlify-ready) and `dist/youtube` (YouTube Playables).

## Status (honest)
- **25 of 30 contracts are playable and verified** by a reference bot that plays through the real control interface (`npm run test:sim`).
  Verified: 1–4, 6–8, 11–18, 20–27, 29, 30.
  **Not finished (shown as "In development", locked):** 5, 9, 10, 19, 28 - their reference bots did not complete them even with 3x limits (5 stalls, 9-10 two-truck convoys, 19 and 28 dig-then-crane combos).
- Sandbox has all six machines, rocks and a block pallet; no limits.
- Levels share mechanics and are parameter variations (layout, quantity, limits), not unique set pieces. Time/budget limits are derived from bot runs (~2.2x), not tuned by human playtesting.
- Vehicles are kinematic Jolt bodies with arcade driving (no Jolt wheel constraints). Terrain is a simplified heightfield; Jolt ground is flat. Bridges are pier/deck block viaducts.
- Workers/ambient trucks use Recast on web and a JS grid A* on YouTube.
- FPS measured headless on software GL (10-26 fps) is a floor, not a device benchmark. No real-device test was done.
- YouTube build: asm.js Jolt (5.0 MiB, above the 512 KiB per-file guidance); no WASM/eval/workers. **Not certified.** Manual: Google's Test Suite, policy review, metadata, real-device test.

## Tests
`npm run test:sim` (54 tests, 5 skipped = unfinished levels), `npm run test:browser` (12 Playwright tests incl. an ~8 min real-keyboard Mission 1 playthrough).
Gameplay video: `node tests/browser/record-video.mjs` → `test-results/gameplay-30s.mp4`.
