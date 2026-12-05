# Production Plan

Legend: **DONE** = written and verified as stated, **WRITTEN** = code exists but unverified in Godot, **PLANNED** = design only.

## Pillars
1. Fast, satisfying movement between skyscrapers is the game. Missions are built from traversal, not around it.
2. Every mission has a distinct objective or mechanic. No fetch-quest padding or collectible chores.
3. Fits a 4 GB NVIDIA laptop GPU / 16 GB RAM: 1080p target 60 FPS, Forward+ with modest shadows, no heavy GI.

## Original setting and cast (PLANNED, nothing below is implemented)
- **Meridian Reach**: a vertical city on the Halden Gorge, divided by elevation. Districts (PLANNED): *Spindle Heights* (financial core, tallest towers; **WRITTEN as the Stage 1 test city**), *Cinder Row* (industrial, chimneys, rail), *Glasswharf* (waterfront, cranes), *Lantern Quarter* (dense old town, low roofs, washing lines), *Highline* (elevated park and rail), *Skyfarm Terraces* (rooftop agriculture on the cliff face).
- **Skein / Mara Quill**: rooftop courier turned hero. Rig: the **Threadline** (a tensile filament launcher). Costume: navy suit, amber visor and chest mark (placeholder blockout exists).
- **Villains (PLANNED)**: *The Assessor* (Cassian Mourne, a debt magnate who "audits" districts into collapse), *The Ledger* (enforcer crew), *Kiln* (pyro-demolitions mini-boss), *Halcyon Cell* (rogue drone engineers), *Vesper* (grapple-hunter rival, boss 2).
- **Three acts (PLANNED)**: I *Courier* (learn the rig, Mourne's buyouts start), II *Audit* (districts fall under Ledger control, mentor betrayal), III *Collapse* (Mourne's tower, final confrontation, playable ending).

## Stages
| Stage | Scope | Status |
|---|---|---|
| 1 Traversal | controller, Threadline swing, wall run, climb, camera, rooftop gate runs | **WRITTEN**, logic verified in Python only |
| 2 City | 6 districts, landmarks, streaming, weather, day/night | PLANNED (Stage 1 test city only: 313 boxes, 1 district) |
| 3 Combat | combos, dodge, counter, enemies, bosses | PLANNED |
| 4 Living world | pedestrians, traffic, incidents | PLANNED |
| 5 Campaign | 20-30 main, 25-40 side missions | PLANNED (0 implemented) |
| 6 Progression | upgrades, challenges, post-story | PLANNED |
| 7 Player features | map, save/load, menus, settings, rebinding, controller | PARTIAL: input registered in code (WRITTEN); rest PLANNED |
| 8 Art & animation | original art pass, animation, VFX, audio | PLANNED (all current art is placeholder) |
| 9 Release | full playthrough, Windows export | PLANNED |

## Performance budget (targets, not measurements)
60 FPS @1080p on a 4 GB NVIDIA GPU. <= 1500 draw calls, directional shadow 2 splits to 220 m, FXAA, no SDFGI/SSR/volumetrics. Stage 1 city: 313 building meshes + 313 box colliders (about 330 draw calls before culling). **No frame times have been measured; no Godot has been available.**

## Play-time honesty
No duration claim is made. Playable content so far: a traversal sandbox and 3 gate runs. Play-time will be reported from actual playthrough logs once missions exist.
