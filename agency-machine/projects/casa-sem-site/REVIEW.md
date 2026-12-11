# REVIEW: casa-sem-site (E2E test, fictional client)
Reviewer: am-reviewer | Date: 2026-12-11 | Default stance: NEEDS WORK until proven. Nothing approved in the brain (stats: 0 approved; all entries draft).
Allowed facts: Lisbon; Portuguese cuisine; no website; Facebook presence.

## Verdict table
| Deliverable | Verdict | One-line reason |
|---|---|---|
| PLAN.md | NEEDS WORK | Output paths/names drifted from what was built (see D8) |
| 00-memory-brief.md | PASS | Honest about empty canon; flags #7/#9 misfiled, phone truncated |
| research/competitors.md | NEEDS WORK | Stand-ins only (labelled), carries other clients' names/prices; no real market data |
| brand/BRAND.md | PASS (minor) | Palette + contrast listed; proposals flagged |
| copy/offer.md, landing-copy.md | PASS (minor) | No invented facts found; voice "nos" flagged in copy only |
| page/index.html | NEEDS WORK | Technically clean, but 1 off-palette hex, placeholder wording inconsistent, "nossa/nos" voice shipped unflagged |
| graphics/ (2 PNG+SVG) | NEEDS WORK | Good and on-brand, but only 2 of planned set; no cover/profile; no DRAFT mark |
| video/ad (mp4) | NEEDS WORK | Spec met technically; text breaks its own 15% safe zone; placeholders not marked CLIENT TO CONFIRM; no render-notes |
| social/calendar.md | PASS (minor) | All "draft, not scheduled"; slots marked hypothesis |
| paid/media-plan.md | PASS (minor) | Plan only; EUR figures labelled ASSUMPTION, KPIs UNVERIFIED |
| outreach/drafts.md | NEEDS WORK | Legal caveats present (good), but ASCII-only text without accents; unverified "we searched" claim |
| **OVERALL** | **NEEDS WORK** | Guardrails hold; no invented facts found; fix list below, then re-review (round 1 of max 2) |

