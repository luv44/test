# Handoff (Session 1)

## State
Stage 1 (traversal) is **written, not executed**. Project root: `skyward/` inside the repo (the repo root is an unrelated licensed Blizmatt video-skill workspace; do not edit it).
Branch: `ccr-5de9d850-rosrbd`.

## What was verified (exactly)
- `python3 -I skyward/tools/verify_logic.py` -> ALL PASS. It is a **Python mirror** of `swing_math.gd` and `city_layout.gd` (not the GDScript itself):
  - Pendulum: taut-rope energy gain <= 0.13% of g*L at 60/120/144 Hz, stretch < 0.02 m; attach yank bounded (0.2 g*L, 24.9 m/s peak); pump adds energy; 62 m/s cap; slack rope = free fall.
  - City: 313 buildings, no overlaps, 56 distinct heights, spawn on a roof (chosen by anchor coverage).
  - Anchor availability in free air (random aim / any of 8 headings): y 2-10 m 80% / 83%, 10-30 m 86% / 93%, 30-60 m 59% / 83%, 60-100 m 40% / 54%. The test thresholds are **regression floors set just under these measured baselines**, not design targets. Coverage falls with altitude because there are few taller roofs to tether to.
  - Anchors are always above (>= 5 m) and ahead (cone), have box line of sight, and a predicted arc clear of geometry.
  - **Swing-vs-building collision (600 swings toward the chosen pivot, 3 s, no release):** 2.5% hit geometry before the arc bottom, 5.7% hit anywhere. The *first design* (anchors exactly on roof edges) was 82% colliding in a first probe; that is what the advisor warned about, and it is why pivots are now pushed 4 m out over the street, with arc and line-of-sight filtering.
  - Gate runs: 3 routes (7-8 gates), no gate inside a building, start gates >= 25 m apart and >= 18 m from the spawn (before the fix all three shared one start gate sitting above the spawn, so two runs could never start).
- A real bug found by the sim and fixed: adding the corrective rope pull each step accumulated inward speed (attach became a 62 m/s launcher); the radial speed is now *set*.
- `check_godot_project.py skyward` -> 0 errors, 0 warnings, 11 files.
- Structural scan: tab indentation only, bracket balance, unique class names, no `:=` on min/max/clamp/abs/lerp or subscripts.

## NOT verified
Godot parse/run, `tests/run_tests.gd` (written, never executed), controller feel, performance (no frame times exist), export. The GDScript mirrors the Python but is a separate implementation, so the Python numbers are evidence for the design, not for the GDScript. The Python mirror has no capsule/`move_and_slide` collision response, no camera and no wall-run/climb.

## Next steps
1. Open in Godot 4.3+, import, F5. Fix parse/runtime errors.
2. Run `godot --headless --path skyward --script res://tests/run_tests.gd`.
3. Play-test Stage 1 (list in README and below); tune constants (player.gd exports, swing_math.gd consts; keep the Python mirror in sync).
4. Then Stage 2 (districts, streaming), etc.

## Stage 1 play-test list
Swing across a street from the spawn roof and keep momentum for 3+ swings without touching ground; release mid-arc for distance; reel with Shift to speed up; pump with WASD; wall run along a tower face then wall jump to the next tower; climb a tower with C and mantle onto the roof; fly through the three coloured gate runs; check the camera at 40+ m/s, near walls, and when swinging past towers; try with a gamepad.

## Resume prompt
> Resume the Skyward project in `skyward/` on branch `ccr-5de9d850-rosrbd`. Read `skyward/docs/HANDOFF.md`, `CHECKLIST.md` and `KNOWN_ISSUES.md`. Here is the Godot output from running the project and `tests/run_tests.gd`: [paste]. Fix any errors, tune Stage 1 using my play-test notes: [paste], keep `tools/verify_logic.py` in sync, then continue with Stage 2 per `PRODUCTION_PLAN.md`. Use the Awesome GameDev router, consult the Opus advisor for architecture/performance/final review, and report only what you actually ran.
