# Browser + YouTube Playables workflow

Layout
- `templates/phaser-youtube-playables/` – official upstream template, kept pristine (see `UPSTREAM.md` for commit).
- `templates/phaser-dual-target-overlay/` – our additions: one Vite config with `--mode web|youtube`, scripts, smoke test.
- `games/<name>/` – each game; one codebase, two builds.

New game
    playables-workflow/new-game.sh my-game
    cd games/my-game
    npm run dev:web        # http://localhost:8080  (no YouTube SDK)
    npm run dev:youtube    # http://localhost:8081  (SDK script included)
    npm test               # builds both, then smoke-tests both
    npm run size           # compare output sizes

Outputs: `dist/web` (host anywhere) and `dist/youtube` (upload to YouTube Playables).

How the targets differ
- `web`: the `game_api/v1` script tag is removed at build time; `YouTubePlayables` helper calls become no-ops.
- `youtube`: SDK script kept as the first script; game calls `firstFrameReady` then `gameReady`, `loadData/saveData`, `sendScore`, pause/resume, audio callbacks.
- Put game logic in `src/`; call platform features only via `YouTubePlayables.*` (safe in both targets). `__TARGET__` is available for branching.

Testing and limits
- `tests/smoke.mjs` uses Playwright with a **mock** `ytgame` (no network). It checks call order (firstFrameReady < gameReady), loadData, pause/resume registration and zero console errors. Set `NODE_PATH` to a global playwright install if needed; `REQUIRE_BROWSER_TEST=1` makes a missing browser a failure.
- The mock proves the integration calls, not Google's rules. Before submitting, run the build in the official free SDK Test Suite
  (https://developers.google.com/youtube/gaming/playables/test_suite) and check Google's size/policy limits.

Optional 3D libraries
- `playables-workflow/add-lib.sh <game> physics|nav|all [--demo]` adds Jolt Physics / Recast Navigation to one game only.
  See `templates/phaser-optional-libs/README.md`. A game without them is byte-for-byte as small as before (verified: no lib code in its dist).

Skill
- `/game-studio <concept>` (`.claude/skills/game-studio/`) drives this whole workflow: analyse, scaffold, build, verify, package. `games/orb-dodge` is its starter output.
