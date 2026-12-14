name: roblox-market-research
title: Roblox market research (mobile edition)
description: Market research for a Roblox game idea or genre: has it been done, who the real comparables are, whether copies of the hit it riffs on worked, how concentrated the niche is, what the gap is. In this mobile edition the live-API scanner is disabled; evidence comes from Claude's own web search (cited, dated) or data the user pastes, and the offline lifecycle and mutation analysers run on a JSON the session assembles.
===
## What works here, what does not

| Capability | Status | Notes |
|---|---|---|
| Research method (four groups: direct, parent, copies, base genre; read every row; stage by S-curve) | **Working** | original skill |
| Live scan (`market_scan.py`) | **Disabled** | it called Roblox APIs; use web search or pasted data |
| `lifecycle.py`, `mutations.py` | **Working on a scan-format JSON** | only if you can assemble the rows (name, description, playing, visits, created); tested on a synthetic file |

## How to run it without the scanner

1. Write the idea in one line and the four groups. Search the web for each group; collect rows with name, source, date, players/visits if shown.
2. Put the rows in a `market_scan.json` (same fields the analysers read; see the first lines of `scripts/lifecycle.py`) and run
   `python3 $SK/scripts/lifecycle.py $OUT/market.json --about "regex" --out $OUT/lifecycle.md`, or `mutations.py` for loop families.
3. If you cannot get real rows, do **not** run the analysers on invented ones; write the findings file with "unknown" and say what the user should check.
4. Findings file sections: verdict in one line, life-cycle stage, comparables, cohort base rate, what the niche is missing, build cost signals, scorecard (via
   `game-feasibility`), sources.

`SK=/mnt/skills/user/roblox-market-research; OUT=/mnt/user-data/outputs/roblox/research`. Full original method: `$SK/references/original-skill-instructions.md`.
