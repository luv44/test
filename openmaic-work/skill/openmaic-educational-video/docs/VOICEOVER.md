# Optional: adding voiceover later (not used by default)
Everything is time-keyed, so audio can be added without touching visuals:
1. `dist/lesson-timing.json` lists every step with `at` (start s) and `dur`.
2. Record or synthesise one clip per step (any tool the user owns), measure its length, and set `step.extra = max(0, clipLen - step.dur)` in `data.cjs` so the visuals wait for the voice. Rebuild.
3. For the video: add `<audio data-start=... data-duration=... src=...>` elements to the Hyperframes `index.html` (Hyperframes mixes audio via FFmpeg). For lesson.html: play the clip at each step `at` and use the player's clock.
This skill by default produces NO audio.
