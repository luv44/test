# Workflow 04: animation specifications (was agent `roblox-asset-anim`)

Purpose: author R15 animations as specs and convert them to a Luau builder. Skill: `roblox-animation`. Nothing can be rendered here.

Per clip
1. Write `_intent` first (one sentence), choose the priority (Core / Idle / Movement / Action) and write it in the spec and manifest.
2. Author in FK (copy `example-fk-*.json`), keep angles inside the ranges in `references/pose-recipes.md`, markers only on authored keyframe times, `pose_only` for the joints the clip may touch.
3. Convert all clips: `python3 $ANIM/scripts/to_roblox.py clip1.json clip2.json --no-verify > $G/work/anim/build_sequences.lua`; `mobile_luau_check.py` on it.

Manifest: clips, priority, loop, duration, markers, `user_must_do` (paste the builder in Studio, preview in the Animation Editor, publish each animation, put the ids in the game), `untested`: "never rendered, never seen playing, axis map not proven".
Not available: Blender renders and the axis proof, upload (`upload_animation.py`), group upload.
