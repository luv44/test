Changed after review round 2: `.legal a:not(.btn)` (fixes cream-on-copper 404 button; all .btn variants >= 4.5:1: primary 6.25, hover ~7.4, ghost 15.96); 404 h1 capped clamp(2.5rem,1.5rem+5vw,5.5rem) and whole page fits 1440x900/390x844; legal/404 header is flex brand + single action; no-JS/no-WebGL narrow hero uses a 50svh poster band with text below; signature poster follows html[data-dish] (800 variants <=700px). axe (wcag2a/aa/21aa/best-practice) after animations settled: 0 violations on / (1440, 390), /legal.html, /404.html (1440, 390). voice__flag accent on ink-3 is 5.65:1 static.
Changed after cleanup: removed all `.chef__art` silhouette CSS (unused; grep confirmed); chef image verified on built site at 1440 and 390, no dead space. Per-page CSS split not done (not trivial/safe).
Changed after review round 1: html.no-js now uses the same poster fallback as no-webgl (hero-1200 / hero-m-800, ink overlay, stronger text-side scrim), inert tabs/nav/hints hidden in no-js, `.no-webgl/.no-js .hint-3d` and `.hint` hidden; added `.chef__img` styling (16:10, 20px radius, border). `.chef__art` silhouette CSS left in place because index.html still uses it at time of check; delete the `.chef__art` rules in sections.css once Frontend's swap lands. Verified no-JS at 1440 and 390 on the built site (no overflow); WebGL-on 1440/390 rebuilt without regressions.

Changed after round 2: header ink scrim + text-shadows (hero, nav, brand); chef/gallery double-ink-2 gap fixed (gallery now ink, reserve ink-2, trimmed paddings); signature card narrowed (20-23rem, 90% ink) on desktop and compacted on mobile (single-row tabs, nav bottom-right, plate visible at 390); touch-action: pan-y added to .hero; date/field focus outline has no transition; verified frontend fulfilled --p, has-webgl, nav-open, italic font. OPEN: at 1440 the 3D plate is still ~270px under the card (the 3D rig shifts the subject right on wide screens) - 3D owner should shift the dishes subject left (e.g. camera.setViewOffset or lower the 'wide' right shift for [data-stage=dishes]). Checked on real built site (swiftshader) at 1440 and 390: hero, signature, interior, chef, reserve; no horizontal overflow.

# 01 UI Designer report

## Summary
Complete visual system for index.html, legal.html and 404.html: tokens, base, layout, sections, components, plus docs/design-system.md. Warm ink / bone / single ember copper accent, Fraunces + Inter with system fallbacks, pill controls, house easing, scroll-pinned signature (320svh) and interior (280svh) layouts, drawer nav, no-WebGL and no-JS fallbacks, reduced motion, forced colors, print. No markup files edited.

## Files
src/styles/index.css, tokens.css, base.css, layout.css, sections.css, components.css; docs/design-system.md

## Key decisions
- Accent #c9803f passes unchanged (6.25:1 on ink). Muted text is solid #afa89c (8.38:1), captions #948e84 (6.08:1).
- Selected state is one language: accent fill (chips, dish tabs). Switch toggles are native checkboxes restyled (accessible).
- Only gradients: 3 ink-alpha legibility falloffs (hero, interior, chef portrait key light). Story gets a 58% ink floor under has-webgl.
- Gallery: 3-col dense grid (2-col on mobile); wide items are panoramic crops.
- Drawer exists only under `.js`; no-JS shows a wrapping nav row. Loader hidden without JS.
- Loader flame: `stroke-dasharray:220; dashoffset: calc(220*(1 - var(--p)))`, `--p` 0..1 on .loader (or inline dashoffset on path).

## Contrast (computed)
bone/ink 15.96, bone/ink-3 14.42, muted/ink 8.38, faint/ink-3 5.50, accent/ink 6.25, accent/ink-3 5.65, on-accent/accent 6.25, error/ink 9.83, success/ink 10.38, control border (bone 42%)/ink-3 3.53. Full table in docs/design-system.md.

## Requests to other owners
- Frontend: import `@fontsource-variable/fraunces/wght-italic.css` as well as the roman file (italic emphasis).
- Frontend: set the loader progress as `--p` (0..1) on `.loader` each update (or set `stroke-dashoffset` inline). Optionally add `pathLength="1"` is NOT needed.
- Frontend: when nav opens set both `body.nav-open` and `#site-nav.is-open`; toggle `inert`/focus trap on main content while open.
- Frontend: legal.html/404.html bodies: use `<header class="site-header">` with `.brand`, `<main>` containing `.wrap.wrap--narrow > .legal` (h1, h2 with ids privacy/terms/accessibility) and for 404 `.wrap` with `<h1>404</h1>` (optionally `<em>`), a `<p>` and `.btn`; body classes `page-legal` / `page-404` are required (they are already present). Put a `.demo-banner` in legal pages for the sample-text notice. Footer reuses `.site-footer`.
- Frontend: set `html.has-webgl` only once the first frame is rendered (stage sections turn transparent on it).
- Tester: verify text legibility over live canvas frames (hero, story, interior beats, signature panel); not numerically checkable from CSS.
- SEO: preload nothing needed from CSS; poster URLs used: /images/hero-1200.webp, hero-m-800.webp, ribeye-1200.webp, dining-1200.webp.

## Verified
- All five CSS files parse with lightningcss without errors.
- Static test page (index.html body + concatenated CSS, no JS, fallback fonts, no images) rendered in headless Chrome at 360, 768, 1440: zero horizontal overflow; screenshots reviewed for hero, signature (360, 1440), menu, reserve, chef, gallery, mobile drawer.
## Not verified
- Real Fraunces/Inter metrics and CLS; real 3D canvas behind stage sections; 390/1024/1280/1920 widths (only reasoned); lightbox open state; form error states visually; forced-colors and print output; keyboard order; Lenis/GSAP interplay with sticky pins; no images existed so gallery/poster fallbacks were not seen with pictures.
