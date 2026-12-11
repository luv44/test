# Casa Sem Site - Landing page DESIGN-SPEC v0.1 DRAFT

Status: draft, not approved. Author: am-page-designer. Inputs: brand/BRAND.md (positioning A, palette, system fonts), copy/landing-copy.md, research/competitors.md (stand-in pages only).
Tools run: `search.py --design-system "restaurant portuguese warm editorial landing" -p "Casa Sem Site"` and impeccable craft-floor principles.

## 1. Decisions from tools (and what was overridden)
- ui-ux-pro-max pattern: "Hero + Features + CTA" with CTA in hero (sticky) and bottom. ADOPTED (hero CTA + sticky mobile bar + #book section). Its checklist ADOPTED: contrast >= 4.5:1, visible focus, reduced motion, SVG not emoji, cursor pointer, responsive 375/768/1024/1440.
- ui-ux-pro-max colours (red #DC2626, gold, Outfit/Work Sans via Google Fonts) REJECTED: brand palette from BRAND.md wins (brief), and remote fonts are forbidden (offline, no licences). System fonts only.
- Impeccable principles applied: one POV (whitewashed Lisbon wall + azulejo + roof-tile); body >= 4.5:1, large >= 3:1; measure 60-72ch; tight groups / generous separation, more space above headings than below; no kicker/eyebrow labels; no section numbers; no nested cards; no same-size icon+heading card grid as structure; no one-sided accent bar; no gradient text; no glass/blur; shadows only with offset and soft blur (here: none, flat with borders); no emoji icons; one authored motion moment; states for hover/focus/active; real copy at every breakpoint.

## 2. Design idea (the point of view)
"A whitewashed wall with one blue tile pattern." Mostly calm cal/linho surfaces, big Georgia headline in roof-tile red, an authored inline-SVG azulejo-style tile motif (pure geometry, 4-point star on a grid, azulejo blue on linho) as the only ornament, used in the hero panel and as a footer strip. The motif is decoration, not a depiction of the client's food or room. Unknown content is shown honestly as dashed "[To be confirmed]" slots, which double as the layout of the final page.

## 3. Tokens
Colour (from BRAND.md; all computed with WCAG 2.x relative luminance):
| Token | Hex | Use |
|---|---|---|
| --bg Cal | #FAF6EF | page |
| --surface Linho | #EFE6D6 | bands, tiles panel |
| --text Carvao | #2B2420 | body, dark band bg |
| --muted Pedra | #5C524B | captions |
| --primary Telha | #7A2E1F | H1/H2, primary button fill |
| --secondary Azulejo | #1F4E5F | links, secondary button, motif |
| --accent Mel | #E3A93B | fills/rules ONLY, never text on light |

Verified pairs (computed):
- Carvao on Cal 14.17; Carvao on Linho 12.33; Cal on Carvao 14.17
- Telha on Cal 8.71; Telha on Linho 7.58; Cal on Telha (button) 8.71
- Azulejo on Cal 8.43; Azulejo on Linho 7.33; Cal on Azulejo 8.43
- Pedra on Cal 7.05; Pedra on Linho 6.14
- Carvao on Mel 7.27 (Mel as fill with Carvao text). Pedra on Mel 3.62 and Telha on Mel 4.47: NOT used for text.
- Placeholder text uses Pedra (7.05 / 6.14), never lighter. Dashed borders: Pedra, 2px (non-text, >= 3:1 satisfied: 7.05).
- Focus ring: 3px solid Azulejo + 2px Cal offset (8.43 vs Cal). On dark band use Mel ring (7.27 vs Carvao).

Type (system only): headings `Georgia,"Times New Roman",serif` 700; body `system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif` 400.
Scale: body 18px/1.6 (min 16 on phones not needed; 18 kept); H1 clamp(2.25rem, 8vw, 3.5rem)/1.1 (40px at 390 wide ~ 36px, up to 56px desktop; <= 6rem cap OK); H2 28px (32px >= 768); H3 22px; small 15px minimum (brand said 14; 15 chosen for legibility); headings `text-wrap:balance`; tracking 0 on body, -0.01em on H1 (floor -0.04em).
Spacing scale 4/8/12/16/24/32/48/72/96. Section padding 56px mobile, 96px desktop. Gap above H2 larger than below (H2 margin 0 0 16px, section padding top 56/96).
Radius 4px buttons and slots (flat, "tile" feel). No shadows.
Layout: container max 1080px, side padding 20px mobile / 32px desktop. Text columns max 36rem (~65ch).

## 4. Page structure (mobile first, single column, desktop adds two-column hero and 3-col slots)
1. Skip link ("Saltar para o conteúdo"), then header: name placeholder (left), nav (Menu, Horário, Reservar) collapses to inline wrapped links on mobile (no JS, no hamburger), primary button "Reservar mesa" -> #book. Draft banner above header: "Rascunho para revisão. Conteúdo por confirmar." (Carvao band, Cal text).
2. Hero: H1 "Cozinha portuguesa em Lisboa."; sub; buttons Reservar mesa (primary Telha) + Ver o menu (secondary outline Azulejo); placeholder slot [neighbourhood/address]; right/below: tile-motif panel (inline SVG, aria-hidden). EN gloss line under hero buttons: "Portuguese cooking in Lisbon. Book a table." marked lang="en" and "(EN: native review needed)" in the draft banner area only.
3. About "A mesa que finalmente se encontra" on Linho band: paragraph + placeholder slot (story).
4. Menu (#menu): intro + 3 dish rows as a definition-style list (name / description / price slots), not a card grid; note slot.
5. Horário e como chegar (#visit): description list of dashed slots (morada, horário, dia de descanso, transportes, mapa).
6. Reservar (#book): Carvao band, Cal text; H2; text; large dashed slot for booking method; button "Reservar mesa" is NOT repeated here (this is the target). EN CTA line.
7. Fotografias: 3 dashed 4:3 slots on Cal.
8. Facebook: text + disabled-looking link slot "[To be confirmed: Facebook URL]" (not a real link; no external requests).
9. Footer: Linho, tile strip, slots. Mobile sticky bottom bar with "Reservar mesa" -> #book (CSS position:sticky/fixed, 56px tall, hides on >= 900px).

## 5. Components
- Button: min-height 48px, padding 12px 24px, 18px/600; primary Cal on Telha 8.71; hover Telha darkened toward Carvao (#5E2217; Cal on it >= 11:1); active translateY(1px); focus ring per above; secondary = 2px Azulejo border + Azulejo text on Cal 8.43, hover fill Azulejo with Cal text 8.43.
- Nav links: Azulejo, underline offset 4px, min tap area 44px tall (padding 12px 8px).
- Placeholder slot: 2px dashed Pedra, bg transparent (or Cal on Linho bands), Pedra text 16px italic not used (plain), content in brackets "[To be confirmed]" with a visible label of what is missing e.g. "[To be confirmed: opening hours]". Radius 4px, padding 12px 16px.
- Tile motif: SVG pattern, Azulejo strokes at 1.5px on Linho, Mel small centre fill as decoration.

## 6. Interaction and motion
One authored moment: hero content fades/rises 12px over 600ms ease-out (cubic-bezier(.16,1,.3,1)) on load, CSS only. `prefers-reduced-motion: reduce` disables it (static final state). Smooth scrolling for anchor links only when motion allowed. No JS needed.

## 7. Accessibility and technical targets
WCAG 2.2 AA minimum, tokens above exceed AAA for text. Landmarks (header/nav/main/footer), one H1, ordered headings, `lang="pt-PT"` on html, `lang="en"` on English snippets, skip link, tap targets >= 44px, visible focus, decorative SVG aria-hidden, no images that need alt (no photos exist), no horizontal overflow at 390 and 1280, no external requests, no console errors, no form, no JS framework, no tracking. Single self-contained index.html (inline CSS).

## 8. Copy slots to fill (all from copy/landing-copy.md)
Header name; hero H1/sub/CTAs/EN; about body + story slot; menu intro + 3 dish slots + note; visit 5 slots; book body + EN + method slot; photo x3; Facebook link slot; footer slots; draft banner; meta title/description.

## 9. Open questions for the human
Real name and logo; Facebook colours (could change palette); whether first-person "nos" is OK; booking method (phone vs email vs link) determines what #book becomes; photo availability.
