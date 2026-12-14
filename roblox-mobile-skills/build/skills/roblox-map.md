name: roblox-map
title: Roblox maps, levels and arenas (mobile edition)
description: Design Roblox maps, levels and arenas from a JSON spec and prove they are playable (reachability, falls, sightlines, budgets) in the Claude.ai sandbox. Produces an annotated plan PNG, a verification report, a paste-ready Luau builder or an .rbxmx file, terrain heightmaps and lighting scripts for the user to import by hand. Use for greybox arenas, obstacle courses, islands, terrain layout and map playability checks. No Studio, no uploads.
===
## What works here, what does not

| Capability | Status | Notes |
|---|---|---|
| Spec to playability proof (`prove.py`) | **Working, tested** | PASS/WARN/FAIL per check; WARN exits 1 |
| Annotated plan PNG (`plan.py`) | **Working, tested** | needs numpy + Pillow only |
| Luau builder / `.rbxmx` export (`emit.py`) | **Working, tested as files** | Syntax-checked only. Importing into Studio is manual and untested here |
| Terrain heightmap + plan (`build_map.py` on a terrain spec), terrain self-test | **Working, tested; needs scipy** | output goes to `OUT`, never into `SK`; building the terrain in Studio is manual and untested |
| Prover self-tests (`verify_map.py`, `checks_terrain.py --selftest`) | **Working, tested** | |
| Lighting presets (`lighting.py`) | **Working as text** | emits Luau for the user to run |
| Serving a map to Studio (`serve_map.py`, `--serve`, `capture_receiver.py`) | **Disabled** | needs Studio; manual import instead |
| Uploading decals/meshes for the map | **Disabled** | placeholders only |

## Quick start

```bash
SK=/mnt/skills/user/roblox-map; OUT=/mnt/user-data/outputs/roblox/map; mkdir -p $OUT
python3 $SK/scripts/prove.py minimal                      # smallest valid spec; copy it for your own
python3 $SK/scripts/prove.py $OUT/my_map.json             # prove YOUR spec (always pass a path)
python3 $SK/scripts/plan.py $OUT/my_map.json --prove -o $OUT/plan.png
python3 $SK/scripts/emit.py $OUT/my_map.json --lua $OUT/build.lua      # small maps: paste into Studio's command bar
python3 $SK/scripts/emit.py $OUT/my_map.json --rbxmx $OUT/Map.rbxmx    # larger maps: Studio > Insert from File
python3 $SK/scripts/build_map.py $SK/specs/meadow_island.json --out $OUT/meadow   # prove + plan + terrain data (terrain needs scipy: check with mobile_env_check.py)
python3 $SK/scripts/lighting.py stylised_day -o $OUT/lighting.lua
python3 $SK/scripts/mobile_luau_check.py $OUT/build.lua  # syntax check of generated Luau
```

Specs shipped in `$SK/specs/`: `minimal`, `duel_arena`, `meadow_island`, `sky_citadel`. A bare name resolves there; your own spec is a path.

## Workflow

1. Get the brief (genre, player count, movement kit, scale). Copy `minimal.json` or the closest shipped spec and edit it.
2. `prove.py` first, `plan.py --prove` second, then LOOK at the PNG. Fix FAIL checks in the spec; never loosen a check to pass.
   An asymmetric result on symmetric geometry is a bug to report.
3. Export with `emit.py`. Heights are emitted lifted off y=0; read the emitted heights, not the spec's.
4. Hand off: the `.lua` or `.rbxmx`, `plan.png`, the prover report, and the manual import steps. State "not opened in Studio".

Full original method, spec fields and every check: `$SK/references/original-skill-instructions.md` (read the sections you need, then apply the rules above).
The original *agent* definitions name map scripts that are not in the pack (for example `dress_line.py`, `prove_road.py`, `check_contract.py`); do not invent them.
