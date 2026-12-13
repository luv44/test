# Architecture
- **Pure-function engine.** `LessonEngine.create(root, layout).draw(t)` redraws the whole classroom for time `t` (SVG + small HTML overlay for caption/title). No state between frames -> seeking, pausing, speed changes and frame-exact video rendering all work identically.
- **Two drivers, one engine.** `lesson.html` advances `t` with requestAnimationFrame. The video projects expose ONE paused GSAP timeline (`window.__timelines['root']`) whose `onUpdate` sets `t`; Hyperframes seeks it frame by frame.
- **Layouts.** `landscape` 1920x1080 (board left/center, teacher left, students right, caption bottom) and `vertical` 1080x1920 (board top, caption middle, classroom bottom). Scenes receive `isV` and branch on geometry.
- **Camera.** A gentle whole-stage push-in/pull-out (clamped, never exposes outside the stage). Content is never zoomed, so text is never cropped.
- **Timing.** `data.cjs` computes step start/duration from reading time; `marks` map step ids to visual events; `dist/lesson-timing.json` exports them.
- **Fonts.** Base64 in lesson.html; relative files in video projects.
- **QA.** `tests/test-layout.mjs` samples frames and reports caption overflow, overlapping text and text cut by the board edge (with a self-test); `tests/test-lesson-html.mjs` drives the real HTML with Playwright.
