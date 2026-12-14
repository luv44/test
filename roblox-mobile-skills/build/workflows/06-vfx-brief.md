# Workflow 06: VFX brief (was agent `roblox-asset-vfx`) - BRIEF ONLY

The original authored effects in a browser simulator with a generated texture library and Blender meshes. None of that runs on mobile, so this workflow writes an **effect design sheet**, not a kit.

Steps
1. For each effect: trigger (who calls it, when), duration, layers (flash, core, trail, particles, shockwave, light), colour palette, camera shake/hit-stop pairing, performance note (particle counts small on mobile devices).
2. State the reference you used (a described moment from a game or a film, not a fabricated link).
3. Write `$G/work/vfx/effects.json` and `manifest.json` with `status: "design only"`; textures and meshes the effect needs are listed as `uploads_needed` for the user.
Not available: simulator, texture library, `critic_gate.py` runs on an effect JSON that does not exist here, Studio kit export. Do not claim an effect was built or looked at.
