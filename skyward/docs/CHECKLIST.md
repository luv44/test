# Progress Checklist (update every session)

Last updated: Session 1. `[x]` verified as noted, `[~]` written but unverified in Godot, `[ ]` not started.

## Stage 1: Traversal
- [~] project.godot, main scene, input registered by autoload (`Controls`)
- [~] Ground run/sprint, jump (variable height, coyote, buffer), air steering preserving momentum
- [~] Threadline: anchor ranking on rooftop edges, line-of-sight raycast, attach, swing, pump, reel, release boost
- [x] Swing maths: energy conservation, bounded attach yank, speed cap, slack = free fall (Python mirror, 60/120/144 Hz)
- [~] Wall run (+ wall jump), climb (+ kick-off, mantle)
- [~] Camera: smoothing, look-ahead, speed FOV/distance, ray collision, auto-recentre, gamepad look
- [~] 313-building test city, rooftop spawn, 3 gate-run challenges with medals
- [x] Anchor availability, arc/line-of-sight filtering and swing-vs-building collision rate on generated city (Python mirror; floors in HANDOFF)
- [x] Gate-run start gates separated from each other and the spawn; no gates inside buildings (Python mirror; was a bug, fixed)
- [ ] **Run in Godot and tune movement** (blocker: no Godot binary in authoring environment)
- [ ] Headless `tests/run_tests.gd` executed (written, not run)

## Stages 2-9
Not started. See PRODUCTION_PLAN.md.

## Verification log
- Session 1: `python3 -I tools/verify_logic.py` -> ALL PASS (see HANDOFF for the list). Opus advisor review caught: swings ending in the anchor building's face (82% -> 2.5% before arc bottom), unreachable gate runs, preview cost; all fixed. `check_godot_project.py` -> 0 errors, 0 warnings, 11 files. Structural grep checks (indentation, brackets, class names, risky `:=`) -> clean. **Not run:** Godot parse, scene run, GDScript tests, export, profiling.
