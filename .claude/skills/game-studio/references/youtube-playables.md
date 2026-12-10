# YouTube Playables: integration and certification

Source of truth: Google's YouTube Playables documentation and Test Suite
(https://developers.google.com/youtube/gaming/playables/certification/requirements). The rules below were read
from the official page; re-read it before every submission because limits change.

## Rules encoded in `verify.mjs`
- SDK script is the first script; `firstFrameReady()` before `gameReady()`; `saveData` only after `loadData` resolved.
- Pause/resume through SDK `onPause` / `onResume`; do not use the Page Visibility API; do not read `navigator.language`.
- Bundle: initial download < 30 MiB, total < 250 MiB, at most 8000 files, file names `[A-Za-z0-9_.-]`, individual files SHOULD be < 512 KiB.
- YouTube may reject WebAssembly, `eval`/`new Function` and workers: prefer pure-JS builds (e.g. asm.js physics, JS path-finding) in the YouTube target and warn otherwise.
- No third-party ads or payments.

## What `verify.mjs` checks automatically
| Check | Meaning |
|---|---|
| `youtube.sdk-first-script` | `https://www.youtube.com/game_api/v1` is the first `<script>` (template guidance) |
| `youtube.no-other-external-urls`, `youtube.relative-paths` | nothing else loaded over the network; paths work from any sub-path |
| `web.no-sdk` | browser build is independent of YouTube |
| `src.firstFrameReady`, `src.gameReady` | both called; runtime order proven by `npm test` (mock SDK) |
| `src.pause-resume` | `onPause` / `onResume` handled (game must actually pause) |
| `src.save-data`, `src.send-score`, `src.audio` | recommended integrations |
| `youtube.total-size`, `file-count`, `file-names`, `large-files` | official bundle limits |
| `youtube.no-page-visibility`, `no-navigator-language`, `no-wasm-eval-workers` | restricted APIs in shipped JS |
| `runtime.smoke` (`--smoke`) | mock-SDK lifecycle in headless Chromium |

## Always manual (never mark done without evidence)
1. Run `dist/youtube` in Google's YouTube Playables **Test Suite** and review every SDK call it reports.
2. Confirm the initial-download size (< 30 MiB) and load time in the Test Suite; `verify` checks the totals.
3. Review the content/policy requirements that cannot be automated (ads, purchases, accounts, external links, audio behaviour, performance targets).
4. Submission metadata: title, description, thumbnail, rating/disclosure fields.
5. Test on a real phone: touch, orientation, backgrounding, audio mute.

## Notes
- The mock SDK proves *our calls and ordering*, not that Google accepts the game.
- Persist progress with `saveData` (JSON string, keep small, no lone UTF-16 surrogates: the helper sanitises) and read it with `loadData` wrapped in `withTimeout`.
- Outside YouTube, `YouTubePlayables.*` calls are safe no-ops, so shared code works in both builds.
