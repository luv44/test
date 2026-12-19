# What to download manually (from an Indian connection)
**Honesty note:** I could not open hpsc.gov.in from the cloud. The URLs below were surfaced by a web search (titles only, pages unread), so they are *pointers to check*, not verified file links. HPSC page layouts change; use the site menu if a link moved. Save each PDF with the filename shown (the importer classifies by filename and year).

| # | Need | Where to look (HPSC) | Save as |
|---|---|---|---|
| 1 | Latest HCS (Ex. Br.) & Allied Services advertisement (eligibility, age, vacancies, scheme of exam) | https://hpsc.gov.in/en-us/Advertisments-and-Instructions/Advertisement-for-HCS-Executive-Branch-Exam-Instructions35 ; also https://hpsc.gov.in/en-us/Instructions | `advertisement_hcs_<year>.pdf` |
| 2 | HCS (Ex. Br.) & Allied Services Combined Examination Act 2002 + Rules (legal pattern, subjects) | https://hpsc.gov.in/en-us/THE-HCS-EX.BR.-Allied-Services-and-Other-Services-Common/Combined-Examination-Act-2002 | `act_hcs_2002.pdf`, `rules_hcs_<year>.pdf` |
| 3 | Official syllabus / scheme of examination for prelims and mains (usually inside the advertisement or a "Syllabus" notice under Announcements) | https://hpsc.gov.in/en-us/Notifications/Announcements | `syllabus_hcs_<year>.pdf` |
| 4 | Prelims GS question papers, as many years as published (last 10 if available) | https://hpsc.gov.in/en-us/Previous-Question-Papers (search showed HCS Ex.Br. Prelims 2014, and 2021-2023 GS + CSAT) | `prelims_gs_<year>.pdf` |
| 5 | CSAT papers | same page | `csat_<year>.pdf` |
| 6 | Mains papers (all papers incl. Essay, GS, Hindi) | same page | `mains_<paper>_<year>.pdf` |
| 7 | Answer keys (provisional and final) | https://hpsc.gov.in/en-us/Notifications/Answer-Keys | `answer_key_<exam>_<year>.pdf` |
| 8 | Marks / cutoffs: roll-number-wise marks, final result with last-selected-candidate marks per category if published | https://hpsc.gov.in/en-us/Marks (search showed 2025 prelims marks dated 02.05.2026) and the Results section | `cutoff_marks_<stage>_<year>.pdf` |
| 9 | Vacancy / category-wise result notices (to judge General-category competition) | Results / Announcements | `result_<stage>_<year>.pdf` |

## After downloading
1. Put files in `hcs/sources/official/`.
2. Create `hcs/sources/official/PROVENANCE.csv` with header `filename,url,downloaded_on` and one row per file (exact page/file URL).
3. Run `python3 hcs/tools/ingest.py validate`, then `extract`, then `coverage`.
4. Tell Claude: "sources ready". Claude classifies questions into topics (semantic work, shown to you for spot-check), builds `analysis/` data, then runs `tools/backtest.py`. Backtesting is refused with fewer than 5 verified years. Cutoffs may not exist for some years; missing means missing, never estimated.
Scanned (image) PDFs are flagged for OCR/manual transcription, never auto-guessed.
