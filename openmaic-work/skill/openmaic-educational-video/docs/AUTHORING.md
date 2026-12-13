# Authoring a new lesson
1. Copy `engine/src/data.cjs`; replace scenes/steps/marks/quiz. Steps: `{id, text, extra?}`; `extra` adds seconds for diagrams that need to be looked at.
2. Add scene builders in `scenes*.js`: `LessonEngine.scene(id, (ctx) => ({ draw(lt, m) {...; return {point, moods, cam:null}} }))` — follow `scenes1.js`. Use `K.p(lt, a, b, ease)` for progress; `K.show(node, opacity)` to fade.
3. Geometry for both layouts, then run `qa.sh`; fix every reported issue. Look at screenshots with `tools-sheet.sh <layout> out.png t1 t2 t3 t4`.
4. Keep Hindi in Devanagari, maths terms in English (distance, time, speed, graph, formula). Explain *why* before *how*; one idea per caption.
5. Interactive labs live in `src/interactive.js` — add sliders for any new concept.
