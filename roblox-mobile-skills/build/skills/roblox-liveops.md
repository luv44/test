name: roblox-liveops
title: Roblox liveops design (mobile edition)
description: Make a Roblox game's launch measurable: onboarding and progression funnels, a progression-wall pace simulation plan, contextual tutorials that teach each system once, a shop gate (no cash packs, odds tables, pricing policy), and a player feedback box, generated as a contract plus Luau modules. The contract validator and generator run in the sandbox; analytics pulling, mailbox pulling and the Lune pace simulator are unavailable. Use to plan and gate liveops for a game that already plays.
===
## What works here, what does not

| Capability | Status | Notes |
|---|---|---|
| Contract `design/liveops.json` (`liveops.py init / validate`) | **Working, tested** | validator fails while any `TODO` is left, by design |
| Generated Luau config (`liveops.py gen`) and module install (`install`) | **Working, tested as files** | syntax-checked only |
| Luau templates (Analytics, FunnelLedger, Tutorials, Feedback, StoreNames) and specs | **Working as files** | untested in Studio |
| Shop gate / monetisation policy, pacing, tune-loop references | **Working** | `references/` |
| Feedback report from notes you paste (`feedback_report.py --notes/--csv/--ai`) | **Working on files** | tested with a notes JSON |
| `feedback_report.py --pull` (Open Cloud mailbox) | **Disabled** | no API keys; the user exports notes from Creator Dashboard |
| Pace simulator (`pace_sim.py`, `selftest.py`) | **Unsupported here** | needs the Lune runtime, not in the container |
| Reading live analytics | **Disabled** | no account access |

## Quick start

```bash
SK=/mnt/skills/user/roblox-liveops; G=/mnt/user-data/outputs/roblox/MyGame; mkdir -p $G
python3 $SK/scripts/liveops.py init --dir $G              # writes design/liveops.json full of TODOs
# fill every TODO from the user's answers, then:
python3 $SK/scripts/liveops.py validate --dir $G
python3 $SK/scripts/liveops.py gen --dir $G               # design/liveops.json -> src/shared/Config/Liveops.luau
python3 $SK/scripts/liveops.py install --dir $G           # copies the Luau modules + specs into the project
python3 $SK/scripts/mobile_luau_check.py $G/src
```

## Workflow

1. Interview for the contract: funnel steps with target minutes, currencies, shop items, feedback position, tutorial triggers. Leave nothing as `TODO`.
2. Validate, generate, install, syntax-check. Do not claim a pace result: the simulator cannot run here; compute any pacing by hand from the contract and label it an estimate.
3. Shop gate: apply `references/monetisation-policy.md` (no cash packs, odds disclosed, pricing rules) to every product before it goes in the contract.
4. Hand off the files and the manual steps (copy into the project, test in Studio). Analytics and mailbox review are done by the user in Creator Dashboard; paste exports back for `feedback_report.py`.

Full original method: `$SK/references/original-skill-instructions.md`.
