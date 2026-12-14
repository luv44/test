name: create-roblox-game
title: Create a Roblox game, planning and code (mobile edition)
description: Front door for Roblox game development in the Claude.ai sandbox: turn a genre into a game contract (design/game.json), a project scaffold, stage briefs and a stage-by-stage build plan, then drive the sibling skills (code, UI, map, animation, cutscene, feasibility, liveops) for the parts that work here. Studio assembly, playtesting, asset upload and publishing are disabled; the user does those by hand from your hand-off files. Use to start or plan a Roblox game build.
===
## What works here, what does not

| Capability | Status | Notes |
|---|---|---|
| Game contract + workspace (`new_game.py`, `validate.py`) | **Working, tested** | `new_game.py` calls the sibling `roblox-code` skill: install both |
| Config from the contract (`gen_config.py`) | **Working, tested** | `design/game.json` config to `GameConfig.luau` |
| Section-by-section build with handoffs (`section.py`) | **Working as planning/handoff files** | one section per conversation suits mobile |
| Stage guidance (research, plan, code, UI, map, animation, sound, playtest) | **Working** | `references/` |
| Orchestration of the sibling skills | **Working** | see the stage table below |
| `verify_wired.py` | **Partly** | static pass runs; the Studio probe it emits must be run and pasted back by the user |
| Studio MCP, push to Studio, reload, attributes, place state, sync check, frame capture, MCP recovery, live market stats | **Disabled** | stubs that exit 3 |
| Asset upload, publishing, place saving | **Disabled** | the user does this by hand; see `references/publish-checklist.md` as their checklist |
| Playtest | **Unsupported** | cannot be done here; write the playtest checklist for the user instead |

## Stage table (what to do in this edition)

| Stage | Do | Skill |
|---|---|---|
| 1 Research and plan | web-search evidence (cited), feasibility score, write `design/game.json` | `roblox-market-research`, `game-feasibility` |
| 2 Code | scaffold and write Luau, syntax-check | `roblox-code` |
| 3 World | map spec, proof, plan PNG, export file | `roblox-map` |
| 4 UI | specs, mockups, Luau builders | `roblox-ui` |
| 5 Animation / cutscene | specs and storyboards, Luau data | `roblox-animation`, `roblox-cutscene` |
| 6 Hand-off | one document listing every file, how to import it, what was NOT tested, the user's playtest and publish checklist | this skill |
| Liveops | funnels, shop gate, feedback box | `roblox-liveops` |

3D models, VFX, sound-by-id and AI texturing are not part of this edition: specify them in `design/` as briefs (what, where, size budget, a search term to find a
free Creator Store item) and mark them "to be sourced by the user".

## Quick start

```bash
SK=/mnt/skills/user/create-roblox-game; OUT=/mnt/user-data/outputs/roblox; mkdir -p $OUT
python3 $SK/scripts/new_game.py "Coin Dash" --dir $OUT/CoinDash       # scaffold + design/game.json (full of TODOs) + BUILD.md
python3 $SK/scripts/validate.py --dir $OUT/CoinDash                   # fails while TODOs remain: that is the gate
python3 $SK/scripts/gen_config.py --dir $OUT/CoinDash                 # after the config block is filled
```

Mobile advice: run one stage per message, write `OUT/<game>/HANDOFF.md` at the end of each (decisions, files, open questions), and re-read it at the start of the next.

Full original pipeline (long; read only the stage you are on): `$SK/references/original-skill-instructions.md`, `references/pipeline.md`, `references/game-plan.md`.
