# Construction Master

Original stylized 3D construction simulator (Three.js, Jolt Physics, Recast Navigation). One codebase, two builds:
`npm run build:all` → `dist/web` (Netlify-ready) and `dist/youtube` (YouTube Playables).

## Status (honest)
- **22 of 30 contracts are playable and verified** by a reference bot that plays through the real control interface (`npm run test:sim`).
  Verified: 1, 2, 3, 6, 7, 11, 13–18, 20–27, 29, 30.
  **Not finished (shown as "In development", locked):** 4, 5, 8, 9, 10, 12, 19, 28 - their reference bots did not complete them within sensible limits.
- Sandbox exists (excavator + dump truck only).
- Levels share mechanics and are parameter variations (layout, quantity, limits), not unique set pieces. Time/budget limits are derived from bot runs (~2.2x), not tuned by human playtesting.
- Vehicles are kinematic Jolt bodies with arcade driving (no Jolt wheel constraints). Terrain is a simplified heightfield; Jolt ground is flat. Bridges are pier/deck block viaducts.
- Workers/ambient trucks use Recast on web and a JS grid A* on YouTube.
- FPS measured headless on software GL (10-26 fps) is a floor, not a device benchmark. No real-device test was done.
- YouTube build: asm.js Jolt (5.0 MiB, above the 512 KiB per-file guidance); no WASM/eval/workers. **Not certified.** Manual: Google's Test Suite, policy review, metadata, real-device test.

## Tests
`npm run test:sim` (54 tests, 8 skipped = unfinished levels), `npm run test:browser` (12 Playwright tests incl. an ~8 min real-keyboard Mission 1 playthrough).
Gameplay video: `node tests/browser/record-video.mjs` → `test-results/gameplay-30s.mp4`.
