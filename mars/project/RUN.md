# Mars Tornado - editable Three.js project
Files: engine.js (uploaded kit engine, caption pop + quote filter patched), mars_world.js (terrain, astronaut, tornado, rocket, cabin, storm),
mars_shots.js (27 shots, moods, subscribe overlay, frame loop), film.js = cat engine.js mars_world.js mars_shots.js,
script.json + align.py -> data.js, sfx.py -> sfx.wav, make_srt.mjs -> SRT, film-render.js (Playwright renderer).
Rebuild: cat engine.js mars_world.js mars_shots.js > film.js; python3 align.py narration_src.wav script.json; node film-render.js board|shots|all
(WORKERS=3 node film-render.js all). Then mux: python3 sfx.py 43.49, mix sfx at 0.42 under mix.wav, ffmpeg concat parts + audio.
Needs node + playwright (Chromium), three 0.170.0 (included), @fontsource/inter 5.1.0 (font file included), ffmpeg, pocketsphinx+numpy (align), scipy (sfx).
