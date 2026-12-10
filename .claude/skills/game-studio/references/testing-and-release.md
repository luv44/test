# Testing and release

| Layer | Command | Covers |
|---|---|---|
| Skill unit tests | `scripts/selftest.sh` | analyser rules, input maths, zip writer, verify rules |
| Skill e2e | `scripts/selftest.sh --e2e` | scaffold, build, smoke, verify, responsive, zip on a fresh project |
| Game smoke | `cd games/<g> && npm test` | both builds boot, no console errors, SDK lifecycle with mock, libs not loaded by main page |
| Responsiveness | `scripts/responsive-test.mjs <g> --target web|youtube` | 4 viewports, fit, scrollbars, touch/keyboard moves the starter, FPS floor |
| Verification | `scripts/verify.mjs <g> --smoke` | static SDK/cert checklist |
| Release | `scripts/package.mjs <g> --build` | ZIPs + SHA256SUMS in `games/<g>/release/` |

Performance notes
- Headless Chromium uses software rendering: the FPS check is a floor to catch regressions, not a device benchmark. Measure on a real mid-range phone before claiming 60 fps.
- Track `npm run size`; fail reviews if a 2D game's output grows unexpectedly (a 2D build must not contain Jolt/Recast code).
- `?debug` in the URL exposes `window.__studio` (the starter scene) for tests; remove or keep it harmlessly in real games.

Playwright is resolved from the global install (`NODE_PATH`); without it browser tests print SKIP, and `REQUIRE_BROWSER_TEST=1` turns that into a failure.
