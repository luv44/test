# Engine selection

| Concept | Engine | Optional libs | Why |
|---|---|---|---|
| 2D puzzle, match-3, runner, arcade, card, platformer, idle | **Phaser 3** | none | 1.2 MB raw / 0.31 MB gzip, works in both targets already |
| 2D with stacking/joints | Phaser **Matter** | none | built in |
| 2D with enemies that chase | Phaser + grid A* / steering | none | no navmesh needed |
| 3D rigid bodies (stacking, vehicles, destruction) | Three.js (OpenGame template) | **Jolt** (`--physics`) | real 3D simulation; +0.93 MB gzip, lazy |
| 3D agents navigating levels | Three.js | **Recast** (`--nav`) | navmesh; +0.22 MB gzip, lazy |
| Networked multiplayer | out of scope | | Playables builds are self-contained |

Rules of thumb
- Prefer the smallest engine that works. Bundle size matters for load time on phones and for YouTube limits.
- Jolt/Recast are justified only by a concrete need ("stack 30 crates", "40 zombies path around walls"), never "in case".
- OpenGame templates (`opengame/templates/games/*`, 475 in the catalog) are HTML5/Three.js sources: use them as references. Many are not original IP; do not ship copies.
- The automated dual-target scaffold (`playables-workflow/new-game.sh`) is Phaser/Vite. For 3D, copy `templates/phaser-dual-target-overlay/vite/config.mjs` into the 3D project to get the same `--mode web|youtube` split.
