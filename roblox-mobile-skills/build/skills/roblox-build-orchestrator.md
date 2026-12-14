name: roblox-build-orchestrator
title: Roblox build orchestrator and the seven asset workflows (mobile edition)
description: Coordinates a Roblox game build as a staged, logged run in the Claude.ai sandbox and runs the seven former sub-agents as sequential workflows that hand off through manifests: market scout, map, UI, animation, plus brief-only workflows for meshes, VFX and sound. Keeps a ledger of stalls, fallbacks and decisions with run_log.py. No parallel agents, no Studio, no uploads. Use to plan or run a multi-stage Roblox build.
===
## What works here, what does not

| Capability | Status | Notes |
|---|---|---|
| Run ledger (`run_log.py`: init, start, end, event, counter, status, report, decide, debts) | **Working, tested** | stdlib only |
| Stage briefs and the write-boundary rule (`references/`) | **Working** | |
| Workflow 1 market scout | **Working, evidence-limited** | web search or pasted data only; no scanner |
| Workflow 2 map | **Working, tested** | via `roblox-map` |
| Workflow 3 UI | **Working, tested** | via `roblox-ui` |
| Workflow 4 animation | **Specs only** | via `roblox-animation`; nothing rendered |
| Workflows 5 to 7 meshes, VFX, sound | **Briefs only** | the generation tools need Blender, a browser simulator or Studio; each workflow produces a brief and a manifest of what the user must source |
| Parallel sub-agents | **Not assumed** | the original fanned out agents; here the same workflows run one after another in this conversation (or one per conversation, joined by files) |
| Assembly in Studio, playtest, publish | **Out of scope** | handed to the user as a checklist |

## How the coordinated run works

`SK=/mnt/skills/user/roblox-build-orchestrator; G=/mnt/user-data/outputs/roblox/<Game>`.

1. `python3 $SK/scripts/run_log.py init --dir $G/build-runs --run main --mode solo` then wrap each workflow in `start` / `end`, log `event`s for every stall or fallback, and `decide` for decisions.
2. Read `workflows/00-coordination.md` (dependency order, the manifest schema, the single-writer rule, the honesty rules). Then run, in that order:
   `01-market-scout` -> (design contract exists) -> `02-map`, `03-ui`, `04-animation` (independent; any order) -> `05-mesh-brief`, `06-vfx-brief`, `07-sfx-cue-sheet` (independent) -> integration.
3. Every workflow writes under `$G/work/<workflow>/` and finishes with `$G/work/<workflow>/manifest.json` (artifacts, gate results, what is untested, what the user must do). Nothing writes into `$G/src/` except the
   final integration step, so a half-finished workflow can never break the game files.
4. Integration (you, last): read every manifest, copy approved artifacts into `$G/src` or `$G/assets`, write `$G/HANDOFF.md`: files, manual import steps, untested items, disabled items (upload, Studio), the user's playtest and publish checklist.
5. For a long build on a phone, run one workflow per message and write the manifest at the end of each; the next message starts by reading `00-coordination.md` and the manifests.

Original agent definitions (unmodified, for reference): `$SK/references/original-agents/`. Original orchestrator method: `$SK/references/original-skill-instructions.md`.
