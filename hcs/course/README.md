# HCS course generation (resumable)
- `outline.json`: 14 volumes / 50 chapters mapped to all 90 official syllabus items (coverage checked in code).
- `TEMPLATE.md`: binding chapter format + accuracy rules. Chapters in `chapters/<id>.md`, answer keys in `answers/<id>.md`.
- Build: `python3 hcs/course/build_course.py [V01 ...|all]` -> `pdf/<VOL>.pdf` + `pdf/HCS_MASTER.pdf` (searchable TOC with page numbers, bookmarks, Devanagari via FreeSans/FreeSerif, answer keys per volume, 90-item coverage map showing pending chapters).
- Resume: `progress.json` lists written/pending chapters; only missing chapters need writing. Delegation via Ruflo (Sonnet, medium), one agent per 1-2 volumes.
- Labels: everything is GENERATED; no authentic PYQs are included until verified papers are imported; Constitution claims checked against official text; all else UNVERIFIED unless a chapter says otherwise.
