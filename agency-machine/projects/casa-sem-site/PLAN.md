# PLAN: casa-sem-site (E2E test, fictional client)

Brief: first website (landing page) + 10s vertical video ad + launch kit (offer, copy, social calendar, paid-media PLAN, outreach DRAFT). Nothing published, sent or spent.
Client: Lisbon Portuguese restaurant, no website, active on Facebook. Language: pt-PT (UI/copy), plan in English.
Brain context: empty (no approved canon, no preferences). Author: am-architect. Status: draft plan.

## Allowed facts (only these)
Fictional; Lisbon; Portuguese restaurant; no website; active on Facebook. Everything else (address, hours, menu, prices, phone, reviews, awards, years open, owner name, dishes) = `[CLIENT TO CONFIRM]` or `[UNVERIFIED]`. No invented testimonials/numbers.

## Global guardrails
Free/local tools only; no publish, deploy, send, post, or spend; drafts only; robots.txt respected; all outputs status draft in brain (`--author am-<role>`); only a human approves. Subagents cannot spawn subagents: the main session dispatches.

## Workflow

### Step 0 - Context (sequential, first)
- Agent: am-oracle. In: brain context for casa-sem-site. Out: `projects/casa-sem-site/research/context.md` (empty canon confirmed, preferences, risks of contradictions).
- Accept: states canon is empty; lists allowed facts verbatim; no invented data.

