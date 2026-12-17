# Halden & Rye design system

Fictional demo restaurant. Direction: luxury, restrained, editorial, cinematic. One hue (ember copper) on warm ink.
Source of truth: `src/styles/tokens.css`. Entry: `src/styles/index.css` (imports tokens, base, layout, sections, components in order).

## Tokens

| Group | Token | Value | Use |
|---|---|---|---|
| Surface | `--ink` | #0c0a08 | ground (never pure black) |
| | `--ink-2` | #12100d | alternate section ground |
| | `--ink-3` | #1a1713 | cards, controls |
| Text | `--bone` | #efe6d6 | primary text |
| | `--bone-muted` | #afa89c | secondary text (bone at 72% on ink) |
| | `--bone-faint` | #948e84 | mono captions (bone at 60%) |
| Accent | `--accent` | #c9803f | eyebrows, prices, focus ring, active states, the one italic word |
| | `--accent-hover` | #d99556 | button hover |
| | `--on-accent` | #0c0a08 | text on accent fills |
| Lines | `--line` | bone 12% | decorative hairlines |
| | `--line-strong` | bone 42% | control borders, dotted leaders (>= 3:1) |
| Status | `--error` / `--success` | #ff9d8a / #8fc9a0 | form feedback |
| Radius | `--r-card` 24px, `--r-card-sm` 20px, `--r-pill` 999px | | |
| Motion | `--ease` cubic-bezier(0.16,1,0.3,1); `--t-fast` 200ms; `--t-med` 600ms; `--t-slow` 800ms | | |
| Layers | canvas 0, content 1, header 50, progress 60, lightbox 80, curtain 90, loader 100 | | |

Runtime variables written by JS: `--scroll`, `--hero-p`, `--dish-p`, `--interior-p` (0..1). Loader may set `--p` (0..1) on `.loader`.

## Type scale

Fonts: Fraunces Variable (display; italic for the single emphasised word) and Inter Variable (body), imported by JS. Stacks have system fallbacks (Iowan Old Style / Palatino; system-ui). Mono is a system stack.

| Role | Size | Notes |
|---|---|---|
| Hero | clamp(3.25rem, 1.2rem + 8vw, 7.5rem) | leading 0.95, tracking -0.03em, weight 320 |
| H2 | clamp(2.25rem, 1.2rem + 4.4vw, 4.75rem) | leading 1, weight 340 |
| H3 | clamp(1.5rem, 1.1rem + 1.6vw, 2.25rem) | |
| Lead | clamp(1.1875rem, 1.05rem + 0.7vw, 1.625rem) | Fraunces 320 |
| Body | clamp(1rem, 0.96rem + 0.2vw, 1.125rem) | leading 1.65 |
| Label (eyebrow, nav, chips) | 0.75rem uppercase, +0.16em | |
| Mono | 0.75rem, +0.06em | |
Prices use `font-variant-numeric: tabular-nums lining-nums`.

Font requirement for Frontend: import the Fraunces italic file (`@fontsource-variable/fraunces/wght-italic.css`) in addition to the roman, otherwise the italic emphasis is synthesised.

## Spacing and layout

4px base: `--s-1` 4 ... `--s-9` 96. Gutter `clamp(1.25rem, 4vw, 3.5rem)`. Section padding `clamp(5rem, 10vw, 10rem)`. Content max width 78rem (`.wrap`). Breakpoints used: 600 (gallery 3 cols), 700 (reserve form 2 cols), 900 (nav drawer to inline nav, two-column grids, signature side panel). Pin sections: `.signature` 320svh, `.interior` 280svh.

## Contrast (WCAG 2.x, computed from the hex values)

