# SEO and performance

Fictional demo restaurant "Halden & Rye". Everything below is implemented in `vite.config.js`, `public/`, and `scripts/`.
**Status note:** builds, the image pipeline and Lighthouse were measured by the coordinator on 2026-12-17. Measured numbers come from `npm run report` and `npm run lighthouse`; none are invented here.

## Strategy

- Static HTML is the source of truth: all content, headings, menu, hours, and contact are in the HTML. JS and WebGL only enhance.
- The LCP element is the hero `<h1>` (text), which paints with the first CSS. WebGL (three.js) is lazy-imported after first paint and is not preloaded.
- One owner per query: the home page owns the brand/restaurant terms; `legal.html` only owns "privacy/terms/accessibility" for the brand. `404.html` is always `noindex`. No two pages share a title or description. (No Search Console exists for a fictional domain, so the pre-GSC cannibalization method was used: sitemap inventory, then title/H1 comparison.)
- No Review or AggregateRating markup anywhere: testimonials are sample copy.

## Build switch

| | `SITE_MODE=demo` (default) | `SITE_MODE=production` |
|---|---|---|
| meta robots | `noindex, nofollow, noarchive` | `index, follow, max-image-preview:large` (404: `noindex, follow`) |
| robots.txt | `User-agent: *` / `Disallow: /` (no sitemap line) | `Allow: /` + `Sitemap:` line |
| `X-Robots-Tag` header | `noindex, nofollow` (in `_headers`, `vercel.json`) | not sent |
| canonical | omitted | self-referencing absolute URL |
| sitemap.xml | emitted (commented as demo-only) | index + legal, with `lastmod` (build date) |

Commands:

```bash
npm run build                 # demo, output dist/ (private demo, default)
npm run build:prod            # production-mode build into dist-prod/ (uses SITE_URL)
SITE_MODE=production SITE_URL=https://your-real-domain.com npm run build   # real production deploy into dist/
```

`SITE_URL` defaults to `https://haldenandrye.example` (a reserved fictional domain). **It must be replaced** before a production build; the build prints a warning if it is not. Canonical, `og:url`, `og:image`, sitemap, and JSON-LD URLs all derive from it. Deploying under a sub-path also needs `vite build --base=/sub/`; the injected tags assume the site root.

## Demo vs production copy

Demo mode keeps "(Demo)" in titles and "fictional demo" wording in descriptions, OG/Twitter text and JSON-LD. Production mode uses clean titles (`Halden & Rye — Wood-Fire American Table`, `Legal — Halden & Rye`, `Page not found — Halden & Rye`) and neutral descriptions, all unique and within length limits. **Before any real launch, real client copy must replace the placeholders**: the fictional address, phone, email, domain, hours and menu remain in the HTML and JSON-LD until replaced. A production build of this fictional demo is a template check, not something to publish.

## What the plugin injects per page (`<head>`, at build time)

Unique `<title>` (<= 60 chars) and description (120-160 chars; the build warns otherwise), robots, theme-color, color-scheme, canonical (production), icons (SVG, 32 px PNG, 180 px apple-touch), manifest, Open Graph (`website`, 1200x630 JPEG, alt, locale `en_US`, site_name), Twitter `summary_large_image`, preload of the three above-the-fold latin variable fonts (Fraunces normal + italic, Inter normal), and JSON-LD `Restaurant` on the home page (name, description saying "Fictional demo restaurant", url, image, cuisines, `$$$$`, phone, email, PostalAddress, `openingHoursSpecification` matching the hours table: Tue-Thu 17-22, Fri-Sat 17-23, Sun 16-21, Mon closed, `acceptsReservations`, `hasMenu`). `sameAs` is omitted deliberately.

Generated at build into the output dir: `robots.txt`, `sitemap.xml`, `_headers`, `vercel.json`, `site.webmanifest`, `og-image.jpg` (from `src/assets-src/captures/hero.png`, else a generated text card), PNG icons (from `public/favicon.svg`).

## Security headers and CSP

`_headers` (Netlify/Cloudflare Pages) and `vercel.json` carry: CSP, Referrer-Policy, X-Content-Type-Options, Permissions-Policy (camera, microphone, geolocation, payment, usb denied), COOP, HSTS, `no-cache` for HTML, 1-year `immutable` for `/assets/*` and `/images/*`.

CSP: `default-src 'self'`, `script-src 'self' 'sha256-<hash of the one inline script>'` (hash computed at build, so the `.js` class snippet is allowed without `'unsafe-inline'`), `style-src 'self' 'unsafe-inline'` (kept because GSAP/Lenis and component code set inline style attributes; scripts stay locked), `img-src 'self' data: blob:`, `worker-src 'self' blob:`, `connect-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`. If a future feature loads anything cross-origin, the CSP must be extended deliberately. `vite preview` and `vite dev` do NOT apply these headers; `scripts/lighthouse.mjs` serves `dist` with `_headers` applied so CSP breakage shows up in its console-error audit.

Caveat: `/images/*` uses fixed file names (`hero-1200.avif`) with an immutable 1-year cache. When replacing images for a client, change the file names (or the cache rule), or returning visitors keep the old pictures.

## Performance approach

