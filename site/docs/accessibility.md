# Accessibility status (Halden & Rye demo)

Automated checks live in `tests/suites/a11y.mjs` (axe-core 4.x with WCAG 2.2 A/AA tags at 1440/820/390/320 px, plus lightbox open, mobile nav open and forms in error state; own checks for landmarks, headings, skip link, labels, live regions, tab wiring, dialog semantics, pixel-sampled contrast over the canvas, reduced motion, no-JS). Animations are awaited and settled before each axe run so mid-reveal opacity does not cause false contrast failures.

**Real axe outcome (complete run, dist/, Chromium + SwiftShader): 0 WCAG 2.2 A/AA violations in all 9 runs** (desktop 1440, tablet 820, mobile 390, narrow 320, mobile nav open, lightbox open, both forms in error state, legal.html, 404.html). axe reported "incomplete" (needs manual review) for color-contrast on text over the 3D canvas (3 to 49 nodes per run) and label-content-name-mismatch (2 to 3 nodes), which axe cannot resolve on a canvas background; the pixel-sampled contrast check in the a11y suite (text vs rendered canvas at stage checkpoints, desktop and mobile) passed.

Other automated results (33 of 34 a11y checks pass): one h1 per page, heading order, landmarks, skip link, form labels, live regions, tab/tabpanel wiring, dialog semantics, scrollspy aria-current, reduced motion (no running long animations, Lenis off, reveals visible). The one failure: with JavaScript disabled one `p.mono` element stays invisible (Frontend/Designer, low severity).

Interactions suite: 1 focus failure remains (`#r-date` shows no focus indicator in the full Tab run, low severity). Touch targets: 1 to 3 links ("Visit", "Chef" in the header nav) measure 40x44 px, below the 44 px guidance but above the WCAG 2.2 24 px minimum.

## Emulated (automated, in layouts suite)
200% zoom (640x450) and 400% reflow (320x256): no horizontal scroll and nav reachable (passed). The "clipped text" check flagged H2.h2 (likely the masked line reveal) and a `.sr-only` paragraph (intentional, harness false positive now excluded); screenshots in `docs/screenshots/zoom/`.

## Manual checklist
| Check | Status |
|---|---|
| NVDA + Firefox/Chrome screen reader sweep | not performed |
| VoiceOver (macOS/iOS) sweep | not performed |
| TalkBack sweep | not performed |
| Text spacing override (WCAG 1.4.12) | not performed |
| Windows forced-colors mode | not performed |
| OS-level text scaling on real phone | not performed |
| Voice control / switch access | not performed |
