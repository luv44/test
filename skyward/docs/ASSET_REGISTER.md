# Asset Register

All assets are generated in code at runtime. Nothing is imported, downloaded or third-party. **No external licences apply.**

| Asset | Where | Source | Licence | Status |
|---|---|---|---|---|
| Hero "Skein" body (capsule, sphere, box visor/mark) | `scripts/player/player.gd` | Original, procedural primitives | Project-owned | **PLACEHOLDER** (Stage 8 replaces) |
| Threadline cylinder + anchor orb | `player.gd` | Original primitives | Project-owned | PLACEHOLDER |
| Building shader (wall colour + window grid + night glow) | `shaders/building.gdshader` | Original shader | Project-owned | Prototype look; Stage 8 art pass |
| City boxes, ground, block slabs, park green | `scripts/world/world.gd`, `scripts/core/city_layout.gd` | Original procedural layout | Project-owned | **PLACEHOLDER** blockout |
| Sky, fog, light | `world.gd` | Godot built-in ProceduralSkyMaterial | Godot MIT | Prototype |
| Gate rings | `scripts/world/challenges.gd` | Godot TorusMesh | Godot MIT | Prototype |
| Fonts | none (Godot default font) | Godot (Open Sans) | OFL/Apache-style via Godot | Default |
| Audio / music | none yet | n/a | n/a | **MISSING** |
| Animations | none yet (body only yaws/leans) | n/a | n/a | **MISSING** |

Rule: any future import must be added here with source URL, author, licence and the user's approval (the repo owner asked that nothing be downloaded without OK).
