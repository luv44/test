Changed after review round 2: 404/legal headers now brand + 'Back to home' (.btn--small, href /), no #reserve links, one h1 each; added html[data-dish]=0|1|2 (initial 0, updated on tab, prev/next, scroll, 3D change) for Designer CSS posters. Real dist Playwright: data-dish 0,1,2,1,2 on scroll/tab, 404 and legal render, button links home, zero errors. The Designer has not been told directly.
Changed after review round 1: dish panels are now div role=tabpanel (no article); hero and signature 3D hints carry .hint-3d, hero hint text becomes 'Scroll to explore' under no-webgl via JS; chef silhouette replaced by picture (hearth avif/webp 480/800/1200, class chef__img, caption kept). Rebuilt; Playwright on real dist (GL, no-GL, reduced): no errors, tabs, scroll switching, lightbox, forms pass. No-JS render not separately tested (hints rely on Designer CSS for .no-js).

Changed after round 2: signature scroll selection rewritten (scroll position wins, thirds, lock only while Lenis glides; verified 01/02/03 at 15/50/85% after prev/next/tab use); tabs verified with WebGL off; mobile drawer now inerts main/footer/skip-link and traps Tab in header (DOM order); aria-current now includes the Reserve CTA; 3D integrated per real API (onContextLost -> no-webgl, restored -> back; has-webgl only after exp.ready/first frame, 4s cap; resize after fonts/ready); loader sets --p on .loader; Fraunces italic import present. Real built dist under Playwright (swiftshader GL, no-GL, reduced motion) at 1440x900: zero page errors or failed requests; only swiftshader 'GPU stall ReadPixels' driver warnings; loader finishes; menu filter, lightbox (1600 image loads), form validation pass. Not re-tested: touch swipe, context-loss path, Safari/Firefox.

# Frontend Developer report

Built the full behaviour layer in vanilla ES modules: loader, Lenis+GSAP single ticker, nav with curtain transitions and drawer, reveals, signature dishes (tabs + scroll pin), interior beats, menu filters, gallery lightbox, validated demo forms, open/closed status, guarded WebGL loading with fallback, and reduced-motion handling. Also built the bodies of legal.html and 404.html, upgraded the gallery to <picture> (avif/webp, 480-1600w), and added the footer motion toggle.

## Files
src/main.js; src/js/{state,a11y,scroll,loader,nav,reveal,signature,interior,menu,gallery,forms,hours,webgl}.js; index.html body (gallery picture, footer #motion-toggle); legal.html body; 404.html body.

## Decisions
- Shared `state.js` (lenis, exp, reduced()). Custom events: `hr-scroll` (every scroll), `hr-exp` (3D ready), `hr-ready` (loader done), `motionchange`.
- Reduced motion = html.reduced-motion (OS or footer toggle, localStorage key hr-reduce-motion); destroys Lenis, sets gsap timeScale 1000, shows all reveals.
- Reveals: deviation from brief. A blanket 4s timeout would defeat scroll reveals, so the safety net is: window error before ready, no IntersectionObserver, ScrollTrigger exception, and at 4s anything already on screen is revealed.
- Loader progress = 50% fonts + 50% 3D onProgress (accepts 0..1 or 0..100), min 1.2s (0.2s reduced), force-finish at 8s.
- 3D imported lazily after two rAFs + idle; skipped when Save-Data on; context loss -> no-webgl.
- Deep links (/#menu from legal page) scroll after hr-ready.
- Added `max` date (+90 days) on date input.

## Requests to other owners
- Designer: style `.footer__motion`, `.page-legal`/`.legal` (legal/404 mains), `.btn--ghost`, `.is-hidden` header must translate out only (header-cta may be hidden then); legal header uses `.site-header.is-scrolled` with only brand + Reserve (no nav/toggle).
- 3D: onDishChange(cb) is called with the dish index; main.js calls `selectDish(i,{immediate:true})` once after creation to sync. Keep canvas `webglcontextlost` events on #scene. `dispose()` is called on fallback.
- SEO: images /images/<name>-{480,800,1200,1600}.{avif,webp} must exist for dining, ribeye, scallops, hearth, bar, tart, table (lightbox requests -1600.webp, falls back to the grid src on error).

## Verification (honest)
At test time src/three/index.js did not exist yet, so I tested in a scratch copy with a mock createExperience and empty stubs for missing CSS; the real `npx vite build` failed at that moment only because layout.css etc. were missing (a build of the scratch copy succeeded). The real 3D integration and real styling are NOT verified; please rerun.
Playwright (Chromium) passed with zero console/page errors and no failed requests: loader completes and sets is-ready; nav curtain jump lands on section and focuses its heading; hash updated; menu filters/status counts; signature tab click -> exp.selectDish and scroll-sync back, arrow-key roving tabs; interior beats; reservation validation (empty, bad phone, Monday, success message and focus); contact validation; hours text; lightbox open/arrows/Escape/focus return; motion toggle persists; mobile drawer open/Escape/focus return; legal and 404 load cleanly; no-WebGL path ends in html.no-webgl with loader done; OS reduced-motion starts ready in 0.57s with all reveals shown.
Not tested: touch swipe in lightbox, resize >900 closing drawer, focus trap, Safari/Firefox, real-GPU performance.
