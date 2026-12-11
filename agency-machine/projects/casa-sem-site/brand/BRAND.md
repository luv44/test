# Casa Sem Site (working name) - Brand Guideline v0.1 DRAFT

Status: draft, not approved. Author: am-branding. Client slug: `casa-sem-site`.

## 0. Known facts vs. placeholders
Allowed facts only: restaurant in Lisbon; Portuguese cuisine; no website yet; has a Facebook presence.
Everything else is `[CLIENT TO CONFIRM]`: business name and its story, dishes, prices, hours, owner/chef, photos, address, Facebook page URL, years open, awards, reviews. "Casa Sem Site" is only the project slug and must not be used publicly unless the client confirms it.

## 1. Brand foundation (hypotheses to validate)
- Purpose: help people in Lisbon find and book a table for Portuguese food without hunting through social posts. [CLIENT TO CONFIRM]
- Mission: a clear, honest home on the web for a Lisbon Portuguese restaurant. The website is the gap being closed.
- Values (proposed): Honest (say only what is true), Welcoming (plain, warm words), Rooted (Portuguese cooking, Lisbon place), Clear (hours, address and menu easy to find).
- Personality: warm, unpretentious, local, direct.
- Tagline: none invented. Candidate directions only, after client input: "[CLIENT TO CONFIRM: tagline]".

## 2. Voice
- Warm, plain, specific. Short sentences. First person plural ("we") only once the client confirms who "we" is.
- Language: Portuguese (pt-PT) primary, English secondary. [CLIENT TO CONFIRM] Use pt-PT spelling and vocabulary, not pt-BR.
- Tone by context: Facebook/social = friendly and conversational; website = clear and calm; booking/hours = purely functional.
- Do: name real things (a dish, a street) only once confirmed; give practical info first.
- Don't: invent history, awards, "family recipe", "authentic since...", "best in Lisbon", review quotes, prices or hours; no superlatives without proof; no tourist-cliche stacking; no all caps or emoji walls.
- Example (structure only, placeholders): "Cozinha portuguesa em Lisboa. [CLIENT TO CONFIRM: morada, horario]. Reserve: [CLIENT TO CONFIRM: contacto]."

## 3. Positioning options (pick one with client)
A. "The table you can finally find": Portuguese food in Lisbon, now with a proper home online (leans on the real fact: Facebook-only today, website coming). Low-risk, factual. Recommended starting point.
B. "Neighbourhood Portuguese kitchen": local, regular-friendly. Needs client confirmation of neighbourhood and clientele.
C. "Portuguese cooking, simply told": menu-led and ingredient-led. Needs confirmed dishes and sourcing.
Differentiation claims vs. competitors: [UNVERIFIED], requires market research (am-market-spy) before use.

## 4. Palette (proposed; Lisbon/Portuguese-feeling, warm, accessible)
Contrast ratios computed with the WCAG 2.x relative luminance formula.

| Role | Name | Hex | Notes |
|---|---|---|---|
| Background | Cal (whitewash) | #FAF6EF | page background |
| Surface | Linho (linen) | #EFE6D6 | cards, bands |
| Text | Carvao (charcoal) | #2B2420 | body text |
| Primary | Telha (roof tile) | #7A2E1F | headings, buttons |
| Secondary | Azulejo (tile blue) | #1F4E5F | links, secondary buttons |
| Accent | Mel (honey) | #E3A93B | highlights, decorative only |
| Muted text | Pedra (stone) | #5C524B | captions |

Contrast checks:
- Carvao on Cal: 14.17:1 (AAA)
- Carvao on Linho: 12.33:1 (AAA)
- Telha on Cal: 8.71:1 (AAA); Telha on Linho: 7.58:1 (AAA)
- Azulejo on Cal: 8.43:1 (AAA)
- Cal text on Telha button: 8.71:1 (AAA); Cal on Azulejo: 8.43:1 (AAA)
- Pedra on Cal: 7.05:1 (AAA)
- Carvao on Mel: 7.27:1 (AAA). Mel as text or on Cal is NOT allowed (low contrast); use it only as a fill/rule with Carvao text on it.
- Cal on Carvao (dark band): 14.17:1 (AAA)

Final palette can change if the client has an existing logo/Facebook colours. [CLIENT TO CONFIRM]

## 5. Typography (system fonts only; no downloads, no licences)
- Headings: `Georgia, "Times New Roman", serif` (warm, editorial)
- Body/UI: `system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`
- Scale: body 18px/1.6; H1 40px; H2 28px; H3 22px; small 14px minimum. Headings weight 700, body 400. Line length 60-72 characters.
- Supports Portuguese diacritics (a, c, o, a, e with accents) in all stacks.

```css
:root{--bg:#FAF6EF;--surface:#EFE6D6;--text:#2B2420;--muted:#5C524B;
--primary:#7A2E1F;--secondary:#1F4E5F;--accent:#E3A93B;
--font-head:Georgia,"Times New Roman",serif;
--font-body:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;}
```

## 6. Logo and imagery
- No logo exists in our records. [CLIENT TO CONFIRM] whether one exists on Facebook. If not, a simple wordmark in Georgia bold, Telha on Cal, is the interim option (name pending).
- Photos: only client-supplied or properly licensed images. Do not use stock images implying the client's own food or room. [CLIENT TO CONFIRM]

## 7. Brand rules checklist for reviewers
1. No fact outside section 0 without a source or a placeholder tag.
2. Only palette colours; text pairs only from the verified contrast list.
3. System fonts only.
4. pt-PT first; warm, plain, no superlatives.
5. Facebook link and any contact details are client-supplied only.

## 8. Open questions for the client
Business name and story; language priority; neighbourhood and address; hours; menu and prices; photos and logo; Facebook page URL; reservation method; which positioning option (A/B/C); any existing colours.
