# YouTube Playables: integration and certification

Source of truth: Google's YouTube Playables documentation and Test Suite. **This environment could not reach
developers.google.com**, so the list below is what the template and its helper library implement plus items marked
"confirm". Always re-read the current official requirements before submitting.

## What `verify.mjs` checks automatically
| Check | Meaning |
|---|---|
| `youtube.sdk-first-script` | `https://www.youtube.com/game_api/v1` is the first `<script>` (template guidance) |
| `youtube.no-other-external-urls`, `youtube.relative-paths` | nothing else loaded over the network; paths work from any sub-path |
| `web.no-sdk` | browser build is independent of YouTube |
| `src.firstFrameReady`, `src.gameReady` | both called; runtime order proven by `npm test` (mock SDK) |
| `src.pause-resume` | `onPause` / `onResume` handled (game must actually pause) |
| `src.save-data`, `src.send-score`, `src.audio` | recommended integrations |
| `runtime.smoke` (`--smoke`) | mock-SDK lifecycle in headless Chromium |

## Always manual (never mark done without evidence)
1. Run `dist/youtube` in Google's YouTube Playables **Test Suite** and review every SDK call it reports.
2. Compare build size and load time with Google's **current** limits (confirm); `verify` prints the size.
3. Read the current **content/policy/certification** requirements (confirm: ads, purchases, accounts, external links, audio behaviour, performance targets).
4. Submission metadata: title, description, thumbnail, rating/disclosure fields.
5. Test on a real phone: touch, orientation, backgrounding, audio mute.

## Notes
- The mock SDK proves *our calls and ordering*, not that Google accepts the game.
- Persist progress with `saveData` (JSON string, keep small, no lone UTF-16 surrogates: the helper sanitises) and read it with `loadData` wrapped in `withTimeout`.
- Outside YouTube, `YouTubePlayables.*` calls are safe no-ops, so shared code works in both builds.
