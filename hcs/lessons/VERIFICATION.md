# Lesson verification register
A lesson is **VERIFIED** only after each factual claim is matched to (a) the official HPSC syllabus (is the topic in scope?) and (b) an authoritative text: Constitution of India (official text), NCERT, Laxmikanth/other standard textbook, official Haryana sources for Haryana GK. Independent Ruflo-routed agent review is a *second check, not a source*. Max 3 review rounds. Recorded as: lesson | claims checked | sources (title + page/URL) | reviewer | date | status.
| Lesson | Status | Notes |
|---|---|---|
| day01 | PARTLY VERIFIED | Constitution-text claims verified; history/people claims pending. |
| day02 | PARTLY VERIFIED | Article contents, 21A, 86th Amdt verified vs Constitution; Ambedkar quote + CSAT notes pending. |
| day03 | UNVERIFIED | Not reviewed. Haryana geography claims explicitly flagged for verification. |
| day04 | UNVERIFIED | Not reviewed. Economy definitions and Art. 112/280 to be checked against official text/textbook. |
| day05 | UNVERIFIED | Not reviewed; NCERT match pending. |
| diagnostic/questions.json | UNVERIFIED | Answers agent-reviewed (round 1), not source-verified. Generated, not PYQs. |
| syllabus/syllabus.json | UNVERIFIED | Skeleton from model knowledge; replace from official syllabus. |

## Scope check against official syllabus (Gazette 7 Jan 2026) — done 2026-12-19 (scope only; factual accuracy still needs textbook/primary-text check)
| Lesson | Syllabus match | Priority note |
|---|---|---|
| day01 Polity/Constitution/Art.21/writs | In scope: Prelims Polity; Mains GS-II (Constitution, significant provisions) | high |
| day02 Fundamental Rights; CSAT %/ratio | In scope: GS-II; CSAT basic numeracy (Class X) | high |
| day03 Geography; CSAT reasoning | In scope: Prelims Geography (emphasis India); GS-I; CSAT logical reasoning | high |
| day04 Economy basics; CSAT speed-time-distance | In scope: Prelims Economy; GS-III budgeting/economy; CSAT numeracy | high |
| day05 Ancient India; CSAT % change | Prelims 'History of India' is broad; Mains GS-I stresses MODERN history (mid-18th c. onward) and culture (art, architecture, literature ancient-modern). Ancient history = lower priority; keep to culture/prelims basics | medium |
Result: all 5 lessons are inside the official syllabus. Statuses remain UNVERIFIED for factual content until matched to the Constitution text / NCERT / standard texts.

## Primary-source check #1 — 2026-12-19 — Constitution of India (official, Legislative Dept, English-Hindi edition 'as on 1 May 2024' per search listing; 402 pp.)
File: sources/reference/constitution_of_india_2024_legislative.pdf, sha256 819ba7adc5e5ae4063f26c82472283ba682ddb662e5a7f864cf26984d99b26ed; URL https://www.legislative.gov.in/static/uploads/2025/07/ca7ce5c746fa7480804bbdeb6cb704f0.pdf
| Claim | Result | Evidence in text |
|---|---|---|
| Art. 21 = protection of life and personal liberty | VERIFIED | Art. 21 text |
| Art. 21A free+compulsory education 6-14; 86th Amdt Act 2002 | VERIFIED (+nuance: in force 1-4-2010) | Art. 21A and footnote |
| Fundamental Duties = Part IVA, Art. 51A, inserted by 42nd Amdt | VERIFIED | Part IVA heading, footnote 'Ins. ... 42nd Amendment ... s. 11 (w.e.f. 3-1-1977)' |
| Preamble words Socialist, Secular added by 42nd Amdt 1976 | VERIFIED | Preamble footnote 'Subs. ... 42nd ... s.2 for SOVEREIGN DEMOCRATIC REPUBLIC' |
| Adopted 26 Nov 1949; in force 26 Jan 1950 | VERIFIED (+nuance: some articles in force at once, Art. 394) | Preamble, Art. 394 |
| Art. 32 remedies; five writs named (habeas corpus, mandamus, prohibition, quo warranto, certiorari) | VERIFIED | Art. 32(2) |
| Art. 226: High Courts' writ power | VERIFIED (existence/heading) | Art. 226 |
| Art. 14 equality before law; 17 untouchability abolished; 18 titles | VERIFIED | Arts. 14, 17, 18 |
| Art. 112 annual financial statement; Art. 280 Finance Commission | VERIFIED | Arts. 112, 280 |
| Drafting Committee chairman = Ambedkar; Ambedkar 'heart and soul' remark | NOT in Constitution text: needs Constituent Assembly debates / standard textbook | pending |
| History dates/people (Plassey, Panipat, Quit India), geography, science, economy defs, Haryana GK | NOT checked: no authoritative textbook reachable (NCERT host resets connection) | pending: user upload of NCERT/Laxmikanth chapters or reachable source |
Method note: mechanical text search of the PDF (my own check, not an independent reviewer); round 3 will re-check on real data.
