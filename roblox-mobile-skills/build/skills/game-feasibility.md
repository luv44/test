name: game-feasibility
title: Roblox game feasibility audit (mobile edition)
description: Brutally honest feasibility audit of a Roblox game idea: every reason it would not perform, scored out of 100 on ten weighted dimensions (demand, room, first 2 minutes, day-2 hook, cold start, depth, scope, discovery, monetisation, risk) with hard caps, a plain verdict and a forecast of what changes would fix it. The scorecard arithmetic runs in the sandbox. Use before building or when judging an existing idea.
===
## What works here, what does not

| Capability | Status | Notes |
|---|---|---|
| Rubric, calibration and success-profile method | **Working** | `references/` |
| Scorecard arithmetic (`score.py`) | **Working, tested** | weights, caps, verdict, forecast from an `audit.json` you write |
| Success-profile match (`success_profile.py`) | **Working on inputs you give** | |
| Live Roblox numbers | **Not available from scripts** | use only numbers the user pasted or your own web search (cited, dated); otherwise score with "no evidence" |

## Quick start

```bash
SK=/mnt/skills/user/game-feasibility; OUT=/mnt/user-data/outputs/roblox/feasibility; mkdir -p $OUT
python3 $SK/scripts/score.py $OUT/audit.json --out $OUT/scorecard.md
```

`audit.json` has `idea`, `scores` (all ten dimensions: `demand room first_minutes return_hook cold_start depth scope discovery money risk`, each
`{"score": 0-10, "evidence": [...], "why": "..."}`; a score of 6 or more needs at least one evidence item), optional `caps`, `changes`, and `kind`/`combination`
for breakout ideas. The script refuses missing dimensions and unevidenced high scores on purpose.

## Workflow

1. Read `references/rubric.md` and `references/calibration.md`. Score by judgement, evidence first; write `audit.json`.
2. Run `score.py`; present the scorecard, the fatal flaws, and what would fix them with the forecast labelled as a forecast.
3. If you have web search, run at least one search that tries to break your conclusion and cite it. Never present a market number you did not obtain.

Full original method: `$SK/references/original-skill-instructions.md`.
