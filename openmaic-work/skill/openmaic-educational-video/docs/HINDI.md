# Hindi (Devanagari) text support
- Fonts: Noto Sans Devanagari 400/700/800 + Noto Sans Latin 400/700/800 + Noto Sans Math subset (arrows, approx, implies, check mark), all SIL OFL, declared as ONE family `LessonSans` using `unicode-range` so conjuncts and Latin digits/superscripts render consistently. Licenses are in `engine/vendor/fonts/`.
- Do NOT rely on system fonts, and avoid emoji / subscript digits / media symbols (no glyph in the embedded fonts).
- Never measure text with JS before fonts load; use fixed layout boxes and the layout checker.
- Keep captions <= 2 lines at 45 px (landscape) / 50 px (vertical); the engine shrinks font by character count.
- Other Indic scripts: swap in the matching Noto Sans <Script> woff2 files and the unicode-range in `templates/lesson.html` and `build.mjs`.