| Pair | Ratio | Requirement | Result |
|---|---|---|---|
| bone on ink | 15.96:1 | 4.5 | pass |
| bone on ink-2 | 15.34:1 | 4.5 | pass |
| bone on ink-3 | 14.42:1 | 4.5 | pass |
| bone-muted on ink / ink-2 / ink-3 | 8.38 / 8.05 / 7.57:1 | 4.5 | pass |
| bone-faint on ink / ink-3 | 6.08 / 5.50:1 | 4.5 | pass |
| accent on ink / ink-2 / ink-3 | 6.25 / 6.01 / 5.65:1 | 4.5 | pass (exact #c9803f kept, no tint needed) |
| on-accent (ink) on accent | 6.25:1 | 4.5 | pass |
| error #ff9d8a on ink / ink-3 | 9.83 / 8.88:1 | 4.5 | pass |
| success #8fc9a0 on ink | 10.38:1 | 4.5 | pass |
| control border (bone 42%) on ink-3 / ink | 3.53 / 3.90:1 | 3.0 UI | pass |
| decorative hairline (bone 12%) on ink | 1.28:1 | n/a, decorative only | not relied on |

Round 2 additions: a header scrim (ink 82% to 0 falloff, hidden once `.is-scrolled`) and ink text-shadows keep nav, brand and hero copy legible over particles. Text over the live 3D canvas (hero, story, interior, signature) cannot be fixed numerically because the canvas changes. Mitigation: solid ink at low alpha (hero bottom-left falloff 74%, story 58%, interior bottom falloff 70%, signature copy panel 80%). The Tester must verify these frames with axe or a sampled-pixel check.

## Motion rules

- 200ms for hover and colour, 600-800ms for entrances, always `--ease`.
- One looping animation only (scroll cue). Everything else responds to input or scroll.
- Reveals are hidden only under `.js`; `.is-in` is the final state.
- `prefers-reduced-motion: reduce` and `html.reduced-motion` zero out transitions and animations, show reveals in their final state and turn the curtain into an opacity fade.
- Hover effects exist only inside `@media (hover: hover) and (pointer: fine)`.

## Component inventory

Loader (`.loader`, `.loader__flame` stroke draw via `--p`), curtain, skip link, header (transparent, `.is-scrolled` ink 80%, `.is-hidden`), desktop nav, mobile drawer (`#site-nav.is-open` / `body.nav-open`, animated hamburger), scroll progress, hero (`.line` mask reveal, scroll cue, demo flag), story and facts, signature pin (tabs, dish panels, dish nav, ingredient labels), menu (chips radiogroup, switch toggles, dotted-leader items, empty state), interior pin (beats), chef (CSS-only lit silhouette), gallery grid and lightbox, forms (field states, results, demo banner), voices cards (`.voice__flag` Sample chip), visit (dotted hours table, social pills), footer, `.legal` prose, `.page-404`.

Utility classes: `.wrap`, `.wrap--narrow`, `.h2`, `.h3`, `.h4`, `.eyebrow`, `.lead`, `.mono`, `.note`, `.price`, `.tag`, `.link`, `.btn` (+ `--ghost`, `--small`), `.icon-btn`, `.sr-only`, `.reveal`.

## Stage behaviour

- `html.has-webgl`: stage sections are transparent; story gets a 58% ink floor for legibility.
- `html:not(.has-webgl)` (no WebGL or before ready): story, signature and interior are opaque ink; signature and interior pins show `ribeye-1200.webp` / `dining-1200.webp` with a 50% ink overlay.
- `html.no-webgl`: `#scene` hidden, `#scene-fallback` shows `hero-1200.webp` (`hero-m-800.webp` for portrait or narrow) with a 45% ink overlay.
- No-JS: pins collapse to natural flow, beats stack, nav is a visible row, loader is hidden.
- `.signature__pin` uses `touch-action: pan-y`; the canvas stays `pointer-events: none`.

## Rules

1. One accent. No purple, no per-card glows, no decorative gradients (only the three documented ink-alpha lighting falloffs and the chef portrait key light).
2. Pills for buttons, chips, tabs, tags. 20-24px radius for cards. Labels uppercase at +0.16em.
3. Exactly one italic emphasised word per heading, set in `<em>`.
4. Tap targets are 44px minimum; form controls 48px; font-size 16px in inputs.
5. Focus ring: 2px accent, offset 3px, everywhere.
6. Never remove `[hidden]` handling; filters rely on `.item[hidden]`.
7. Demo content is always labelled (`.demo-flag`, `.demo-banner`, `.voice__flag`, chef caption).

## Re-skin for a new client in 5 steps

1. `tokens.css`: change `--ink*`, `--bone*`, `--accent*`; recompute the contrast table (accent on ink must stay >= 4.5:1).
2. Swap fonts in `src/main.js` imports and the `--font-display` / `--font-body` names; keep a metric-close fallback.
3. Adjust `--fs-hero`, `--fs-h2` and weights for the new display face; check hero fits at 360px.
4. Replace poster paths in `layout.css` (`#scene-fallback`) and `sections.css` (signature and interior posters) and the chef art or swap `.chef__art` for a real photo.
5. Update copy, flip demo labels off only when forms are connected to real services, then run the contrast and keyboard checks again.