- Chunks (`manualChunks`): `three`, `gsap`, `lenis` are separate vendor chunks. The plugin removes any `modulepreload` of the `three` chunk from the HTML so it is not on the critical path; Frontend must `import('./three/index.js')` dynamically after first paint (verify in the built HTML; see the report).
- `sourcemap:false`, `cssCodeSplit:true`, `assetsInlineLimit:1024`, no modulepreload polyfill, `target: es2022`. Vite 8 minifies with its default (Oxc), not esbuild.
- Fonts: `@fontsource-variable/*` CSS declares every subset with `unicode-range`, so the browser downloads only faces whose range matches page text (latin). Non-latin `.woff2` files do appear in `dist/assets/` but are never requested and never preloaded. Only latin faces are preloaded. Decision: `font-display: swap` (the fontsource default) is kept. CLS risk: swap can shift text if fallback metrics differ. Mitigation for the Designer: define a metric-matched fallback (`size-adjust`, `ascent-override`) for Fraunces and Inter in the CSS, and the preload makes the swap window very short. This is a request, not yet verified (see Lighthouse CLS).
- Images: `scripts/optimize-images.mjs` converts captures to AVIF (q58) and WebP (q74) at 480/800/1200/1600, no upscaling, metadata stripped, with `public/images/manifest.json`. Gallery images use `loading="lazy"`; the hero must not be lazy.
- 3D assets: geometry is procedural (no glTF), so there are no large model downloads; if glTF is added, use Draco/meshopt and KTX2.

## Core Web Vitals

LCP = hero h1 text (no image dependency); WebGL starts after first paint, so it should not gate LCP. CLS: canvas and fallback are `position: fixed` (no layout impact); gallery images carry `width`/`height`; the loader overlays rather than reflows. INP: heavy work lives in the rAF ticker; avoid long handlers. Real numbers: `docs/lighthouse/SUMMARY.md` (only after `npm run lighthouse` has been run).

## Checklist for a real client (not done for this demo)

1. Replace `SITE_URL`, build with `SITE_MODE=production`.
2. Real NAP (name, address, phone) identical on site, Google Business Profile, and structured data; real hours, menu URL (or PDF), reservation URL.
3. Claim and complete Google Business Profile; add `sameAs` with real social profiles.
4. Real reviews only: add Review/AggregateRating markup only if shown reviews are genuine, from a compliant source, and visible on the page.
5. Real photography to supplement the renders (alt text, EXIF-stripped, AVIF/WebP).
6. Connect the reservation/contact forms to a real provider (OpenTable/Resy/Tock or a backend), then update CSP `connect-src`/`form-action`.
7. Analytics only with a consent mechanism; add its host to CSP.
8. Submit `sitemap.xml` in Search Console and Bing Webmaster Tools; confirm indexing; watch Core Web Vitals field data.
9. Legal pages written by a lawyer (the included ones are samples).

## Honest limitations

- Lighthouse in a sandbox with software WebGL is a lab proxy; real devices differ.
- "Optimized 3D assets" currently means procedural geometry and lazy loading, not compressed glTF.
- Sitemap `lastmod` is the build date, not a per-page content change date.
- `og-image.jpg` is only as good as the hero capture; verify it visually.

## Verification status

Measured by the coordinator on 2026-12-17: the builds and image optimiser were run, and the built `dist/index.html` head, `_headers` (with CSP script hash), JSON-LD, font preloads, and absence of a three modulepreload were inspected. Reproduce with `npm run build`, `npm run build:prod`, `npm run report`, `npm run lighthouse`.

## What the Lighthouse numbers do not tell you

- They come from a software-rendered (SwiftShader) headless Chrome, single run per cell unless `--runs` is raised, with simulated throttling.
- In software-renderer mode the 3D scene is deferred until the first trusted user input (or 15 s). The Lighthouse run does not exercise the full 3D scene, so index scores do not describe the full 3D experience.
- Real-GPU Core Web Vitals (LCP/INP/CLS on actual phones and laptops) are unmeasured. Field data needs a real deployment and the Chrome UX Report or RUM.
- The demo build is `noindex`, so its SEO score is capped by design (`is-crawlable`); the production build is the meaningful SEO measurement.
- Exact numbers and method live in `docs/lighthouse/SUMMARY.md` (regenerated by `npm run lighthouse`, caveats block is automatic).

## Build report

Sizes below are from the build log of 2026-12-17 (coordinator's `vite build`, demo mode); re-run `node scripts/build-report.mjs dist` for gzip/brotli per chunk, which replaces this block.

<!-- BUILD-REPORT:START -->
_Measured 2026-12-17 from `dist` by `scripts/build-report.mjs` (gzip level 9, brotli quality 11)._

| File | Raw kB | Gzip kB | Brotli kB |
|---|---:|---:|---:|
| assets/three-DcpsDYsW.js | 575.7 | 142.8 | 116.8 |
| assets/gsap-BXaUqMKW.js | 110.6 | 42.8 | 38.6 |
| assets/scene-DJf-6awI.js | 52.8 | 20.9 | 18.6 |
| assets/main-Da-lxXLU.css | 45.0 | 9.8 | 8.8 |
| assets/main-CBJQT3Xa.js | 21.7 | 8.1 | 7.2 |
| index.html | 38.3 | 8.6 | 7.1 |
| assets/lenis-CMXTC-P9.js | 21.6 | 6.0 | 5.4 |
| legal.html | 7.8 | 2.8 | 2.1 |
| 404.html | 4.4 | 1.4 | 1.1 |

- JS total: 782.5 kB raw, 220.5 kB gzip, 186.7 kB brotli
- JS excluding the three.js chunk (what loads before 3D): 206.8 kB raw, 69.9 kB brotli
- CSS total: 45.0 kB raw, 8.8 kB brotli
- Fonts (woff2, 6 files in dist; browser downloads only the latin faces it needs): 282.7 kB
- Images (public/images, 70 files): 1331.3 kB
<!-- BUILD-REPORT:END -->
