# Skyward: Meridian Reach

Original 3D open-city traversal game for Godot 4. You play **Skein** (Mara Quill), a former
rooftop courier whose experimental **Threadline** rig lets her swing between towers.
All names, designs, code and art here are original.

**Status: Stage 1 (traversal) written and logic-verified; NOT yet run in Godot.** See `docs/HANDOFF.md`.

## Open it
1. Install Godot **4.3 or newer** (standard, not .NET). Written against the 4.3+ API; tested on none yet.
2. Godot Project Manager -> Import -> select `skyward/project.godot`.
3. First open: let it import (it builds the `class_name` cache). Press **F5** to play.
4. If a parse error appears, paste it to Claude; see `docs/KNOWN_ISSUES.md`.

## Controls (keyboard + mouse)
| Action | Input |
|---|---|
| Move | W A S D |
| Look | Mouse |
| Jump (hold = higher, buffered, coyote time) | Space |
| Sprint / **reel in rope while swinging** | Shift |
| **Threadline** (hold; green orb = anchor ready) | Right mouse or E |
| Release swing + boost | Space while swinging, or let go of the tether button |
| Pump the swing | hold W/A/S/D while swinging |
| Wall run | In the air, hit a wall at speed >= 7 m/s while holding a direction. Space = wall jump |
| Climb | Hold C against a wall; W/S up/down, A/D sideways; Space kicks off; climb past the edge to mantle |
| Respawn at last roof | R (also automatic if you fall below the city) |
| Hide/show help | H |
| Free mouse | Esc (click to recapture) |

Gamepad: left stick move, right stick look, A jump, RT Threadline, L3 sprint/reel, X climb, Back respawn.

## Run the logic tests
- Anywhere with Python 3: `python3 -I skyward/tools/verify_logic.py` (mirror of the maths; this is what was run so far).
- With Godot: `godot --headless --path skyward --import` then
  `godot --headless --path skyward --script res://tests/run_tests.gd` (exit 0 = pass).
