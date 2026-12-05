# Known Issues

## Blockers
1. **Nothing has been executed in Godot.** The authoring environment had no Godot binary (and downloads were blocked). Expect first-run parse errors or runtime errors; fix them first. Report with `godot --headless --path skyward --script res://tests/run_tests.gd` output and the editor's Output panel.

## Unverified risks (check first when you run it)
- `Quaternion(Vector3.UP, dir)` arc constructor and `Basis.looking_at` used for the tether line and gate rings.
- Wall-run / climb depend on `is_on_wall()` contacts; sticky forces (3 m/s and 2 m/s into the wall) may need tuning.
- Camera distance uses a single ray (no sphere cast); thin gaps may clip the near plane.
- Physics runs at 120 Hz with the camera in `_physics_process` (physics interpolation is not enabled); at 144 Hz displays mild judder is possible. Stage 8: enable `physics/common/physics_interpolation` and read interpolated transforms.
- Swing tuning is unplayed: pump accel 12, reel 14 m/s, ROPE_FRACTION 0.9, gravity 24. Python shows pumping reaches the 62 m/s cap within ~12 s; that is probably too generous.
- Gate medal par times are formula-based guesses.
- `best_times` for gate runs are not saved (Stage 7).
- Anchors exist only as rooftop box edges; no lamp posts, cranes, etc. Above ~60 m anchor availability falls to ~67% in the Python model (few taller roofs).

## Design limits (intended for later stages)
No enemies, missions, save, menus, audio, animation. Test city is one district of plain boxes.
