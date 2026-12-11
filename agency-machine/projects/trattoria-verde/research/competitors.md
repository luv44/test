# Competitor brief: Trattoria Verde (Lisbon pizza) - DRAFT
Fetched 2026-12-11 with `tools/research.py profile` (robots.txt respected). Sources are local fixture pages standing in for real sites (live internet blocked in test sandbox). Status: draft, unapproved.

Sources: [V] http://127.0.0.1:8766/index.html (Trattoria Verde, self) | [D] http://127.0.0.1:8766/old.html (Old Diner) | [R] http://127.0.0.1:8766/pizza-roma.html (Pizzeria Roma)

## Comparison table
| | Trattoria Verde [V] | Old Diner [D] | Pizzeria Roma [R] |
|---|---|---|---|
| Title | "Trattoria Verde - Wood-fired pizza" | "Old Diner" | "Pizzeria Roma Lisboa | Delivery" |
| Offer / promise | H1 "Wood-fired pizza"; meta "Family pizza in Lisbon" | H1 "Welcome"; no meta description, no stated offer | H1 "Pizza in 30 minutes or free"; meta "Pizza delivery in Lisbon in 30 minutes" |
| Prices seen | €11, €9.50 (items not labelled by the profiler) | none | €12, €8 (items not labelled by the profiler) |
| CTA | "Reserve a table" | none found | "Order now" |
| Video | No | No | Yes |
| Mobile (viewport meta) | Yes | No | Yes |
| Social | instagram.com/verde | none | tiktok.com/@roma |
| Copyright year | 2019 | 2012 | 2026 |
| Other | Restaurant structured data; public email + phone; 26 words | 7 words; no https | No structured data; no public contact found; 25 words |

All three pages are served over http (not https) in the fixture; likely an artefact of the local test server, not a real finding.

## Findings (evidenced)
1. Roma leads with a concrete, risk-reversing promise: "Pizza in 30 minutes or free" [R]. Verde's headline is a descriptor with no promise [V].
2. Roma is the only one with video and the only one with a current copyright year (2026) [R]; Verde's footer says 2019 [V], which looks stale next to it.
3. Verde has the strongest local-SEO/trust basics: Restaurant structured data, public phone and email, Instagram link [V]. Roma shows none of structured data/phone/email [R]; Old Diner none of these [D].
4. Old Diner is a weak page: no CTA, no prices, no viewport meta, 2012 copyright, 7 words [D]. Not a meaningful threat online on this evidence.
5. Different conversion paths: Verde = reservation (dine-in) [V]; Roma = online ordering/delivery [R]. Price points are similar (Verde €9.50-€11, Roma €8-€12) but the compared items are unknown.

## Positioning gaps Verde could exploit
1. Dine-in experience/craft: Roma competes on speed/delivery [R]; nobody claims the wood-fired, sit-down family experience beyond Verde's own thin headline [V]. Strengthen the "wood-fired, family" story with real detail [CLIENT TO CONFIRM].
2. Own a promise and proof: Verde has no guarantee or hook. A concrete promise (e.g. a reservation-related one) could match Roma's strength; content must come from the client [CLIENT TO CONFIRM].
3. Video/social content: only Roma has video [R]; Verde has none [V]. Short oven/kitchen videos would close this gap, plus refreshing the 2019 footer and adding a second social channel (Roma on TikTok [R]).

## Not verified / limits
- Fixture sites stand in for real competitors; nothing here reflects the real Lisbon market. Real-world ratings, reviews, ad activity, traffic, delivery-platform presence were NOT checked.
- Prices: the profiler lists amounts without item names, sizes or dates; which item each belongs to is [UNVERIFIED]. Roma's "30 minutes or free" terms [UNVERIFIED].
- "Video yes/no" and "mobile yes/no" are automated detections (video element; viewport meta tag), not tested on devices. Mobile = viewport meta presence only.
- Single page per site (no menu, about, booking pages); Old Diner's cuisine/business type is unknown [UNVERIFIED]. Social handles not visited.
- https absence likely a local test artefact.
