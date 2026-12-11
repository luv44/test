---
name: game-studio
description: End-to-end game development workflow for this repo. Use when asked to design, build, test, package or publish a game (browser + YouTube Playables), pick an engine, reuse an OpenGame template, add touch/desktop controls, or verify YouTube Playables SDK integration. Invoke with /game-studio <game concept>.
argument-hint: <game concept, or "verify|package <game-name>">
---

# Game Studio

Turns a game concept into two deployable builds from one codebase: a standalone **browser** version and a separate
**YouTube Playables** version. `$ARGUMENTS` is the concept (or `verify <game>` / `package <game>` to jump to those steps).

All paths are relative to the repo root. Scripts live in `.claude/skills/game-studio/scripts/`. Reference notes are in
`references/` (read the one you need, not all of them): `engine-selection.md`, `controls-and-graphics.md`,
`youtube-playables.md`, `testing-and-release.md`.

## Rules
- Original work only: write your own code, art and audio. OpenGame templates are for studying mechanics and structure; never copy their art, names or branding into a shipped game. Respect each template's licence.
- No paid services or paid APIs. No network calls at game runtime (the YouTube SDK script is the only allowed external URL, and only in the YouTube build).
- Do not download packages, fonts or assets without the user's OK; the npm packages already used by `playables-workflow/` are fine.
- Never claim certification. Automated checks cannot replace Google's Test Suite and policy review; report those as manual items.
- Report failures as they are. If a test fails, show the output; do not weaken the test.

## Workflow

1. **Analyse the concept.** Run `node .claude/skills/game-studio/scripts/analyse-concept.mjs "<concept>"`. It returns dimension, genre, engine, whether Jolt/Recast are needed, matching OpenGame templates, warnings (multiplayer, ads, accounts, gambling) and the scaffold command. Confirm scope with the user if the concept is ambiguous (one question, with a recommendation).
2. **Select the engine.** Follow the analyser, see `references/engine-selection.md`. Default is Phaser 3 for 2D. True 3D uses Three.js (an OpenGame template); the dual-target scaffold is Phaser-only, so 3D needs manual adaptation: say so.
3. **Use OpenGame templates when suitable.** If `opengame.useTemplate` is true, read the template's `DESIGN.md` and source in `opengame/templates/games/<id>` (set up with `opengame-setup/setup.sh` if the checkout is missing). Use it for mechanics, pacing and structure only.
4. **Phaser for lightweight 2D.** Scaffold with `.claude/skills/game-studio/scripts/new-project.sh <name> --starter`. This creates `games/<name>` with both targets, controls, procedural helpers and the small original "Orb Dodge" starter to replace.
5. **Jolt / Recast only when required.** Add flags only if the analyser says so: `--physics` (3D rigid bodies), `--nav` (3D/navmesh agents), `--demo` with both. 2D physics uses Phaser Arcade/Matter; 2D pathing uses grid A*/steering. Libraries load lazily, and 2D games must not contain their code.
6. **Develop original gameplay and procedural graphics.** Edit `games/<name>/src/`. Draw all sprites with `src/game-studio/procedural.js` (no image files). Keep platform calls behind `YouTubePlayables.*` and use `__TARGET__ === 'youtube'|'web'` for target differences (e.g. save with `saveData` vs `localStorage`).
7. **Mobile touch and desktop controls.** Use `src/game-studio/Controls.js` (arrows/WASD/SPACE, touch drag stick, second-finger action). Never make a game keyboard-only or mouse-only. Details: `references/controls-and-graphics.md`.
8. **Test gameplay, performance, responsiveness.** `cd games/<name> && npm test` (builds both targets, smoke-tests both with a mock SDK), then `node .claude/skills/game-studio/scripts/responsive-test.mjs <name> --target web` and `--target youtube` (phone portrait/landscape, tablet, desktop: canvas fit, no scrollbars, input moves the game, FPS floor, no console errors). Add game-specific tests under `games/<name>/tests/`. Playtest the actual rules (win, lose, restart, score), not just that it loads.
9. **Standalone browser build.** `npm run build:web` gives `games/<name>/dist/web` (no SDK script, hostable anywhere).
10. **YouTube Playables build.** `npm run build:youtube` gives `dist/youtube` (SDK is the first script; `firstFrameReady` then `gameReady`; pause/resume; save/load; score).
11. **Verify SDK integration and certification.** `node .claude/skills/game-studio/scripts/verify.mjs <name> --smoke`. FAIL must be fixed. WARN needs a decision. MANUAL items (Google's Test Suite, current policy and size limits, store metadata) must be listed for the user, not marked done. See `references/youtube-playables.md`.
12. **Deployment ZIPs.** `node .claude/skills/game-studio/scripts/package.mjs <name> --build` writes `games/<name>/release/<name>-<version>-web.zip`, `-youtube.zip` and `SHA256SUMS` (reproducible, `index.html` at the zip root). Report sizes and checksums.

## Final report (keep short)
Chosen engine and why; libraries added (or "none"); test results with counts; both build sizes; verify summary with manual items listed; ZIP paths. Commit and push only when the user asks.

## Self-test
`.claude/skills/game-studio/scripts/selftest.sh` runs the skill's unit tests; add `--e2e` for the slow full-pipeline test.
