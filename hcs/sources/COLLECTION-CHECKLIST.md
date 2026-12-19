# Manual collection checklist + import instructions
**Why manual:** hpsc.gov.in resets connections from this cloud. Do this on your Indian connection.
**Links below came from a web-search listing (titles only, pages unread by me). They are pointers: navigate the HPSC menu if one has moved. Never use a non-HPSC copy unless you mark it unofficial.**

## A. Download (tick each)
- [ ] (STILL NEEDED: upload Advt_22_2026_HCS_Ex_Br_30_01_2026_1.pdf) **Latest HCS (Ex. Br.) & Allied Services advertisement** — eligibility/age/attempts, vacancies, scheme of exam, marking. → `advertisement_hcs_<year>.pdf`. https://hpsc.gov.in/en-us/Advertisments-and-Instructions/Advertisement-for-HCS-Executive-Branch-Exam-Instructions35 · https://hpsc.gov.in/en-us/Instructions
- [x] (RECEIVED 2026-12-19) **PRIORITY: Haryana Personnel Dept notification dated 7 Jan 2026 (new syllabus for HCS Ex. Br. prelims + mains, under Rule 11(1) of the 2008 Rules) and the superseded 9 Feb 2021 notification (No. 42/1/2018-5SII)** — likely on https://csharyana.gov.in (Notifications & Orders → Services-II) → `syllabus_notification_2026.pdf`, `syllabus_notification_2021.pdf`
- [~] (Amendment Rules 2025 RECEIVED; still need consolidated Rules 2008 incl. rule 11(1) item I = prelims) **Haryana Civil Service (Executive Branch) Rules 2008, amended up to date** (incl. the 2020 amendment: prelims 2 papers, CSAT qualifying) → `rules_hcs_2008_amended.pdf`
- [ ] **Corrigenda** to that advertisement (they change rules) → `advertisement_corrigendum_<year>.pdf`
- [ ] **HCS Combined Examination Act 2002** and the current **Haryana Civil Service (Executive Branch) Rules** → `act_hcs_2002.pdf`, `rules_hcs_<year>.pdf`. https://hpsc.gov.in/en-us/THE-HCS-EX.BR.-Allied-Services-and-Other-Services-Common/Combined-Examination-Act-2002
- [ ] **Official syllabus for EACH pattern/period** (prelims, mains papers, interview) → `syllabus_hcs_<year>.pdf`. Often inside the advertisement or an Announcements notice. https://hpsc.gov.in/en-us/Notifications/Announcements
- [ ] **Prelims GS papers, every year available (aim: last 10)** → `prelims_gs_<year>.pdf`. https://hpsc.gov.in/en-us/Previous-Question-Papers
- [ ] **CSAT papers, every year available** → `csat_<year>.pdf` (same page)
- [ ] **Mains papers, every paper (GS, Essay, Hindi etc.)** → `mains_<paper>_<year>.pdf` (same page)
- [ ] **Answer keys: provisional AND final** for every paper → `answer_key_prelims_<year>.pdf`, `answer_key_csat_<year>.pdf`. https://hpsc.gov.in/en-us/Notifications/Answer-Keys
- [ ] **Marks / cutoff documents:** roll-wise marks, final result, and any category-wise last-selected / minimum qualifying marks → `cutoff_marks_<stage>_<year>.pdf`. https://hpsc.gov.in/en-us/Marks (2025 prelims marks listed) + Results section. If a year publishes no cutoff, leave it missing; it will never be estimated.
- [ ] **Notice of any change in exam pattern** (e.g. CSAT qualifying or not, marks, negative marking, paper list) with its date.

## B. Keep the newest two years OUT of the project (Limitless: unseen assessment)
Put the **two most recent complete prelims sets (GS + CSAT + keys)** in a folder outside the repo (e.g. `~/hcs-sealed/`). They are for the final readiness assessment only. If you import them anyway, `ingest.py verify` seals them in `sources/holdout.json` and `extract` skips them, but the strongest protection is not putting them here. Do not open them yourself until the final test either.

## C. Import (in this repo)
1. Copy PDFs to `hcs/sources/official/`.
2. Create/extend `hcs/sources/official/PROVENANCE.csv`: `filename,url,downloaded_on` — exact page/file URL for every file.
3. `python3 hcs/tools/ingest.py validate` → every file must be `RECORDED` (PDF, has text, official domain). Fix `REVIEW` items (scanned PDFs need manual transcription; they are never auto-guessed).
4. `python3 hcs/tools/ingest.py register` → creates `sources/PAPERS.csv`. **You fill every column from the paper itself:** exam, stage (`prelims-gs`/`csat`/`mains`), year, `pattern_id` (same id only if marks, #questions, negative marking, duration, papers and syllabus are the same — otherwise new id), total_q, marks, negative_marking, duration_min, answer_key_file, syllabus_file, syllabus_version, `confirmed_by_user=yes`.
5. `python3 hcs/tools/ingest.py verify` → a paper is VERIFIED only if: official recorded origin, year found in the paper text, answer key + syllabus are recorded official files, marking fields filled, you confirmed, and it is not a duplicate. Duplicates (same hash or same text) and conflicting same-year entries FAIL.
6. `python3 hcs/tools/ingest.py extract` then `coverage`/`status`.
7. Tell Claude **"sources ready"**. Claude then (Six Eyes): classifies questions into syllabus topics (agent work, shown to you for spot-check; low-confidence items flagged), builds per-pattern data, and runs `tools/backtest.py`.

## D. What happens with the data
- Backtest only if one pattern has **>= 8 verified years** (>= 5 test years, leak-free). Otherwise: **"insufficient evidence"**, and you get only syllabus coverage + descriptive frequency counts (labelled not-a-prediction).
- Different patterns are never pooled. Cutoff comparisons use only published cutoffs of a compatible pattern, with a safety margin, and never certify selection.
