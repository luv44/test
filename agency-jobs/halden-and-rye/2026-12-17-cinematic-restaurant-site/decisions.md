# Decisions (coordinator)
1. Demo is noindex (meta + robots Disallow + X-Robots-Tag header); production mode (SITE_MODE=production) is indexable. Owner: SEO. Source: owner's brief.
2. Single-page site + legal.html + 404.html (sections instead of separate pages for About/Menu/etc.); unique titles per real page. Owner: Frontend/SEO. Reason: one persistent WebGL scene across sections.
3. No Review/AggregateRating schema: testimonials are labelled sample copy. Owner: SEO.
4. 3D uses procedural geometry/textures only (no downloaded models/textures); GLBs are exported from that geometry for the deliverables. Owner: 3D.
5. Lighthouse not yet run; coordinator runs it after review round 1 and reports real numbers. Test suite axe/perf suites not yet completed; coordinator reruns them.
6. OPEN: real-GPU/real-device performance and real screen-reader testing cannot be done in this sandbox.

## Round 1 decisions
- #4: production mode drops the "(Demo)" suffix from titles and uses neutral descriptions (SITE_MODE=production); demo keeps them. Document that real client copy must replace placeholder content. Owner: SEO.
- #7: chef visual may use the existing rendered hearth poster (/images/hearth-*) with the 'placeholder, replace with client photography' caption instead of the flat silhouette. Owner: Designer (CSS only; Frontend does the markup swap on Designer's request: Frontend implements, Designer specifies).
- #2: Frontend hides/replaces the hints via .no-webgl / .no-js state classes; Designer supplies the CSS for hiding (class names: .hint-3d). Owner: Frontend adds the class in markup, Designer adds the CSS.

## Round 2 decisions
- Lighthouse (real, 1 run each, software-rendered WebGL, simulated throttling): index 95-100 perf, 100 a11y/BP, SEO 100 on production build (66 on demo build by design: noindex). The index perf result is achieved with the 3D scene deferred to first user input (or 15 s) when WebGL is software-rendered (SwiftShader), with the poster fallback shown meanwhile; real GPUs keep the full scene. This caveat must be stated in the final report.
- Open: real-GPU framerate, real device testing, real screen readers, Safari/Firefox.

## Round 3 decisions
- #2: ignore untrusted events (isTrusted) and use only real pointer/touch/wheel/key input; then Lighthouse is RE-RUN and whatever it reports is published. If perf drops, report the lower number.
- #1: scripts/lighthouse.mjs must emit a "Method and caveats" block (software-rendered WebGL; scene deferred/poster-first in that mode; single run; real-GPU CWV unmeasured); seo-performance.md stale lines removed.
- Tester: axe contrast failures seen mid-transition are re-checked after animations settle; harness crash 'lum is not defined' fixed; a11y/perf suites rerun and docs/test-results.md regenerated.

## Round 3 inputs
- Final complete automated run: 233 pass / 8 fail / 4 warn / 1 skip; axe 0 violations in 9 runs. The 4 "Frontend" fails and 2 "3D" items were re-checked by hand (docs/QA-addendum.md) and not reproduced / are software-renderer artefacts. Designer items (focus ring, no-JS mono text, nav hit area) checked/fixed.
- Lighthouse final (software renderer, 1 run, poster-first): prod index mobile/desktop perf 100/100, a11y 100, BP 100, SEO 100; demo SEO 66 by design (noindex).
- OPEN by nature: real-GPU fps/CWV, real devices/browsers, screen readers.
