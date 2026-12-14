name: roblox-game-health
title: Roblox game health from your own numbers (mobile edition)
description: Judge how a live Roblox game is doing and what to fix, from numbers the user exports or pastes from Creator Dashboard (retention, session length, payers, revenue, play-through), rated against researched benchmarks with confidence intervals and an honest too-early verdict. The data-collection scripts that used API keys or Studio are disabled; only the rating and interpretation work. Use when the user asks how their game is performing.
===
## What works here, what does not

| Capability | Status | Notes |
|---|---|---|
| Benchmarks and interpretation (`references/benchmarks.json`, `ANALYTICS_BENCHMARKS.md`) | **Working** | |
| Rating a snapshot (`rate.py`) | **Working on a snapshot JSON you build from the user's numbers** | pooled retention, Wilson intervals, "too early" handling; tested on a synthetic snapshot |
| Pulling analytics (`collect.py`) | **Disabled** | needed an Open Cloud key; the user copies numbers from Creator Dashboard instead |
| Reading live saves / funnel from Studio (`saves.py`) | **Disabled** | needs Studio and keys |
| Group-key helper (`set_group_key.ps1`) | **Disabled** | never request keys |

## How to run it

1. Ask the user to paste, for the last 7 days: daily active users, new users, D1/D7/D30 retention (with the cohort sizes if shown), average session
   minutes, paying users, daily revenue, play-through rate. Do not ask for keys or logins. Missing metrics are simply "not provided".
2. Build a snapshot JSON from those numbers and save it under `OUT`. Shape (every series point is `[date, value, status]`, status `"ok"`; dates are complete UTC days before `taken_utc`):
   `{"taken_utc": "2026-12-14T08:00:00Z", "public": {"name": "...", "playing": 0, "visits": 0, "up": 0, "down": 0, "favourites": 0, "badges": {}},
   "metrics": {"DailyActiveUsers": {"_all": [[date, v, "ok"], ...]}, "ForwardD1Retention": {...}, "ForwardD7Retention": {...}, "ForwardD30Retention": {...},
   "AverageSessionLengthMinutes": {...}, "AveragePlayTimeMinutesPerDAU": {...}, "PayingUsers": {...}, "DailyRevenue": {...}, "RFYPlayThroughRate": {...}},
   "breakdowns": {"DailyActiveUsers|IsNewUser": {"IsNewUser=New": [[date, newUsers, "ok"], ...]}}}`.
   Retention is pooled by new users per day, so the `IsNewUser=New` breakdown is needed for D1/D7/D30; without it those rows say "no data yet". Then run
   `python3 $SK/scripts/rate.py $OUT/snapshots/snap.json --days 7 --report $OUT/reports` (note: `--hep` rewrites the snapshot file to remember the value).
3. Report only rated metrics as instructions; leanings from small samples are "watch" items. State sample sizes. Never invent a missing number.

`SK=/mnt/skills/user/roblox-game-health; OUT=/mnt/user-data/outputs/roblox/health`. Full original method: `$SK/references/original-skill-instructions.md`.
