# PROJECT GOJO — HCS 2027 (resume file)
User: age 32 in 2027, General, B.Tech ECE, Azure Data Engineer, wants Gurgaon. Target: HCS Executive Branch + allied. Study: 2h weekdays, 4h weekend.
Talk in easy Hinglish (simple Hindi text) for teaching; plain honest English for status.
Rules: no paid APIs, no fabricated PYQs/cutoffs/predictions, no selection guarantees, never hide weakness. Only generated questions labelled "Generated". Accuracy over token savings. Study first, software second.
Licence/workspace rules in the root CLAUDE.md still apply; do not touch `blizmatt/`.
On resume: FIRST run `bash hcs/tools/ensure_skills.sh` (installs only missing skills, pinned commits in tools/skills.lock; ~/.claude is lost when containers are reclaimed). Then read `progress/state.json`, `progress/skills-and-ruflo.md`, `sources/SOURCES.md`; ask user to import their exported dashboard JSON (dashboard → Export/Import) and paste scores/mistakes into `progress/`.
Next steps: (1) user follows `sources/COLLECTION-CHECKLIST.md` (PDFs into `sources/official/`) (site blocked from cloud) → verify syllabus, run exam-intelligence (venv; repos cloned at /home/user/instinctex etc., re-clone if gone), backtest chronologically, report accuracy vs frequency baseline; (2) diagnostic in dashboard; (3) roadmap from diagnostic; (4) daily lesson in `lessons/`.
Dashboard: `python3 tools/build.py` → `dashboard/index.html` (offline, localStorage). Questions: `diagnostic/questions.json`.
Ruflo: use `node .claude/helpers/ruflo-delegate.mjs plan|end` from repo root for delegated work; record outcomes in `progress/skills-and-ruflo.md`.
Reviews: independent verification max 3 rounds. Mastery = unseen retest, spaced 1/3/7/15/30 days. Track Prelims GS, CSAT, Mains separately.
Sealed holdout (hard rule): files listed in `sources/holdout.json` (latest 2 verified prelims years per pattern) are for FINAL readiness assessment only. Never read, extract, analyse, teach from, backtest on, or paraphrase them before the user says the final assessment starts.
Verification gates: a paper is usable only if `ingest.py verify` marks it VERIFIED; a lesson is 'verified' only per `lessons/VERIFICATION.md` (official syllabus + authoritative text). Default status is UNVERIFIED. Never pool different `pattern_id`s.
Insufficient data (<8 verified years in one pattern) => say "insufficient evidence"; give syllabus coverage + descriptive frequency only. No predictions, no readiness claims, no cutoff estimates.
Collection checklist and import steps: `sources/COLLECTION-CHECKLIST.md`. Tests: `python3 hcs/tests/test_tools.py`; `NODE_PATH=$(npm root -g) node hcs/tests/dashboard.test.js`.
Ruflo seed `.claude-flow/router/learning-seed.json`: do not commit changes from exam work (unrelated); local learning stays in `.swarm/`.
