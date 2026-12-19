# Chapter file template (every chapter agent MUST follow)
File: course/chapters/<id>.md ; answers: course/answers/<id>.md. UTF-8. Hindi in Devanagari + English key terms in brackets. Very easy Hinglish.
```
---
id: c03
title: <title from outline.json>
volume: V01
items: [42]
verification: "<what was checked against which primary source, and what is UNVERIFIED>"
---
## 1. Syllabus link          (quote the official syllabus words for these items from syllabus/syllabus.json)
## 2. Beginner: बुनियादी बातें   (simple Hindi + English terms, examples)
## 3. Intermediate: विस्तार
## 4. Advanced & Mains angle: गहराई (issues, debates, how to write)
## 5. Tables & diagram       (>=1 table; >=1 text diagram inside a ``` code block, box-drawing/ASCII, labels may be Hindi)
## 6. Memory tricks: याद रखने की ट्रिक  (>=3)
## 7. Revision notes: रिवीज़न नोट्स  (10-15 crisp bullets)
## 8. Authentic PYQs
No authentic HPSC PYQs have been verified or imported yet. (exact sentence; never invent PYQs)
## 9. Practice MCQs (GENERATED, not PYQ)
10 MCQs numbered Q1..Q10, options A-D, increasing difficulty (3 easy, 4 medium, 3 HCS-level). NO answers here.
## 10. Mains practice (GENERATED)
One 150-word and one 250-word question; model answer (structure + content) for the 250-word one.
```
Answer file course/answers/<id>.md: "**Q1: B** — explanation (1-2 lines, Hinglish)" for Q1..Q10.
Rules: no fabricated numbers/dates/quotes/PYQs; if unsure, omit or mark "⚠ verify"; no 'latest' statistics or current-affairs claims (knowledge may be outdated: say 'check current figure'); Polity facts must be checked against sources/text/constitution.txt (grep) and the verification field must say so; other subjects: verification: "UNVERIFIED - model knowledge, NCERT/standard text not accessible; items marked ⚠ need checking"; Haryana facts only if highly certain, else ⚠. Keep no copyrighted textbook text. Target 1,800-3,000 words per chapter.