### Step 1 - Foundation, run in PARALLEL (A, B, C)
A. am-market-spy. In: allowed facts + public info on Lisbon Portuguese restaurant market (generic; no named competitors' claims copied as client facts). Out: `research/market.md` (positioning gaps, typical offers, channel norms, sources with URLs).
 - Accept: every claim has a source URL or `[UNVERIFIED]`; no client facts added; robots respected.
B. am-branding. In: allowed facts. Out: `brand/brand.md` (voice pt-PT, positioning options, palette, type, do/don't, tagline options flagged as proposals).
 - Accept: contrast ratios stated for palette; no invented heritage claims; placeholders marked.
C. am-offer-copywriter. In: allowed facts. Out: `offer/offer.md` (2-3 offer options, e.g. first-visit/Facebook-follower perk, lead magnet, guarantee idea), each with conditions `[CLIENT TO CONFIRM]` (price, validity, margin).
 - Accept: no fabricated prices/discount math presented as fact; each option has terms the client must confirm; risk-free wording legally neutral.
- Gate G1 (HUMAN, light): pick/confirm offer option and brand direction. Pipeline may proceed with option 1 as default if human is unavailable, flagged in outputs.

### Step 2 - Copy (sequential after G1)
- Agent: am-content-copywriter. In: brand.md, offer.md, market.md. Out: `copy/landing.md` (sections, headline variants, CTA, FAQ, meta/SEO, schema fields), `copy/video-script.md` (10s, ~3 beats, VO/on-screen text, pt-PT), `copy/ad-copy.md` (FB/IG primary text, headlines, variants), `copy/social-posts.md` (post captions for calendar).
- Accept: every offer term matches offer.md; all unknown facts bracketed; video script timings sum to 10s; CTA consistent across assets.

### Step 3 - Creation, run in PARALLEL (D, E, F, G, H)
D. am-page-designer. In: brand.md, copy/landing.md. Out: `page/design-brief.md` (layout, hierarchy, mobile-first, conversion structure, a11y, placeholder image slots).
   Then (sequential) am-developer. In: design-brief, landing.md. Out: `page/site/index.html` + css (static, no external trackers, no deploy), `page/README.md` (how to preview locally).
 - Accept: opens locally; Lighthouse/Playwright screenshots at 375 and 1280 px in `page/screens/`; no console errors; no broken links; contrast AA; placeholders visible as `[CLIENT TO CONFIRM]`, no fake reviews/photos; form/CTA is a stub that sends nothing.
E. am-graphic-designer. In: brand.md, copy/social-posts.md. Out: `graphics/` (3-4 social post images + FB cover/profile concepts, SVG/PNG, text editable source).
 - Accept: correct sizes (1080x1080/1080x1350, FB cover 820x312); text legible; no stock-photo claims of the real restaurant; licence of any asset noted.
F. am-video-editor. In: brand.md, copy/video-script.md. Out: `video/storyboard.md`, `video/ad-10s.mp4` (1080x1920, 9:16, 10.0s +/-0.2s, HyperFrames/local render, captions burned-in, no copyrighted music), `video/render-notes.md`.
 - Accept: ffprobe confirms duration/resolution/codec; captions readable in safe zones; text matches script and offer; no fake food footage presented as the restaurant's (use illustrative/motion graphics, labelled).
G. am-social-media-manager. In: copy/social-posts.md, offer.md, graphics list. Out: `social/calendar.md` (e.g. 2 weeks, dated slots, platform, asset, caption ref, status "not scheduled"), `social/community-replies.md` (draft reply templates).
 - Accept: every slot references an existing asset/caption; no auto-posting instructions that execute; posting times marked as hypotheses.
H. am-media-buyer. In: offer.md, copy/ad-copy.md, market.md. Out: `ads/media-plan.md` (objective, Meta-only suggested, audiences, geo radius, budget scenarios as `[CLIENT TO CONFIRM]`, tracking plan UTM/pixel-to-be-installed, KPIs, test matrix, kill rules).
 - Accept: PLAN ONLY; no budget stated as committed; no benchmark numbers without source/`[UNVERIFIED]`; consent/GDPR + Meta special-ad rules noted.
(Page is the longest chain: D then developer; E-H are independent of it. Video F depends only on Step 2 script.)

### Step 4 - Outreach draft (after Step 2; parallel with Step 3)
- Agent: am-conversation-copywriter. In: offer.md, brand.md, copy/landing.md. Out: `outreach/draft.md` (pt-PT message to the owner/prospect or to local audience: Facebook DM + email variants, 2 follow-ups, objection replies).
- Accept: marked DRAFT NOT SENT; no recipient addresses or invented personal details; opt-out line included; RGPD/anti-spam note.

### Step 5 - Review (sequential, last before humans)
- Agent: am-reviewer. In: everything under `projects/casa-sem-site/`. Out: `review/report.md` (PASS / NEEDS WORK per deliverable; fact audit against Allowed facts; cross-asset consistency of offer, CTA, tone; brand fit; tech checks re-run).
- Accept: zero invented facts; every bracketed placeholder listed in one consolidated `[CLIENT TO CONFIRM]` checklist; NEEDS WORK items routed to owner agent, max 2 rounds, then ask human.

### Step 6 - Human approval (G2, HUMAN required)
Human reviews `review/report.md`, site preview, video, calendar, media plan, outreach draft; fills placeholders. Only then: `brain.py approve ID --by NAME`; main session stores outputs as `kind=output` and logs the run as `kind=campaign` (draft entries via `--author am-<role>` earlier). Publishing, sending, ad spend and site deployment are OUT OF SCOPE for this run and need separate explicit human actions.

## Order / parallelism summary
0 oracle -> [1: spy || branding || offer] -> G1 -> 2 copywriter -> [3: page-designer->developer || graphics || video || social || media-buyer || 4: conversation-copywriter] -> 5 reviewer -> G2 human.
Note: social-media-manager needs graphics list only as reference names; if strict, run after graphic-designer.

## Human approval points
G1 offer + brand direction (before copy). G2 final approval of all deliverables, plus fill all `[CLIENT TO CONFIRM]` items. Any later action (publish, send, spend, deploy, domain/DNS) needs separate explicit human go.

## Risks and mitigations
1. Hallucinated facts (menu, address, reviews) -> allowed-facts list, bracket placeholders, reviewer fact audit.
2. Offer without client consent/legal terms (prices, discounts, guarantee) -> offer terms all `[CLIENT TO CONFIRM]`.
3. Video without real footage -> motion graphics only, label illustrative; no fake dish photos.
4. Music/font/image licensing -> free/local assets only, licence logged.
5. Unsolicited outreach (RGPD/ePrivacy, Meta terms) -> draft only, opt-out, no scraping personal data.
6. Competitor data staleness/unverified benchmarks -> sources + `[UNVERIFIED]`.
7. Tooling failure (HyperFrames render, Playwright) -> fallback: storyboard + stills; report to dispatcher, do not fabricate output.
8. Language: pt-PT vs pt-BR drift -> brand.md fixes variant; reviewer checks.
9. Empty brain/no canon -> everything stays draft; human approval needed to create canon.
10. Facebook-only presence: landing page has no verified social links -> `[CLIENT TO CONFIRM]` FB page URL.

## Open questions for the human
Restaurant name display, FB page URL, offer choice, languages (pt-PT only or +EN), tone (family/casual vs refined).
