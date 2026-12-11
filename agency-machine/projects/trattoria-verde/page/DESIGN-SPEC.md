# Trattoria Verde - Landing page DESIGN-SPEC (DRAFT, needs human approval)

Author: am-page-designer | Inputs: copy/landing-copy.md, copy/offer.md | Mode (impeccable): Persuade | Mobile first, WCAG AA.

## 0. Tool results and deliberate deviations
`search.py --design-system` returned: pattern "Hero + Testimonials + CTA", style "Vibrant & Block-based", blue/purple/pink palette, Playfair Display SC / Karla (restaurant mood).
- REJECTED the Testimonials section: no verified reviews exist; inventing them is forbidden. Replaced by Menu teaser + FAQ before final CTA.
- REJECTED the blue/purple palette: wrong for a wood-fired family trattoria; a warm "oven + basil" world is used (impeccable: commit to a point of view, light/dark by use scene = evening dining, warm light).
- KEPT: sticky/persistent CTA idea, visible focus, reduced-motion, 4.5:1 text, SVG not emoji icons, 150-300 ms transitions, checks at 375/768/1024/1440.
- Fonts: Playfair/Karla need remote loading; outbound is blocked, so system stacks only (see Type). Self-hosting Playfair Display + Karla is a recommended later upgrade (client OK needed).
- Impeccable refusals honoured: no eyebrow/kicker labels, no section numbers, no gradient text, no side-bar-bordered cards, no nested cards, no identical icon+heading+text card grid, no emoji icons, no hard offset shadows.

## 1. Concept
"Fired and green": deep basil-green hero with cream type, an ember-red action colour, warm cream paper elsewhere. One authored moment: a large inline-SVG wood-oven arch with a flame in the hero (clearly a drawn illustration, not a photo; real photos are [CLIENT TO CONFIRM]).

