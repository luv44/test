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
- Tether pivots hang 4 m out over the street from the roof edge (so arcs clear the face). The line ends at an orb in the air at that pivot, not on the roof edge itself. Stage 8 should add a visible gantry/anchor prop there.
- `CityLayout.spawn_position()` runs about 25 candidates x 4 anchor searches at startup (brute force); may add a noticeable load hitch in GDScript. Cache the result if it does.
- Anchor search is brute force over all 313 boxes, refreshed at 30 Hz; expect to move it to a spatial grid for the multi-district city (Stage 2).
- Anchors exist only as rooftop box edges; no lamp posts, cranes, etc. Anchor availability falls with altitude (any-heading coverage 54% at 60-100 m in the Python model; few taller roofs).

## Design limits (intended for later stages)
No enemies, missions, save, menus, audio, animation. Test city is one district of plain boxes.
