# Workflow 02: map (was agent `roblox-asset-map`)

Purpose: produce a level that is provably playable, as files. Skill: `roblox-map`. Never touches Studio.

Needs: `$G/design/map.json` (or a spec you write from the brief; copy a shipped one). Pass the spec as a PATH.

Steps (all commands verified in this edition)
1. `python3 $MAP/scripts/prove.py $G/design/map.json --json $G/work/map/report.json` (exit 0 PASS, 1 WARN or FAIL: read the checks).
2. `python3 $MAP/scripts/plan.py $G/design/map.json --prove -o $G/work/map/plan.png`, then LOOK at the PNG.
3. Arena or greybox: `python3 $MAP/scripts/emit.py $G/design/map.json --rbxmx $G/work/map/Map.rbxmx` (and `--lua` for a small map). Terrain or islands: `python3 $MAP/scripts/build_map.py $G/design/map.json --out $G/work/map` (writes plan and terrain data).
4. `python3 $MAP/scripts/lighting.py stylised_day -o $G/work/map/lighting.lua` (golden_hour is for thumbnails).
5. `python3 $MAP/scripts/mobile_luau_check.py $G/work/map/*.lua`.
Done when the report says PASS. UNVERIFIABLE is not a pass. If it fails, say which check and why; do not re-run until it passes.

Traps (from the original): nothing may sit at exactly y=0; read emitted heights; a boundary is a scenery ring plus an invisible wall; dressing must not rename or move parts the game finds by name.
Manifest `user_must_do`: import `Map.rbxmx` (Insert from File), run `lighting.lua`, set every `BlockoutLabel.Enabled = false`, run a spawn test. Mark all of it untested in Studio.
Not available: serving to Studio, mesh/decal upload, blockout reference scripts that the original agent named but the pack never shipped.
