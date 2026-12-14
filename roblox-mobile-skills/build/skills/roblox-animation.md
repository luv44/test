name: roblox-animation
title: Roblox animation specifications (mobile edition)
description: Author Roblox R15 and R6 animation specifications as JSON pose data (punch, kick, wave, emote, idle, walk, tool actions) and convert them into paste-ready Luau that builds KeyframeSequences, in the Claude.ai sandbox. Covers pose recipes, priorities, markers and loop rules. Blender rendering and animation upload are NOT available. Use to write or fix an animation spec or its Studio builder script.
===
## What works here, what does not

| Capability | Status | Notes |
|---|---|---|
| FK pose spec authoring (JSON, `_intent`, priority, markers) | **Working** | follow the example specs in `references/` |
| Spec to Luau KeyframeSequence builder (`to_roblox.py`) | **Working, tested as a file** | syntax-checked only; running it in Studio is manual and untested |
| Pose recipes, locomotion, readability and trap notes | **Working** | the reference library |
| Blender render / contact sheets / axis proof (`anim_render.py`, `rbx_axis_check.py`, `calibrate_rig.py`, ...) | **Unsupported** | Blender is not in the container; the scripts need `bpy` |
| R6 and GLB clip tools (`r6_clip.py`, `glb_clips.py`, `bone_clip.py`, `r15_export.py`) | **Unsupported** | need Blender and the upload route |
| Animation upload (`upload_animation.py`, `anim_group_upload.py`) | **Disabled** | no uploads; animations stay session-local until the user publishes them by hand |

Because nothing can be rendered, **say plainly that these animations are specifications that have not been seen playing**. Prefer
conservative angle ranges from `references/pose-recipes.md` and ask the user to preview in Studio's Animation Editor.

## Quick start

```bash
SK=/mnt/skills/user/roblox-animation; OUT=/mnt/user-data/outputs/roblox/anim; mkdir -p $OUT
cp $SK/references/example-fk-punch.json $OUT/punch.json          # edit the poses, keep the field names
python3 $SK/scripts/to_roblox.py $OUT/punch.json --no-verify > $OUT/build_sequences.lua
python3 $SK/scripts/mobile_luau_check.py $OUT/build_sequences.lua
```

Other shipped specs: `example-fk-wave.json`, `example-fk-roundhouse.json`, `example-uppercut.json`. Folder target:
`--folder ReplicatedStorage.MyGame.Animations`.

## Workflow

1. Write the `_intent` sentence first, choose the priority (Core/Idle/Movement/Action) and write it in the spec.
2. Author FK poses keyframe by keyframe; markers must land on authored keyframe times; list `pose_only` joints so the clip does not pin others.
3. Convert with `to_roblox.py`, run the Luau check, hand off the spec and the `.lua`.
4. Hand-off notes for the user: paste in Studio's command bar (or a Script), preview in the Animation Editor, then publish the animation themselves
   to get an `rbxassetid://` id. Never claim the axis map was proven (that proof needs Blender).

Full original method and traps: `$SK/references/original-skill-instructions.md` and `$SK/references/traps.md`.
