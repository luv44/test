# Compositing the real bottle (fallback when Flow cannot hold the label)

Needs: Python 3 with Pillow and numpy, and FFmpeg. Nothing is installed or downloaded by these scripts, and nothing
talks to the internet. The bottle in the final video is your photograph's own pixels, so shape, cap, label and text
cannot drift.

Why plates are locked off: a flat cutout has no depth, so a camera move inside the plate would make the bottle slide.
Generate the plates with NO camera movement and add the camera move here, to the finished composite.

## Steps

1. Photographs: `ref-front.jpg` and `ref-angled.jpg` (plain white or light-grey background, whole bottle, 2000 px or more).
   Register them for the skill gate: `product_reference.py register --file ref-front.jpg --role front --product "The Ordinary Niacinamide 10% + Zinc 1%" --attest-authentic` (and again for `angled`). Only register real photos.
2. Cutouts:
   `python3 cutout.py --photo ref-front.jpg --out bottle-front.png`
   `python3 cutout.py --photo ref-angled.jpg --out bottle-angled.png`
   Open each PNG on a dark background. Clear glass is the hard case: if the bottle is hollow or ragged, cut it out in an editor or a background remover, save a transparent PNG, and use that file instead.
3. Plates (Flow, bottle-free): K3P image, then the Plate 3 and Plate 4 videos from `corrected-prompts.md`. Save as `scene3-plate.mp4` and `scene4-plate.mp4`.
4. Composite:
   `python3 composite.py --plate scene3-plate.mp4 --config scene3.json --out scene3-final.mp4`
   `python3 composite.py --plate scene4-plate.mp4 --config scene4.json --out scene4-final.mp4`
   Tune `anchor` (where the base sits), `height_frac`, `tone.gain` (brightness of the bottle against the dark scene) and the `camera` keys in the JSON. The configs are starting points, not tested on your photos.
5. Assemble: put the two kept Flow clips and your two composites in `timeline.json` and run
   `python3 assemble.py --timeline timeline.json --out ad-15s.mp4`
   The Flow clips are 8 s each; the timeline retimes them (speed 2.0) to fit 3 s and 4 s. Adjust `ss`, `to` and `speed` until the total is 15 s.
6. Add voice-over, text, sound effects and music in your editor.

## Limits (read these)

- Scene 4 cannot really rotate a flat photo. The config dissolves from the angled photo to the front photo instead. Do not fake an orbit.
- A bright studio photo can look pasted onto a dark scene. Use `tone.gain`, the reflection and the light sweep, and judge it by eye.
- The plate's serum pool must sit where the bottle's base is. K3P leaves the centre-left floor empty for that reason.
- Tested here only with a synthetic placeholder bottle (a plain rectangle labelled SYNTHETIC TEST), never with the real product.
