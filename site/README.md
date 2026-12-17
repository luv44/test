# Halden & Rye — cinematic 3D restaurant website (demo)

A premium, scroll-driven restaurant website built with **Three.js (WebGL), GSAP and Lenis**, as a showcase for cinematic restaurant web design.
**Halden & Rye is a fictional restaurant.** Every name, price, hour, address, phone number (555-01xx), email (`.example`), chef and testimonial is a labelled placeholder. The forms are demos and are not connected to any booking or messaging service.

## Quick start
```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # demo build -> dist/  (noindex, private)
npm run build:prod   # production-mode build -> dist-prod/ (indexable)
npm run preview      # serve the last build on :4173
```
Node 20+ recommended (built and tested on Node 22).

## What is in it
- Cinematic hero with a real 3D ribeye on a rotating plate, floating ingredients and embers; custom loader driven by real progress.
- One persistent WebGL scene whose camera is driven by scroll: hero → story (embers) → three signature dishes (ribeye, scallops, apple tart; drag/swipe to turn) → a procedurally modelled dining room (hearth, tables, pendants) dolly through three beats.
- Interactive menu (6 categories, gluten-free/vegetarian filters, prices), gallery with keyboard/touch lightbox, reservation + contact forms with full validation (demo only), opening-hours status, testimonials marked as sample copy, location, social links, legal page, 404.
- Page transitions (curtain), responsive navigation with focus-trapped mobile drawer, skip link, reduced-motion support (OS setting and an on-page toggle).
- Quality tiers (`high`/`medium`/`low`) chosen from device hints, adaptive resolution, software-renderer mode, and a poster-image fallback for no-WebGL and no-JS.

## Project layout
```
index.html, legal.html, 404.html   pages (static HTML is the source of truth for SEO)
src/main.js, src/js/*              UI logic (loader, scroll, nav, menu, gallery, forms, a11y ...)
src/three/*                        3D scene (quality tiers, dishes, room, particles, camera rig, capture entry)
src/styles/*                       design tokens + CSS (see docs/design-system.md)
src/assets-src/captures/*.png      3D renders (masters) -> public/images via scripts/optimize-images.mjs
src/assets-src/models/*.glb        Exported dish models (not loaded at runtime)
scripts/                           capture, image optimisation, build report, Lighthouse, zip packaging
tests/                             Playwright QA harness (links, interactions, 3d, console, layouts, a11y, perf)
docs/                              design system, SEO/performance, accessibility, test results, Lighthouse, screenshots, LICENSES
CONTRACT.md                        module contracts and file ownership used while building
```

## Customising for a client
1. **Brand & copy:** edit the text in `index.html` / `legal.html` / `404.html`. Search for "fictional", "placeholder", "sample" and `.example`, and replace them with real, verified information (real address, hours, phone, email, chef bio). Replace sample testimonials only with real, permissioned reviews.
2. **Colours & type:** `src/styles/tokens.css` (ground `#0c0a08`, bone text, one copper accent). Fonts: `@fontsource-variable/*` imports in `src/main.js`.
3. **Dishes:** `src/three/dishes.js` (geometry/materials per dish) and the `#signature` panels + `#menu` list in `index.html`. Keep dish count and `data-dish` indexes in sync.
4. **Room:** `src/three/room.js`. Camera path, stage timing and beats: the camera rig in `src/three/index.js`; quality tiers: `src/three/quality.js`.
5. **Images:** `npm run capture` re-renders the posters from the 3D scene (needs Chromium with WebGL), then `npm run images` creates AVIF/WebP sizes in `public/images/`.
6. **Real forms:** `src/js/forms.js` validates and shows a demo message. Wire `submit` to a real service (your booking provider, a serverless function, or email service) and **remove the demo banners**. Never ship the demo notice text alongside a live form.
7. **SEO go-live:** set `SITE_URL=https://your-domain` and build with `SITE_MODE=production` (`SITE_URL=... npm run build:prod`). This emits indexable robots/sitemap/canonical/Open Graph/JSON-LD. Replace the placeholder address/phone/hours in the JSON-LD (`vite.config.js`) with real data and add `sameAs` only for real profiles. See `docs/seo-performance.md`.

## Deploying
`dist/` and `dist-prod/` are static sites: upload to any static host (Netlify, Cloudflare Pages, Vercel, S3+CDN). `_headers` and `vercel.json` carry security headers, caching and (demo build) `X-Robots-Tag: noindex`. **Nothing has been deployed or published by this project.**
The demo build is deliberately excluded from indexing; do not use `dist/` as a production site.

## Testing
```bash
npm run build
node tests/run.mjs --dist dist                       # all suites (~15+ min on software GL)
node tests/run.mjs --dist dist --only a11y,perf      # selected suites
npm run lighthouse                                   # Lighthouse, mobile + desktop, demo + production builds
```
Results: `docs/test-results.md`, `docs/accessibility.md`, `docs/lighthouse/SUMMARY.md`, screenshots in `docs/screenshots/`.

## Honest limitations
- Tested only in headless Chromium with **software-rendered WebGL**. Real-GPU frame rates, real phones, Safari/Firefox and real screen readers were not tested.
- Lighthouse runs on a software renderer, so the 3D scene is deliberately deferred in that mode (poster first). The Lighthouse scores therefore describe the poster-first path; see `docs/seo-performance.md`.
- Food and room are stylised procedural CG, not photoreal scans.
- Licences: `docs/LICENSES.md`.
