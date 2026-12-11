---
name: client-finder
description: Find overseas restaurants (and other local businesses) that probably need a website or video advertising, using free sources only (OpenStreetMap + their public sites), score them with explainable reasons, and save leads to the Super Brain as drafts. Never contacts anyone. Invoke as /client-finder <city, country, cuisine>.
argument-hint: "<city, country, optional cuisine, e.g. 'Lisbon PT pizza'>"
---

# /client-finder

Query: `$ARGUMENTS`. Guardrails from `CLAUDE.md` apply: free sources, robots.txt respected, public business data only,
**no contact of any kind without per-lead human approval**.

## Procedure
1. `.venv/bin/python brain/brain.py context --client client-finder` for past leads/prefs; avoid duplicates (`brain.py search`).
2. Discover: `.venv/bin/python tools/clientfinder.py discover --city "<City>" --country <CC> [--cuisine <c>] --limit 40 --out projects/client-finder/<city>-leads.json`
   (uses the public Overpass API, one low-volume request). If the network blocks it, tell the human which host to allow
   (`overpass-api.de`) or ask for a saved Overpass JSON (`--overpass-file`). Never switch to scraping Google/Yelp/TripAdvisor.
3. Audit: `... audit <leads.json> --csv projects/client-finder/<city>-leads.csv --json-out projects/client-finder/<city>-audit.json --to-brain --client client-finder --min-score 40`.
   Sites whose robots.txt disallows are not audited (reported as such).
4. Dispatch `am-market-spy` to qualify the top 10 (is the business real/open, does it advertise, what would we pitch) using
   only public pages, then `am-conversation-copywriter` to DRAFT (not send) a personalised first message per approved lead
   (language of the target country; honest, includes opt-out; respects local law: GDPR/PECR/CASL/CAN-SPAM, no mass blasting).
5. Dispatch `am-reviewer` on the shortlist + drafts.
6. Present the human: ranked table (score, reasons), drafts, and "Needs your approval: send nothing until you say which
   lead and which message". Cite attribution: (c) OpenStreetMap contributors, ODbL.
