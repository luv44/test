# Lisbon (PT) restaurant leads - shortlist (TEST, replay of saved Overpass sample)

Author: am-market-spy. All data is from the saved OSM sample and local fixture pages; real-world status (open, advertising) is `[UNVERIFIED]`. Brain entries are drafts.

| Rank | Lead | Score | Reasons (from audit) | Pitch angle |
|---|---|---|---|---|
| 1 | Old Diner (node/2) | 77 | not mobile-optimised (+20); no HTTPS (+8); no video on site (+20); stale site, (c) 2012 (+12); no booking/order CTA (+8); no structured data (+4); public contact (+5) | Website: mobile-friendly rebuild with HTTPS and an order/booking button. Video ad: a short reel for the new site. |
| 2 | Casa Sem Site (node/3) | 60 | no website listed (+45); active on social, Facebook (+10); public contact (+5) | Website: a simple first site (menu, hours, map). Video ad: reels for the existing Facebook page could come later. |
| 3 | Trattoria Verde (node/1) | 55 | no HTTPS (+8); no video on site (+20); stale site, (c) 2019 (+12); active on social, Instagram (+10); public contact (+5) | Video ad: Instagram reel and a hero video for the existing site (lead with this). Website: HTTPS refresh. |
| - | Hidden Bistro (node/4) | 0 | robots.txt disallows automated fetch; not audited | Excluded. No pitch without a compliant audit. |

Brain draft entries: 1, 2, 3 (score >= 40).

## Compliance
- Sources: OpenStreetMap contributors, ODbL (saved Overpass JSON, `tests/fixtures/overpass_sample.json`, replay mode; no live Overpass call) plus each lead's own public site. No Google, Yelp or TripAdvisor.
- robots.txt respected: Hidden Bistro's page is disallowed and was not audited. Other sites were fetched at low volume after robots.txt checks.
- Test setup: the sample's :8765 URLs were swapped for the running local :8766 fixture server in a copy (`lisbon-leads-8766.json`).
- Nobody was contacted. All leads are marked "contacted: NO - needs approval". No outreach drafted or sent. Nothing goes out without per-lead human approval.
