Changed after final round: removed stale "authored without a shell" wording (now "measured by the coordinator on 2026-12-17"); removed poster-first claims; added "the Lighthouse run does not exercise the full 3D scene" to docs and the SUMMARY template.

Changed after review round 2: lighthouse.mjs now writes a "Method and caveats" block at the top of SUMMARY.md (headline table after it); docs/seo-performance.md stale "authored without a shell"/"not generated" text replaced, added "What the Lighthouse numbers do not tell you" and build sizes (from coordinator's 2026-12-17 build log, not re-measured by me; no Bash).

Changed after review round 1: production mode now uses clean titles/descriptions (no "(Demo)"/"fictional"), neutral OG/Twitter/JSON-LD description and OG alt; demo unchanged; documented in docs/seo-performance.md. Not rebuilt by me (no Bash).

Changed after round 2: still NO Bash (cannot build). Read coordinator's dist/ output. Fixed real bug: `$$$$` priceRange was emitted as `$$` (String.replace `$` pattern) -> function replacer. Added `latinFontsOnly` plugin (drops cyrillic/greek/vietnamese/etc. @font-face from fontsource CSS; latin + latin-ext kept; needs NO main.js change, imports stay as-is). Renamed app 3D chunk to `scene-*.js` (vendor stays `three-*.js`); modulepreload stripper covers both; dist/index.html had none (verified). Verified in dist: head tags, JSON-LD, 3 latin-only font preloads, CSP hash present, _headers. NOT verified: production build, sitemap/robots/manifest/icon/og file existence, CSP vs blob:/Worker/eval (no grep). Commands: `npx vite build && SITE_MODE=production npx vite build --outDir dist-prod` then `grep -rlE "blob:|new Worker|eval\(|new Function" src`.

# 04 SEO and Performance specialist report

## Summary
All four deliverables are written, but NOTHING WAS EXECUTED: this session had no Bash/shell tool (only Read/Write/Edit/Web tools), so I could not run `vite build`, sharp, the image script, the report script or Lighthouse. Every file is unverified code. There are no measured numbers (no bundle sizes, no Lighthouse scores). Someone with a shell must run the verification list below first; expect small fixes.

## Files
- `vite.config.js`: SITE_MODE plugin (demo/production), per-page head injection, JSON-LD, CSP hash, `_headers`, `vercel.json`, robots, sitemap, manifest, icons and OG image (sharp, at build), font preload, three-modulepreload stripping, manualChunks (three/gsap/lenis), multi-page inputs (index, legal, 404).
- `public/favicon.svg` (copper flame on ink).
- `scripts/optimize-images.mjs` (`--force`, `--check`, `--src`, `--out`), `scripts/build-report.mjs`, `scripts/lighthouse.mjs`, `scripts/package-zip.mjs` (pure-Node zip writer: source zip + deploy zip into `release/`).
- `package.json` scripts added: `build:prod`, `images`, `report`, `lighthouse`, `zip`, `capture` (`build` untouched; existing `build:demo`/`build:production` kept).
- `docs/seo-performance.md` (has BUILD-REPORT markers for the report script).
- I did NOT edit the three HTML `<head>` blocks: the plugin strips and replaces their static title/description/robots at build, so the static values remain as dev fallbacks.

## Decisions
- Head tags are injected by a `transformIndexHtml` (order post) string transform, so font file names and modulepreload data come from the real bundle.
- CSP: script-src with sha256 of the inline `.js` snippet (computed at build), `style-src 'unsafe-inline'` kept (GSAP/inline styles), JSON-LD is a data block so needs no hash. `connect-src 'self'` as asked; if 3D loads textures via fetch of blob: URLs, add `blob:`.
- Titles: index 46 chars, legal 52, 404 36. Descriptions are 120-160 (plugin warns otherwise).
- 404 is `noindex, follow` even in production; omitted from sitemap. Demo omits canonical.
- JSON-LD included in both modes; no Review/AggregateRating, no sameAs.
- Minifier is Vite 8 default (Oxc), not esbuild/terser.
- Image widths above the source width are skipped (no upscaling); `manifest.json` lists what exists.
- Lighthouse runs a built dir with `_headers` applied; production build goes to `dist-prod`, demo `dist`. Default 1 run per cell with `--runs`; the npm script uses 3.

## Real measured numbers
None. See above.

## Requests to other owners
- Frontend: lazy-load three via `import('./three/index.js')` after first paint; hero `<h1>` must not wait on JS; never `loading="lazy"` on above-the-fold images; every `<img>` needs width/height; hero-m srcset must follow `public/images/manifest.json` (widths above source are not generated).
- 3D dev: render `hero-m` at >= 1200 px wide (and others >= 1600 if wanted) or the 1200/1600 variants will not exist; tell me if more image names than the nine contract names are added (script is generic). Render `hero.png` as a clean frame without loader/UI since it becomes the 1200x630 OG image (center-cropped).
- UI Designer: add metric-matched fallback faces (size-adjust/ascent-override) for Fraunces Variable and Inter Variable to limit CLS from `font-display: swap`; ensure text contrast AA.
- Tester: check no CSP violations in the console on the built site served with `_headers` (e.g. via `node scripts/lighthouse.mjs --only=demo`); confirm `vite preview` does not apply headers.
- Coordinator: `build` script is plain `vite build`; run `npm run images` before it once captures exist.

## Honest verification (to run, in order)
1. `npx vite build` and `npm run build:prod`; open `dist/index.html` and `dist-prod/index.html` heads; confirm single title/description/robots, preloaded latin fonts, no modulepreload of `assets/three-*.js`, `dist/_headers` has a `sha256-` in script-src.
2. If Rolldown rejects `manualChunks` under `rolldownOptions.output`, switch to `output.codeSplitting.groups` / `advancedChunks` (names three, gsap, lenis).
3. `node scripts/optimize-images.mjs` (not tested; no test PNGs were generated, nothing placed in `captures/`), `npm run report`, `npm run lighthouse` (assumes `lighthouse` Node API default export and Chrome under /opt/pw-browsers; port 9333 is hardcoded), `npm run zip`.
4. Validate JSON-LD in the Rich Results Test / schema validator (property names were written to schema.org spec but not machine-validated).
