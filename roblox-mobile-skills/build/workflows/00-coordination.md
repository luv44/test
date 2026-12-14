# Coordination plan for the seven workflows (mobile edition)

The original pack ran seven specialist sub-agents in parallel under an orchestrator. Claude.ai cannot be assumed to spawn sub-agents, so each agent became a **workflow**: a self-contained procedure with fixed inputs, a fixed manifest and explicit gates, run one after another in one conversation (or one per conversation).

## Shorthand used in the workflows

`G=/mnt/user-data/outputs/roblox/<Game>` (the game folder), `MAP=/mnt/skills/user/roblox-map`, `UI=/mnt/skills/user/roblox-ui`, `ANIM=/mnt/skills/user/roblox-animation`. Skills not installed: say so and stop that workflow with `status: "blocked"`.

## Order and dependencies

```
01 market-scout ──> design/game.json (contract; create-roblox-game)
                      ├──> 02 map ─────────────┐
                      ├──> 03 ui ──────────────┤
                      ├──> 04 animation ───────┼──> integration -> HANDOFF.md
                      ├──> 05 mesh brief ──────┤
                      ├──> 06 vfx brief ───────┤
                      └──> 07 sfx cue sheet ───┘
```
02 to 07 do not depend on each other. If one fails, the others still finish; integration lists the failure.

## Rules every workflow follows (from the original, adapted)

1. **Single writer.** A workflow writes only under `$G/work/<workflow>/`. Only integration touches `$G/src` and `$G/assets`. (The original rule: exactly one thread may write to Studio. Here nothing writes to Studio at all.)
2. **No Studio, no Blender, no network accounts.** Studio steps that the original agent handed "back to the parent" go into the manifest's `user_must_do` list instead.
3. **Report defects, not only output.** Every manifest has `defects` (what failed, what you worked around) and `untested` (what could not be tested here).
4. **A gate that fails is reported, not loosened.** Never edit a spec to make a prover pass without saying so.
5. **No invented data**: no market numbers, no asset ids, no measured durations.
6. **Placeholders**: `rbxassetid://0 -- TODO(user)`.

## Manifest schema (`$G/work/<workflow>/manifest.json`)

```json
{
  "workflow": "02-map",
  "status": "done | partial | blocked",
  "artifacts": [{"path": "work/map/plan.png", "kind": "plan-png", "tested": "generated; looked at"}],
  "gates": [{"name": "prove.py", "result": "PASS", "detail": "P1..P9"}],
  "untested": ["Map.rbxmx not opened in Studio"],
  "user_must_do": ["Studio > Insert from File > Map.rbxmx"],
  "defects": [],
  "disabled_in_this_edition": ["asset upload"]
}
```

## Ledger

`run_log.py` (tested): `init --dir <G>/build-runs --run main --mode solo`; `start <stage>`; `end <stage>`; `event`; `counter`; `status`; `report`; `decide`; `debts`. Run `run_log.py <command> --help` for each command's flags. Log every fallback and every time you substituted a brief for a real asset.