## 2. Sections (top to bottom; all mobile single column first)
1. Header (not sticky on desktop; on mobile a fixed bottom bar with the CTA, see 8). Wordmark "Trattoria Verde" left, nav links (Menu, FAQ) hidden <640px, button "Book a table" -> #book.
2. Hero (green bg). H1, subhead, primary CTA "Book a table" (#book), secondary text link "See the menu" (#menu), Instagram link. Oven SVG below text on mobile, right column >=900px. Photo slot marked as placeholder.
3. Three benefits (cream). NOT a 3-up card grid: a ruled list, each row = small authored SVG mark + h3 + sentence; on desktop rows sit in a 3-column layout separated by hairlines only.
4. Menu teaser (sand bg, id=menu). Two rows: name ... dotted leader ... price. Link "See the full menu" shown as a visibly marked placeholder (href #menu-full not live) with note.
5. FAQ (cream, id=faq). Four native details/summary items (no JS). Unknowns shown as visible "[To be confirmed]" chips.
6. Final CTA (green, id=book). Headline, button "Book a table" -> #book (placeholder: booking URL [CLIENT TO CONFIRM]), supporting line with Instagram link.
7. Footer: name, "Lisbon", Instagram, placeholder line for address/hours/contact, "Draft page: placeholders pending client".

## 3. Tokens
Colour (hex, role) and measured WCAG 2.x contrast ratios (computed with the relative-luminance formula):
| Token | Hex | Role |
|---|---|---|
| --paper | #FFFBF2 | cards/inputs surface |
| --cream | #F8F2E4 | page background |
| --sand | #EBE1CB | menu band |
| --ink | #211C15 | body text |
| --muted | #5A5143 | secondary text |
| --green | #1E4D2E | brand, hero bg |
| --green-deep | #12301C | footer / CTA band |
| --ember | #A8321A | action colour (button bg) |
| --ember-deep | #8C2814 | button hover |
| --gold | #F2C879 | accents on green (flame, focus ring on green, links on green) |
| --rule | #8A7F6B | hairlines (non-text, 3:1) |

Contrast ratios:
- ink on cream 15.15 | ink on paper 16.38 | ink on sand 13.02
- muted on cream 6.99 | muted on paper 7.55 | muted on sand 6.00
- green text on cream 8.72 | green on sand 7.50
- cream text on green 8.72 | cream on green-deep 12.84
- gold on green-deep 9.09 | gold on green 6.17
- button: paper text on ember 6.48 | on ember-deep (hover) 8.37
- ember text on cream 6.00 (ok for links/normal text)
- rule line on cream 3.53 (meets 3:1 non-text)
All text pairs >= 4.5:1.

Type (system stacks, no downloads):
- Display: `Charter, "Bitstream Charter", "Sitka Text", Cambria, Georgia, "Times New Roman", serif` weight 700, tracking -0.01em, text-wrap: balance.
- Body/UI: `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`.
- Scale (fluid): h1 clamp(2.25rem, 7.5vw, 4.5rem) / line-height 1.05; h2 clamp(1.75rem, 4.5vw, 2.75rem) / 1.15; h3 1.25rem / 1.3; body 1.0625rem (17px) / 1.6; small 0.9375rem. Body measure max 62ch.
- Prices use tabular-nums.

Spacing (8px base): 4, 8, 12, 16, 24, 32, 48, 64, 96. Section padding: 64px mobile / 96px desktop; more space above headings than below. Radius: 4px buttons/chips, 0 elsewhere (flat, printed-menu feel). Shadows: none except button focus ring. Container max 1120px, side padding 20px mobile / 32px desktop.

## 4. Components
- Button primary: ember bg, paper text, 600 weight, min-height 48px, padding 0 28px, radius 4px, hover ember-deep, focus-visible 3px outline (gold on green surfaces, green-deep on cream), offset 3px. Transition 200ms ease-out.
- Text link: underline, offset 0.2em, colour ember on cream / gold on green.
- Placeholder chip: dashed 1px border, small caps-free text "[To be confirmed]" in muted on cream (6.99).
- FAQ item: summary min-height 48px, bold, chevron SVG that rotates (disabled under reduced motion).
- Menu row: flex, name left, dotted leader (border-bottom dotted --rule), price right.

## 5. Mobile-first layout
- 390px: single column; hero text, CTA full width (min 48px), oven SVG below; benefits stacked with hairlines; menu rows full width; FAQ full width; fixed bottom booking bar (see 8). No horizontal scroll at 320-390px.
- >=640px: nav links appear; benefits stay stacked but centred max 640px.
- >=900px: hero 2 columns (text 7/12, SVG 5/12); benefits 3 columns separated by vertical hairlines; menu and FAQ in a 2-column split (heading left, content right).
- >=1280px: container 1120px centred; no extra columns.

## 6. Copy slots (EN, verbatim from landing-copy.md)
- Meta title: Trattoria Verde | Wood-Fired Pizza in Lisbon
- Meta description: Family-run wood-fired pizzeria in Lisbon. Margherita EUR 9.50, Diavola EUR 11. Book your table online.
- Hero H1: Wood-fired pizza, family-run, in Lisbon.
- Hero sub: Margherita from EUR 9.50. Book your table online before you come.
- CTA: Book a table | secondary: See the menu | social: Follow @verde on Instagram
- Benefits: (1) Wood-fired pizza: "Our pizzas are wood-fired. Simple as that." (2) A family-run place: "Trattoria Verde is run by a family in Lisbon." (3) Your table, booked online: "Reserve your table on our website before you come."
- Menu: Margherita EUR 9.50 | Diavola EUR 11.00 | link "See the full menu" (placeholder).
- FAQ: four Q&As from landing-copy.md; every [CLIENT TO CONFIRM] part rendered as a visible "[To be confirmed]" chip, never as invented text.
- Final: "Ready for wood-fired pizza in Lisbon?" | Book a table | "Or follow @verde on Instagram."
- PT-PT copy exists but is flagged for native review: NOT rendered in v1 (add a PT page after the client confirms the wording).
- Instagram URL is not given: link to https://www.instagram.com/verde/ is inferred from the handle [UNVERIFIED]; developer uses href="#instagram-placeholder"? Decision: use the inferred URL but list it as UNVERIFIED in the handoff.
- Visible placeholders: photos, address, hours, booking URL, full menu, allergens, phone/email.
- No reviews, awards, stats, guarantees, "best/authentic/fresh daily".

## 7. Accessibility
Semantic landmarks (header, main, section with aria-labelledby, footer); one h1; skip link; visible focus; details/summary for FAQ; decorative SVG aria-hidden, oven SVG has role="img" with title if kept informative; prefers-reduced-motion disables transitions/animation; touch targets >= 44px (48px used); text resizes to 200%; lang="en".

## 8. Motion
One authored moment: the oven flame in the SVG gently flickers (opacity/scale, 3s, ease-in-out, infinite) - disabled with prefers-reduced-motion. Hover/focus transitions 200ms ease-out. Fixed mobile CTA bar appears at all scroll positions below 640px (CSS only), hidden >=640px.

## 9. QA checklist for the developer
No horizontal overflow at 390px; all #anchors resolve; no console errors; no network requests to external hosts; computed-style contrast >= 4.5:1; no form posting anywhere; focus visible on every control; both 390x844 and 1280x800 viewed.
