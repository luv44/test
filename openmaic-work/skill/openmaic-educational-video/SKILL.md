---
name: openmaic-educational-video
description: Create a fully offline animated virtual-classroom lesson (teacher + classmates, whiteboard, moving car, live graphs, animated equations) as a self-contained interactive lesson.html AND rendered MP4s (1920x1080 landscape, 1080x1920 vertical, 30 fps) with no TTS, no voiceover, no music and no external AI/API calls. Uses OpenMAIC's Hyperframes render path and DSL. Built for Hindi (Devanagari) maths/science explainers but works for any language/topic. Use when the user asks for an animated lesson video, classroom explainer, calculus/maths visual lesson, or "OpenMAIC without API keys".
---

# OpenMAIC-style educational video (offline, Claude-authored)

You (Claude) are the lesson generator. No LLM API, no TTS, no keys. The pipeline is:

```
lesson data (script + marks + quiz)  ->  deterministic time-driven engine (pure function of t)
   -> dist/lesson.html        (offline, interactive: player + labs + quiz)
   -> dist/video-landscape/   (Hyperframes composition, 1920x1080)
   -> dist/video-vertical/    (Hyperframes composition, 1080x1920)
   -> hyperframes render      (headless Chromium + FFmpeg)  ->  calculus-*.mp4
   -> dist/calculus.openmaic-dsl.json (OpenMAIC Stage/Scene, validated by @openmaic/dsl)
```

## Steps
1. **Install** (once): `bash scripts/install.sh` — checks Node>=22, FFmpeg, Chromium (Playwright), installs `hyperframes@0.7.107` (the version OpenMAIC pins) locally. Nothing is downloaded without this script; get the user's OK first if they care.
2. **Plan the topic** before writing: one beat = one visual. List scenes (id, title), per scene the *steps* (Hindi caption with `<b class="t|d|v|h|ok">` highlights) and *marks* (step ids that trigger visuals). Never invent numbers; verify every number with a script (`engine/tests/verify-math.mjs` pattern).
3. **Write the data** in `engine/src/data.cjs` (see `examples/calculus-data.cjs`). Timing is solved automatically from reading time (`BASE + PER_CHAR*chars`, min `MIN`), so captions never run faster than a beginner can read. Keep each caption <= ~110 characters; <= 2 lines.
4. **Write scenes** in `engine/src/scenes*.js` using `LessonKit` (Axes, Car, Speedo, Chip, arrow, bracket, rich text, keyframed camera) and the classroom (`LessonClassroom`: teacher with pointer, 2 students with moods/bubbles). Rules for every scene: draw(lt) must be a **pure function of local time** (no Date.now/Math.random/setTimeout), animate by `K.p(lt, t0, t1, ease)`, and return `{point, moods, cam}`.
5. **Build**: `bash scripts/build.sh` (bundles engine, writes `dist/lesson.html`, both video projects, timing json, DSL export).
6. **QA** (must pass before rendering): `bash scripts/qa.sh` — layout checker (caption overflow, overlapping text, text cut by board edge, sampled every second for both layouts), lesson.html Playwright suite (offline, no external requests, controls, labs, quiz, phone/tablet), maths verification, DSL validation. Look at contact sheets (`engine/tools-sheet.sh`) for every scene — fix, rebuild, repeat.
7. **Render**: `bash scripts/render.sh` -> `out/calculus-landscape.mp4`, `out/calculus-vertical.mp4` (about 10 min each for a 5.5-minute video). Then `ffprobe` (resolution, 30 fps, duration, no audio) and extract preview frames; inspect them.
8. Deliver: MP4s, lesson.html, source, screenshots, test results. State honestly what is reused (Hyperframes, GSAP, @openmaic/dsl, OpenMAIC tests) vs custom.

## Hard constraints
- Offline: fonts base64-embedded in lesson.html; Hyperframes projects reference local `fonts/` and local `gsap.min.js`. No CDN, no network at runtime.
- Hindi: embed Noto Sans Devanagari + Noto Sans (Latin) + Noto Sans Math subset as one `LessonSans` family (see `docs/HINDI.md`). Do not use glyphs outside the embedded fonts (emoji, subscript zero, play/pause symbols).
- No text measurement (fonts load async); use fixed layouts and `tspan` highlights. Verify with the layout checker.
- Hyperframes determinism: one paused GSAP timeline `window.__timelines['root']`, explicit duration, local GSAP only.
- Optional future voiceover: see `docs/VOICEOVER.md` (use the per-step `at`/`dur` in `dist/lesson-timing.json`; not part of this skill's default output).
- Do not claim success unless the MP4s exist and were probed and inspected.

## Files
- `engine/` — editable source (engine, kit, classroom, scenes, interactive layer, templates, vendor GSAP/fonts, tests)
- `scripts/` — install.sh, build.sh, qa.sh, render.sh, probe.sh
- `docs/` — ARCHITECTURE.md, AUTHORING.md, HINDI.md, VOICEOVER.md, OPENMAIC-ANALYSIS.md
- `examples/` — calculus data + the OpenMAIC DSL export