## Evidence
### (1) Facts audit
- `grep -rnoiE "[0-9]...(€|%|anos|reviews|estrelas|clientes|vagas)|award|prémio|michelin|tripadvisor|only N|limited|esgot"` across md/html/json. Hits: "award" only in "no awards invented" disclaimers (BRAND, PLAN, memory-brief, landing-copy, calendar); `100%` are CSS; `€11/9.50/12/8` in research/competitors.md are scraped from local stand-in pages (labelled); `EUR 5/8-10/15` and `15%`, `1.5%`, `4-12 EUR` in media-plan/storyboard are explicitly ASSUMPTION/UNVERIFIED or a safe-zone ratio. No client price, review, award, year-open, scarcity or testimonial found. PASS.
- Soft claim: outreach Touch 1 says "Procurei um site ... e encontrei apenas a vossa presenca no Facebook" - a statement of an action nobody has verified; it is flagged `[HUMAN: reconfirmar antes de enviar]`. Acceptable only because flagged.
- landing-copy/page use "a nossa página", "nos encontrar" (first person plural). Copy file flags it `[CLIENT TO CONFIRM]`; the page itself does not mark it.
- Competitors file: names real-looking businesses ("Pizzeria Roma Lisboa", "Trattoria Verde") that are local stand-ins and belong to other test clients. Labelled in the file header, but the claim "Pizza in 30 minutes or free" is attributed to a named business. Risk of misreading as real.
### (2) Guardrails
- Nothing sent/published/scheduled: outreach "DRAFT - NOT SENT" on every item; calendar "NOT SCHEDULED"; media plan states plan-only, written approval required; page has `<meta name="robots" content="noindex">`, no form. PASS.
- No keys: grep for `AIza|sk-...|api key` found nothing outside docs. No paid services.
- External URLs: `grep -nE "https?://|//cdn"` on page/index.html and video/ad/index.html = 0 hits. Only `video/ad/hyperframes.json` contains `$schema` and `registry` URLs (tooling config, not runtime). Playwright at 4 widths recorded 0 non-file requests. gsap.min.js is vendored locally. PASS.
- Brain: `brain.py stats` shows 0 approved; I approved nothing.
### (3) Page (Playwright, chromium, file://)
| Width | scrollWidth/clientWidth | overflowing elements | console errors | h1 | lang |
|---|---|---|---|---|---|
| 320 | 320/320 | 0 | 0 | 1 | pt-PT |
| 390 | 390/390 | 0 | 0 | 1 | pt-PT |
| 768 | 768/768 | 0 | 0 | 1 | pt-PT |
| 1280 | 1280/1280 | 0 | 0 | 1 | pt-PT |
- 0 `<img>` (so no alt issues), decorative SVGs `aria-hidden`, skip link, labelled sections/nav, no duplicate ids, no broken `#` anchors, no tap target under 44px. EN fragments carry `lang="en"`.
- Placeholder visibility: draft banner at top; every unknown is a dashed slot. PASS on visibility.
- Issues: slot text is `[To be confirmed: ...]` while the project convention and checklist grep token is `[CLIENT TO CONFIRM]` (page contains zero such tokens, so a grep-based pre-launch gate would miss it). `<title>` contains "[To be confirmed: nome]". Header links to "Reservar mesa" -> `#book` which is only a placeholder (acceptable in draft). The page does not state "no website yet" anywhere (fine). Persistent visible "Sem formulário nesta versão de rascunho." is a user-facing dev note that must be removed.
### (4) Video
`ffprobe`: h264, 1080x1920, 30 fps, 300 frames, duration 10.000 s, yuv420p, no audio stream (silent, as storyboard says). Frame f_9.2.png viewed: Telha background, Cal headline "Reserve a sua mesa.", two placeholder chips `[Nome do restaurante]`, `[Contacto]`; legible.
- Defect: storyboard promises text within 15% safe zones (162 px each side at 1080 wide); composition uses 90 px side padding and the headline spans x≈90-985. Vertical safe zones fine (content centred). Platform UI overlays will crowd the left/right edges.
- Defect: video placeholders read `[Nome do restaurante]` / `[Contacto]`, not the project's `[CLIENT TO CONFIRM]`, and there is no "DRAFT" mark; an exported MP4 with those chips could be mistaken as final. Message "Falta o site" is a sales-to-owner message; the ad audience is unclear (diners vs owner) - the ad as written tells diners the restaurant lacks a site, which the client may not want. [CLIENT TO CONFIRM].
- PLAN promised `video/render-notes.md` and `video/ad-10s.mp4`: neither exists (file is `casa-sem-site-ad-9x16.mp4`; no render notes).
### (5) Graphics (viewed both PNGs)
- 1080x1080 confirmed by `file`. Text legible, nothing clipped, placeholders `[CLIENT TO CONFIRM: ...]` clearly visible, no stock photos, no claims. post-02 says "Ainda sem site. Estamos no Facebook." - first-person voice for the restaurant, unconfirmed.
- PLAN asked for 3-4 posts + FB cover/profile concepts (820x312); delivered 2 posts, no cover/profile (BRIEF admits it). PNG fonts are fallbacks (Times-like serif), not Georgia: look will differ per machine (BRIEF discloses).
### (6) Brand consistency
Hex counts (uppercased) in page, video, SVGs vs BRAND.md palette (#FAF6EF #EFE6D6 #2B2420 #7A2E1F #1F4E5F #E3A93B #5C524B): all 7 used consistently. One off-palette value: `#5E2217` in page/index.html (`--primary-dk`, button hover) - not in BRAND.md, which says "only palette colours". Fonts consistent (Georgia / system-ui) across page and video.
### (7) Outreach legal
Present: DRAFT-NOT-SENT banner, GDPR Art. 6(1)(f) + Art. 13/14 note, ePrivacy (Lei 41/2004) sole-trader opt-in warning with `[HUMAN TO CONFIRM]`, opt-out line, postal address and source-of-contact placeholders in every email, one-to-one manual Facebook message, stop on opt-out, no recipient address, phone not used. Weaknesses: legal text is hedged ("as I understand it") and needs a human/lawyer check; PT text is ASCII without accents ("presenca", "horario", "nos", "contacta-lo") and says it "must be restored" - not sendable; touch 3 follow-up cadence conflicts mildly with the FB message's "one message" rule (different channels, acceptable).
### (8) Placeholders
Visible in page, graphics, video. No consolidated `[CLIENT TO CONFIRM]` checklist exists (PLAN Step 5 requires one; this review's list is below). Inconsistent tokens across assets (`[To be confirmed]`, `[A confirmar]`, `[Nome do restaurante]`, `[CLIENT TO CONFIRM]`, `[NOME DO RESTAURANTE]`) mean no single grep can gate shipping.

## Required fixes (owner agent)
1. am-developer / am-page-designer: replace `#5E2217` with a palette value or add it to BRAND.md with contrast; unify placeholder token to `[CLIENT TO CONFIRM: ...]` (or add a documented alias); remove the dev note "Sem formulário nesta versão de rascunho"; mark "nos/nossa" as client-confirm or neutralise.
2. am-video-editor: keep text inside 15% side margins (padding >= 162 px) and re-render; add "RASCUNHO" overlay or keep placeholders in `[CLIENT TO CONFIRM]` format; write `video/render-notes.md` (command, fonts used, ffprobe output); confirm ad audience (diners vs owner).
3. am-graphic-designer: add FB cover (820x312) and profile concepts or record as descoped; add a draft marker outside the final art; restore real fonts or document the fallback in the PNG set.
4. am-conversation-copywriter: restore all pt-PT diacritics; have a human verify the legal paragraph; keep the "we searched" claim behind the re-check flag.
5. am-market-spy: rename stand-ins as "STAND-IN A/B/C" so no real-looking competitor claims are quoted; mark research as non-evidence for market positioning.
6. am-architect: sync PLAN.md output paths/names with what exists, and add one consolidated placeholder checklist (below).
7. Dispatcher: re-file brain entries #7/#9 under casa-sem-site; human to supply FB URL and full phone; nothing approved yet.

## Consolidated [CLIENT TO CONFIRM] checklist (from page/copy/graphics/video)
Restaurant name; neighbourhood/address; story and years open; dishes, descriptions, prices, allergens; hours and rest day; transport/parking; map; booking method/phone/email; 3 photos; Facebook URL; legal footer (NIF, livro de reclamações); voice ("nós"); tagline; pt-PT native review; ad audience; offer terms and agency price/free-draft decision; agency name/address/unsubscribe for outreach.

## Overall: NEEDS WORK
No invented facts, no external dependencies, no outbound actions, page technically sound at 320-1280 px. Remaining gaps are consistency and completeness, not safety. Expect 1 more revision round. Human approval (G2) is not yet appropriate.
