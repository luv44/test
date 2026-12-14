name: roblox-cutscene
title: Roblox cutscene planning (mobile edition)
description: Plan cinematic Roblox cutscenes (anime fights, boss reveals, intros, transformations) with film grammar in the Claude.ai sandbox: storyboard panels as SVG/PNG, a shot list with beats and timings, a Python timeline DSL that emits the Luau cutscene data module, anime face decals and speed-line textures drawn locally. No uploads, no Studio recording. Use to storyboard and script a cutscene.
===
## What works here, what does not

| Capability | Status | Notes |
|---|---|---|
| Project scaffold with the Luau playback engine (`new_project.py`) | **Working, tested** | engine copied, not run |
| Storyboard panels (`storyboard/sketch.py` + `render.py`) | **Working, tested** | SVG always; PNG sheet needs a Chromium on the container (checked by `mobile_env_check.py`) |
| Timeline DSL to `CutsceneData.lua` (`cutscene/dsl.py`, `templates/timeline.py`) | **Working, tested as files** | syntax-checked only |
| Face decals and speed lines (`faces.py`, `make_lines.py`, `cut_sheet.py`) | **Working, tested** | PNGs for the user to upload by hand |
| Kit listing / checking (`kits.py`) | **Working on local files** | needs kit folders from the user |
| Shot grammar, impact, sound-layer, destruction guidance | **Working** | the reference library |
| Image upload (`upload_images.py`), bundle upload (`make_bundle.py --upload`) | **Disabled** | ids stay placeholders |
| Screen recording / playing in Studio (`record.py`, runtime) | **Unsupported** | needs Studio and Windows; never claim a cutscene was played |
| Voronoi destruction (`fracture/`) | **Unsupported** | needs Blender |

## Quick start

```bash
SK=/mnt/skills/user/roblox-cutscene; OUT=/mnt/user-data/outputs/roblox/cutscene; mkdir -p $OUT
python3 $SK/scripts/new_project.py $OUT/MyCutscene --name "My Cutscene"
cd $OUT/MyCutscene && python3 design/storyboard/panels.py            # edit panels.py first; writes svg/
python3 $SK/scripts/storyboard/render.py design/storyboard           # PNG panels + sheet.png (needs Chromium; SVGs exist without it)
python3 $SK/scripts/faces.py faces/spec.json faces/out               # face decals
python3 $SK/scripts/make_lines.py lines                              # speed-line textures
python3 $SK/scripts/mobile_luau_check.py runtime
```

## Workflow

1. Brief: the story beat, the value change per beat, the characters, the length (a cutscene earns about 8 to 25 s).
2. Write `design/cutscene.md`, then the shot list (size, angle, lens, move, cut-on-action, 180 line) per `references/shot-grammar.md`.
3. Storyboard first (`panels.py` then `render.py`), look at the sheet, fix, only then write the timeline in `build/timeline.py`.
4. Emit the Luau data module; syntax-check it; hand off storyboard, timeline, faces and lines with manual install notes. State "not played in Studio".

Full original method: `$SK/references/original-skill-instructions.md`; engine notes `references/engine.md`; traps `references/traps.md`.
