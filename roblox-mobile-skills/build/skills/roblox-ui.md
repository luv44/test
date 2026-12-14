name: roblox-ui
title: Roblox UI generation (mobile edition)
description: Generate Roblox GUI (HUDs, shops, inventories, quest lists, settings pages) from a JSON spec in the Claude.ai sandbox. One spec produces a PNG mockup, a Rojo .model.json and a paste-ready Luau builder, with checks for layout, text fit, touch sizes and gamepad support, plus locally drawn vector icons. No icon uploads, no Studio. Use when the user wants a Roblox menu, HUD, shop UI or mockup.
===
## What works here, what does not

| Capability | Status | Notes |
|---|---|---|
| Spec to PNG + `.model.json` + Luau (`ui_build.py`) | **Working, tested** | from one resolved tree |
| Layout / text / touch checks (`verify_ui.py`, `verify_gestalt.py`, `verify_*`) | **Working, tested** | run before showing the PNG |
| Settings page spec (`settings_page.py`) | **Working, tested** | |
| Nine-slice frames (`nineslice.py`) | **Working, tested** | Pillow only |
| Glyph icons (`glyphs.py`) | **Working, tested; needs scipy** | drawn locally; if scipy is missing say so and use text/placeholder icons |
| Icon cut-out of generated art (`icon_cutout.py`) | **Unsupported** | needs OpenCV (`cv2`), absent in the test container; also only useful after AI icon generation, which is disabled |
| Other helper scripts (`badges.py`, `patterns.py`, `photo_cutout.py`, `ascii_sprites.py`, extra `verify_*`) | **Present, not individually tested** | they pass `--help`/import in the sweep; treat results as unverified |
| AI icon generation (`gen_icons_cf.py`, Kaggle) | **Disabled** | no external accounts; use glyphs or ask the user for their own PNGs |
| Icon upload and id wiring (`upload_icons.py`) | **Disabled** | icons stay `rbxassetid://0` placeholders until the user uploads by hand |
| Studio preview/photo (`studio_preview.py`, `studio_photo.py`) | **Disabled** | needs Studio |
| Running the Luau / `.model.json` in Studio | **Untested here** | manual import (Rojo or paste) |

## Quick start

```bash
SK=/mnt/skills/user/roblox-ui; OUT=/mnt/user-data/outputs/roblox/ui; mkdir -p $OUT
python3 $SK/scripts/ui_build.py $SK/examples/coin_hud.json --out $OUT/build     # PNG + .model.json + .lua
python3 $SK/scripts/verify_ui.py $SK/examples/coin_hud.json                     # layout, text fit, touch sizes
python3 $SK/scripts/verify_gestalt.py $SK/examples/coin_hud.json
python3 $SK/scripts/settings_page.py --out $OUT/settings.json                   # a ready settings spec
python3 $SK/scripts/glyphs.py --out $OUT/icons --size 256                       # local vector icons
python3 $SK/scripts/mobile_luau_check.py $OUT/build/CoinHud.lua
```

## Workflow

1. Gather the screens the game needs and the device targets (phone first, then tablet and console/gamepad).
2. Write one JSON spec per screen (copy `examples/coin_hud.json`; field reference in `references/`). Build, then run the `verify_*` gates
   and work from their text; look at the PNG once at the end.
3. Icons: use `glyphs.py` output or leave `rbxassetid://0 -- TODO(user)` placeholders; never invent ids.
4. Hand off the `.model.json`, the Luau builder, the PNG and the verify output, plus the manual import steps. State "not opened in Studio".

Full original method: `$SK/references/original-skill-instructions.md`.
