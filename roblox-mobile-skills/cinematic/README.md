# "The Puppy in the Rain" — cinematic Roblox-style storytelling sample

A 20-second, 1080 × 1920, 30 FPS vertical short rendered in **real 3D (Blender Cycles)** and assembled with **FFmpeg**.
It is rendered frame by frame from an editable Blender scene — not storyboard images, slides or Luau specs.

**Scene:** a young Roblox-style character (Milo) walks down a rainy night street, notices an abandoned puppy shivering in a
cardboard box under a warm street lamp, kneels, and gently picks it up. Rain, wet asphalt, warm lamp light against a teal rim,
depth of field, rack focus, hand-held camera drift, face-decal expressions, IK-placed hands.

| Shot | Frames | Camera |
|---|---|---|
| S1 | 0–89 | low wide establishing, slow push-in, Milo enters frame |
| S2 | 90–179 | tracking medium alongside the walk, 50 mm |
| S3 | 180–239 | close-up of the face: curious → surprised → worried (85 mm, f/1.8) |
| S4 | 240–299 | puppy close-up, rack focus from rain/box edge onto the eyes |
| S5 | 300–419 | low orbit as Milo steps in and kneels |
| S6 | 420–499 | hands scoop the puppy, camera rises with the lift |
| S7 | 500–599 | push-in on the tender smile, puppy held at his chest, fade out |

## What is in this folder
| Path | What |
|---|---|
| `out/puppy_in_the_rain.mp4` | final video (H.264, yuv420p, 1080×1920, 30 fps, 20 s, synthesized rain + pad audio) |
| `out/puppy_in_the_rain.blend` | editable Blender project (rig, animation, cameras, lights, rain) |
| `scripts/` | everything that builds the scene (`build_scene.py` is the entry point) |
| `faces/` | face decals made with the packaged `roblox-cutscene/scripts/faces.py` (`spec.json`, `out/*.png`) |
| `storyboard/` | 6-panel storyboard made with the packaged `storyboard` sketch/render scripts (planning only, not the video) |

## What was reused from the original skills package
* `faces.py` → the seven expression decals (neutral, blink, curious, surprised, worried, tender, joy) cross-faded on the face plane.
* storyboard `sketch.py` + `render.py` → the planning storyboard.
* The **keyframe schema** of `roblox-animation` (`{"fps","keyframes":[{"t","ease","bones":{BONE:{"rot","loc"}}}]}`) and its **bone names**
  (ROOT, TORSO, UpTorso, HEAD, FK_UpperArm.R/L, FK_LowerArm, FK_Hand, FK_UpperLeg, FK_LowerLeg, FK_Foot): `scripts/acting.py::play_spec`
  plays that schema onto the rig (with one extension, a per-key `world` position/yaw).
* The cutscene shot grammar (wide → tracking → close-up → insert → push-in) informed the seven-shot plan.

## What was NOT possible with the original package, and what was done instead
* The original `anim_render.py` needs a community R15 `.blend` with FK/IK control bones, which the package does not ship. I wrote a
  procedural R15-style character and armature (`scripts/character.py`) that uses the same bone names. It is **Roblox-style**, built
  from beveled blocks — not an official Roblox avatar mesh and not a Roblox Studio export.
* **Roblox Studio was not used or tested.** Nothing here is a Luau animation; the deliverable is a rendered video.
* **EEVEE is unavailable** in the headless cloud sandbox (no GL/Vulkan), so everything is rendered with **Cycles on CPU**.
  CPU time is the reason for the low sample count (4 spp + OpenImageDenoise FAST + film grain); see "Quality notes" below.
* Audio is synthesized with FFmpeg (filtered noise + sine pad). No external music/SFX assets or paid APIs were used.

## Rebuild / re-render locally (Windows, macOS or Linux)
Requirements: Blender 4.5 LTS or newer (tested with the `bpy` 5.3.1 module), FFmpeg on PATH.
```bat
:: 1. build the scene and render PNG frames (Cycles). On a GPU machine, add --samples 64 for clean frames.
blender -b -P scripts\build_scene.py -- --out out --res 1080x1920 --samples 32 --frames 0-599
:: 2. assemble the final MP4
python scripts\assemble.py out\frames out\puppy_in_the_rain.mp4
```
* Only build + save the .blend (no render): `blender -b -P scripts\build_scene.py -- --out out`
* Preview stills: `... --res 540x960 --samples 8 --stills 60,205,470`
* In the Blender UI: open `puppy_in_the_rain.blend`, set the render device to GPU (Preferences → System → Cycles) if you have one.
* Linux/macOS with pip: `pip install bpy` then `python scripts/build_scene.py --out out ...` (same arguments without `--`).
* Frames render deterministically (rain is a function of the frame number), so you can split `--frames` ranges across machines.

## Licence check (commercial client work)
`LICENSE.txt` of the source package (SyphoDev free licence) says you may use the skills "and anything you make with them, in
your own projects, including commercial Roblox games", may change them for your own use, and may not sell the skills or a
modified copy or put them in a paid bundle.
* It **explicitly permits commercial use of what you make** in your own projects. It does **not explicitly mention client or
  commissioned video work**; paid animation for a studio is a reasonable reading but not spelled out. If this is for a paid
  position, get the author's written confirmation (SyphoDev) before relying on it.
* The 3D character, puppy, street, lighting and camera code in this folder is newly written; only the face generator and the
  keyframe schema come from the package. Do not redistribute the skill scripts as a product.
* Separate from this licence: Roblox's own terms for use of Roblox IP/avatars, and whatever Melto Studios requires
  (asset provenance, originality, delivery format). This sample uses no Roblox assets and no third-party models or textures.
* Fonts used by the face generator are under SIL OFL 1.1 (package `THIRD_PARTY_NOTICES.txt`).
