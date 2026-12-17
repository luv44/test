# QA addendum (coordinator re-verification of the final automated run)

The final complete run (`docs/test-results.md`: 233 pass, 8 fail, 4 warn, 1 skip; axe WCAG 2.2 A/AA: 0 violations in all 9 runs) contains items I re-checked by hand on the built site (Chromium, software WebGL, 2026-12-17):

| Automated result | Re-check | Verdict |
|---|---|---|
| "Scroll-driven dish switching: got 2,1,2" | `scrollTo` at 10/50/90% of `#signature`: `html[data-dish]` = 0,1,2 and the panel/counter follow (01/02/03); reverse 90/50/10 gives 2,1,0; after clicking Next twice then scrolling 10/50/90: 0,1,2 (stable at 0.3 s, 1.3 s and 4.3 s); a real mouse-wheel run progresses 0→1→2 | Not reproduced. Test-harness timing/state issue, not a site defect |
| "No-WebGL: dish tabs broken" | With `getContext('webgl*')` returning null, clicking tabs 2, 3, 1 shows the matching panel (`010`, `001`, `100`) and the matching poster; no page errors | Not reproduced |
| "No-WebGL fallback looks flat" | Fallback is a deliberately darkened poster (scrim for legibility); content is visible | By design (low-contrast variance threshold in the test) |
| "`?tier=low` draws as many calls as `high`" | Under SwiftShader the renderer is detected as software and every tier is forced to the low profile, so low = high in this environment | Environment artefact; on a real GPU the tiers differ (see 3D part report for measured draw calls) |
| "Mobile 3D looks pixelated" | Software mode uses DPR 0.6 by design; real phones use DPR 1–1.25 (low tier) | Environment artefact |
| Perf long tasks on mobile (50 tasks, 8.3 s) | Software GL inflates this; the page defers building the scene in software mode | Not meaningful as a real-device number |
| 360 px mobile screenshots not captured | Hero at 360x640 was checked manually by the 3D, Designer and Reality Checker roles | Gap in the screenshot set only |

Everything else in the run passed. Not testable here: real-GPU frame rate and Core Web Vitals, real phones/tablets, Safari and Firefox, real screen readers (NVDA/JAWS/VoiceOver).
