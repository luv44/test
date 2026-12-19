# Verification record (2026-12-19) — actual results
| Check | Result |
|---|---|
| Clone InstinctEx/exam-intelligence | PASS (public, MIT-style repo, commit 735bb8b) |
| exam-intelligence install in isolated venv + its 21 tests | PASS (21 passed); CLI runs. Not yet run on real HCS data (none available). |
| Clone YADUNANDAN-SINGH/exam-paper-predictor | PASS clone. It is a SKILL.md prompt-only skill (no code to test). Read workflow; includes blind backtesting rule. NOT run: needs real papers. |
| Clone ZeKaiNie/universal-examprep-skill | PASS clone; its 86 tests pass (1 skipped). Skill is course-material tutor; its benchmark scripts call paid/other APIs: NOT run. |
| Install into ~/.claude/skills | NOT DONE: left cloned in /home/user/*/ outside the project; install only after you approve. |
| Ruflo helper `plan` | PASS: 2 test tasks -> 1 haiku batch, 2 Ruflo calls. |
| Ruflo full cycle | PASS: `plan` (2 tasks -> 1 sonnet/medium batch, score .32/.40) -> native Agent call with model=sonnet, effort=medium, subagent_type=general-purpose -> transcript shows `claude-sonnet-5-5` (3 messages) -> `end` recorded success. Agent's review found no wrong answers but 3 high/medium tool flaws (substring domain check, overstated OK label, backtest allowing 2 test years): fixed, tests added. This was review round 1 of max 3. |
| Dashboard (hcs/dashboard/index.html) | PASS: Playwright mobile run, test→mistakes with 1/3/7/15/30 schedule, tabs, no JS errors. Export/Import not exercised by test. |
| Hollow Purple backtest | NOT POSSIBLE: no PYQ data. No predictions issued. |
| Cutoff comparison / mock difficulty benchmark | NOT POSSIBLE: no cutoffs/PYQs. |
| Tool tests | PASS: `python3 hcs/tests/test_tools.py` 7 tests (uses SYNTHETIC data only, never mixed with real data). |
| Ingest workflow | PASS on synthetic blank PDF: spoofed domain rejected, missing text flagged, extraction blocked until fixed. Real-data run: NOT POSSIBLE yet. |
| CI | No CI workflows/check runs exist on the PR branch (0 check runs); nothing to report as pass or fail. |
| Skill reproducibility (round 2) | PASS: `bash hcs/tools/ensure_skills.sh [--check]` verified all 3 present; simulated reclaimed container (removed exam-paper-predictor): reinstalled only that skill at pinned commit cd8b2ef. Pins in tools/skills.lock. |
| Paper verification / duplicates / patterns / holdout | PASS on SYNTHETIC PDFs in a scratch copy: duplicate (same text), same-year conflict, wrong year inside paper, unrecorded key/syllabus all FAILED correctly; patterns kept separate; latest 2 verified years sealed and skipped by extract. Real data: none yet. |
| Tool tests | PASS: 10 tests (incl. mixed patterns refused, sealed years refused, descriptive fallback). |
| learning-seed.json | Reverted in PR to your original; the change (sonnet prior 1/1 -> 1.7/1.3) was unrelated to exam content and unnecessary since learning is kept locally in .swarm/. Root .gitignore also restored. |
| Lessons verified | NONE. All lessons/diagnostic/syllabus are UNVERIFIED (lessons/VERIFICATION.md); official/textbook sources not available here. |
| Ruflo round 2 | PASS: `plan` said reuse agent ad376fa -> resumed via SendMessage (same sonnet agent), `end` recorded success. Review round 2 of max 3 used. Findings fixed: extract could leak sealed/unverified papers (now refuses until verify+holdout exist, seals by sha256 incl. answer keys, extracts only VERIFIED papers); invalid stage was marked VERIFIED (now FAILED); only the later copy of a duplicate failed (now ALL copies fail); pattern_id could pool different marking schemes (now checked); backtest accepted hand-made rows (now needs src_sha256, optional cross-check vs papers_verified.json); skills pinned by FULL SHA from skills.lock, HEAD verified, npx (unpinned npm) path removed in favour of the pinned copy. Fixes after round 2 are tested by me (11 unit tests + scratch e2e) but NOT yet independently reviewed (round 3 available). Known limits: year check is "year string present" + your confirmation, not proof; origin = URL you typed, not proof of authenticity. |
