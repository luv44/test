# Sources log (honest status as of 2026-12-19)
| Item | Status | Detail |
|---|---|---|
| hpsc.gov.in (official site) | **BLOCKED** | TLS connection reset from this cloud IP (likely geo/datacenter block). Not fetchable here. |
| HCS syllabus, eligibility, pattern, marking | **UNVERIFIED** | Not obtained from official source. Do not rely on any figure until matched to the official advertisement/PDF. |
| PYQs (10 yrs), answer keys, cutoffs | **NOT COLLECTED** | None fabricated. Search tool shows these exist on HPSC pages: Previous-Question-Papers (HCS Ex.Br. Prelims GS + CSAT 2021–2023 listed), Answer-Keys, Marks pages. |
| Search-surfaced HPSC URLs (unread, only titles seen) | pointers only | https://hpsc.gov.in/en-us/Previous-Question-Papers · https://hpsc.gov.in/en-us/Notifications/Answer-Keys · https://hpsc.gov.in/en-us/Marks · https://hpsc.gov.in/en-us/THE-HCS-EX.BR.-Allied-Services-and-Other-Services-Common/Combined-Examination-Act-2002 · https://hpsc.gov.in/en-us/Advertisments-and-Instructions/Advertisement-for-HCS-Executive-Branch-Exam-Instructions35 |
**Unblock:** download the HCS advertisement, syllabus, prelims/mains PYQs, answer keys and marks PDFs from an Indian connection and put them in `hcs/sources/official/`. Then Claude can run exam-intelligence on them.

## Update 2026-12-19 (round: alternative sources) — ALL SECONDARY / UNVERIFIED
Official pages: WebFetch via subagent -> HTTP 503 on all three HPSC pages (no content retrieved). Direct curl: connection reset. Nothing below is verified against an official document.
Web-search snippets (search tool US-only; pages not opened; coaching/news sites are NOT authoritative). Each item must be matched to the official PDF before use:
| Claim (secondary) | Source type | Use |
|---|---|---|
| Latest cycle: HPSC Advt. No. 22/2026, ~102 posts, released ~30 Jan 2026, applications closed ~26 Feb 2026; prelims held 26 Apr 2026 (the "2025" prelims cycle); roll-wise prelims marks published 2026 | coaching/job sites (adda247, studyiq, careerpower etc.) | pointer only; sources conflict (one said 114 posts) |
| Eligibility: graduate in any stream; age 18-42 as on 01.01.2026 (DSP lower upper limit) | job sites | UNVERIFIED. General-category age limit, relaxation and attempt limit NOT found. Re-check yourself: you are 32 in 2027. |
| **New syllabus: Haryana Personnel Dept notification dated 7 Jan 2026 (Rule 11(1), HCS Ex. Br. Rules 2008) for prelims AND mains, superseding the 9 Feb 2021 notification** | csharyana.gov.in (govt) snippet, not opened | HIGH PRIORITY to download. It makes the post-2021 papers and the 2026 syllabus potentially different syllabus versions. |
| Prelims scheme per 2020 amendment: Paper-1 GS 100 marks (decides shortlisting) + Paper-2 CSAT 100 marks qualifying at 33%; 0.25 negative marking | newspaper/old reports | UNVERIFIED; earlier cycles had a different 200-mark prelims. Treat as separate patterns. |
| Past General prelims cutoffs quoted (2021: 68.50; 2019: 130.31) | coaching sites | NOT usable: unverified, different patterns. 2025 official category cutoff: not found; "safe score" figures on sites are estimates, not data. A cutoff table seen belonged to Himachal (HPPSC), not Haryana: rejected. |
| Government archive pointer: csharyana.gov.in (Haryana Personnel/Services) hosts the Rules and notifications | govt domain | add to checklist; may also be reachable only from India |
**Consequence for analysis (important, honest):** exam patterns/syllabus changed (pre-2020 vs 2020 amendment vs 2026 syllabus). Compatible same-pattern years may be far fewer than 8, so backtesting will likely be REFUSED ("insufficient evidence"); you would get syllabus coverage + descriptive frequency only. We will know after the official papers and notifications are in.

## Update 2026-12-19 (user-supplied official links) — OFFICIAL, RECEIVED
| Document | Status | Evidence |
|---|---|---|
| Syllabus notification (Haryana Personnel Dept, Gazette 7 Jan 2026, No. 42/1/2018-5SII) | **RECEIVED + READ** | sources/official/syllabus_notification_15732.pdf, from csharyana.gov.in (host allowed by you; downloaded with curl) — 5 pages, text-extractable, English |
| HCS (Ex. Br.) Amendment Rules 2025 (Gazette 29 Dec 2025) | **RECEIVED + READ** | sources/official/rules_amendment_15713.pdf — 4 pages; English part read (Hindi part uses a legacy font, not needed) |
| Advertisement 22/2026 (hpsc.gov.in/Portals/0/Advt_22_2026_HCS_Ex_Br_30_01_2026_1.pdf) | **NOT RECEIVED** | curl: connection reset; WebFetch: HTTP 503. Please upload the PDF |
Still needed: the Rules 2008 item I (prelims scheme) or the advertisement text for prelims marks/duration/negative marking/CSAT qualifying; eligibility, age, attempts; PYQs, answer keys, cutoffs. Note: origin recorded = the URLs you gave, downloaded by me over HTTPS from the csharyana.gov.in domain; Gazette content is internally consistent (dates, notification numbers).
