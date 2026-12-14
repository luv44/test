# Compatibility matrix: 18 skills and 7 agents

"Packaged" means a ZIP is provided. Status words follow the verification report: **working** = exercised and passed; **partial** = some features work, some are unsupported or disabled; **brief-only** = produces a plan or specification, no assets.

## Skills

| Original skill | Packaged as | Result | Working here | Unsupported / disabled (why) |
|---|---|---|---|---|
| create-roblox-game | `create-roblox-game.zip` | partial | contract + workspace, contract gate, config generator, section handoffs, stage guidance | Studio MCP/push/reload/sync/attributes/capture/recovery, live market stats, preflight probe (disabled); playtest and publish (user, by hand) |
| roblox-code | `roblox-code.zip` | partial | scaffold, Luau syntax check (new), ambiguous-call and placement gates, JSON-to-Luau, snippets | `check.py` toolchain gates (needs Rojo, Wally, Lune, Selene, StyLua: absent), `check_types.py` (network, disabled) |
| roblox-animation | `roblox-animation.zip` | partial (specs) | FK spec method, spec to Luau builder | Blender render/axis proof/clip tools (need `bpy`), upload (disabled) |
| roblox-ui | `roblox-ui.zip` | working (partial) | spec to PNG + model.json + Luau, verify gates, settings page, nine-slice, glyphs (scipy) | AI icon generation, upload, Studio preview (disabled); `icon_cutout.py` (needs OpenCV) |
| roblox-map | `roblox-map.zip` | working (partial) | proof, plan PNG, Luau/rbxmx export, lighting, terrain data (scipy) | serving to Studio, uploads (disabled) |
| roblox-cutscene | `roblox-cutscene.zip` | working (partial) | scaffold, storyboard (SVG; PNG with Chromium), timeline DSL, faces, speed lines, bundle (no upload) | image/bundle upload (disabled), Studio recording (Windows + Studio), Voronoi destruction (Blender) |
| game-feasibility | `game-feasibility.zip` | working | rubric method, scorecard arithmetic | live numbers only via cited web search or pasted data |
| roblox-game-ideas | `roblox-game-ideas.zip` | partial (method) | idea method and rules | live chart/Steam/meme scans (disabled); web search or pasted data instead |
| roblox-market-research | `roblox-market-research.zip` | partial (method) | method, life-cycle and mutation analysers on assembled JSON | live scanner (disabled) |
| roblox-liveops | `roblox-liveops.zip` | partial | contract init/validate/gen/install, Luau templates, shop-gate policy, offline feedback report | pace simulator (needs Lune), mailbox pull (disabled), analytics (disabled) |
| roblox-game-health | `roblox-game-health.zip` | partial | benchmarks and rating from numbers the user supplies | analytics collection, saves reader, key helper (disabled) |
| roblox-build-orchestrator | `roblox-build-orchestrator.zip` | working | run ledger, seven adapted agent workflows, manifests | parallel agents (not assumed); workflows 5-7 are brief-only |
| roblox-3d-model | not packaged | unsupported | none tested | 29 of its 48 Python scripts import Blender (`bpy`/`bmesh`) and its method is Blender-first; the remaining scripts were not tested individually and it was judged not worth packaging without Blender (Kaggle scripts only print a refusal). The mesh workflow produces a brief instead |
| roblox-texture-gen | not packaged | unsupported | none | consists only of Studio MCP calls (`generate_texture`, `generate_material`, `upload_image`); its own text says it was never run end to end |
| roblox-vfx | not packaged | unsupported | (self-tests `verify_vfx` 10/10 and `assemble_kit` 7/7 pass on the original, but the skill depends on a generated ~250 MB texture library, a browser simulator and Blender) | the VFX workflow produces a design sheet instead |
| roblox-sfx | not packaged | unsupported | none | finds sounds through Roblox endpoints (network) and proves them inside Studio; `pick.py`/`emit_bank.py` need Studio measurements. The SFX workflow produces a cue sheet instead |
| obsidian-brain | not packaged | n/a | none | a persistent local note vault; a Claude.ai skill container is not persistent (use Claude's own memory / Projects) |
| roblox-skills-setup | not packaged | n/a | none | sets up a desktop machine (Rojo, Blender, Studio MCP, API key variable names, LOCAL.md files); nothing to set up in the cloud |

## Agents

| Original agent | Adapted as | Result |
|---|---|---|
| roblox-market-scout | `workflows/01-market-scout.md` | working, evidence-limited (web search or pasted data only) |
| roblox-asset-map | `workflows/02-map.md` | working (every command named exists and was run) |
| roblox-asset-ui | `workflows/03-ui.md` | working (icons are placeholders or local glyphs) |
| roblox-asset-anim | `workflows/04-animation.md` | specs only (nothing rendered or uploaded) |
| roblox-asset-mesh | `workflows/05-mesh-brief.md` | brief only |
| roblox-asset-vfx | `workflows/06-vfx-brief.md` | brief only |
| roblox-asset-sfx | `workflows/07-sfx-cue-sheet.md` | brief only |

Coordination: `workflows/00-coordination.md` (order, single-writer rule, manifest schema, ledger). The original agent files are kept unmodified in `references/original-agents/`.
