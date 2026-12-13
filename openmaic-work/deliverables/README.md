# Calculus lesson (Hindi) — deliverables

| File | What |
|---|---|
| `calculus-landscape.mp4` | 1920×1080, 30 fps, no audio |
| `calculus-vertical.mp4` | 1080×1920, 30 fps, no audio |
| `lesson.html` | Offline interactive lesson (player, time slider, differentiation & integration labs, 5-MCQ quiz) |
| `openmaic-educational-video.zip` | Reusable Claude skill (SKILL.md, engine, templates, scripts, docs) |
| `source/` | Editable source (`lesson-src`, without node_modules/dist) |
| `previews/` | Screenshots / contact sheets / extracted video frames |
| `test-results/` | lesson.html Playwright results, layout checker, maths verification, DSL validation, OpenMAIC baseline test log |

## Reused from OpenMAIC (THU-MAIC, MIT)
- **Hyperframes** CLI/producer v0.7.107 (the exact version OpenMAIC pins) and OpenMAIC's Hyperframes composition contract (single `index.html`, `data-composition-id`, one paused GSAP timeline on `window.__timelines['root']`, local GSAP) — used to render both MP4s (headless Chromium + FFmpeg).
- **GSAP 3.15** (vendored from OpenMAIC's node_modules).
- **`@openmaic/dsl`** — the lesson is exported as an OpenMAIC Stage + 8 Scenes + 59 Actions (text-only `speech`, `wb_*`) and validated with its validators (68/68 valid).
- OpenMAIC's own **test suite** (video-export + dsl: 411 passed) run as baseline to confirm the offline render path works.

## Custom-built (not from OpenMAIC)
Animation engine (pure function of time), classroom/teacher/students, all 7 scenes, SVG math kit (axes, car, speedometer…), interactive labs and quiz, Hindi font embedding, reading-time timing solver, test suites, and the skill package. OpenMAIC's generation pipeline, chat agents, TTS, and Postgres storage were **not** used (they need external AI/DB).

## Honest notes
- Video length ≈ 5 min 35 s (longer than the 2–3 min target) so Hindi captions stay readable.
- No voiceover/TTS/music; no network calls; no watermark.
- The repo's `CLAUDE.md` describes an unrelated "Blizmatt" product; its files/licence code were not touched.
