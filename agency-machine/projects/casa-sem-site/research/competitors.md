# Competitor research: casa-sem-site (Lisbon restaurant, no website, Facebook only)

Status: DRAFT. Method: `tools/research.py profile` (robots-respecting), fetched 2026-12-11.
IMPORTANT: live internet was blocked. The three pages below are LOCAL STAND-IN pages served at 127.0.0.1:8766, not real businesses' live sites. Findings describe the stand-ins only.

## Table

| Competitor | URL | Title / H1 | CTA | Prices seen | Social | Contact public | Video | Mobile meta | HTTPS | (c) year | Schema |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Trattoria Verde | http://127.0.0.1:8766/index.html | "Trattoria Verde - Wood-fired pizza" / "Wood-fired pizza" | Reserve a table | €11, €9.50 | Instagram | email, phone | no | yes | no | 2019 | Restaurant |
| Old Diner | http://127.0.0.1:8766/old.html | "Old Diner" / "Welcome" | none | none | none | none | no | no | no | 2012 | none |
| Pizzeria Roma Lisboa | http://127.0.0.1:8766/pizza-roma.html | "Pizzeria Roma Lisboa \| Delivery" / "Pizza in 30 minutes or free" | Order now | €12, €8 | TikTok | none | yes | yes | no | 2026 | none |

## Findings
1. Trattoria Verde shows prices, a reservation CTA, phone/email and Restaurant schema, so it is the most complete local-search basis (http://127.0.0.1:8766/index.html). Only 26 words of text.
2. Old Diner is a bare page: no description, CTA, prices, contact, or mobile meta; copyright 2012 (http://127.0.0.1:8766/old.html). Shows that even a weak site exists in this set.
3. Pizzeria Roma leads with a delivery promise and "Order now" CTA, has video, current copyright year (http://127.0.0.1:8766/pizza-roma.html). Its "30 minutes or free" claim is unverified.
4. None of the three uses HTTPS (all http on localhost; likely an artefact of the local server, not a real finding).
5. Each of the three has at most one social link (Instagram or TikTok); none links Facebook.

## Gaps / opportunities for a first-website launch
- A mobile-friendly page with clear CTA, visible prices, phone and map would match or beat 2 of 3 stand-ins (sources above).
- Add Restaurant structured data and a meta description (only Trattoria Verde has schema; Old Diner has no description).
- Link the existing Facebook page; no stand-in competitor does Facebook (cannot say what real Lisbon rivals do).
- Online reservation or ordering CTA: two of three have one.
- [CLIENT TO CONFIRM] cuisine, menu, prices, hours, address, whether to offer delivery/reservations.

## Not verified / limits
- Stand-in pages, not real competitors; no real Lisbon market conclusions can be drawn.
- No reviews, ratings, ads, traffic, SEO rankings, Google Maps data or Facebook activity were checked (no internet, no logins).
- Prices are the raw strings found on the page; item names and portion sizes are unknown.
- Pizzeria Roma's delivery speed/guarantee: [UNVERIFIED].
- Homepage only, one page each; word counts are tiny (7 to 26 words).
- Casa-sem-site's own cuisine and competitor relevance [UNVERIFIED].
