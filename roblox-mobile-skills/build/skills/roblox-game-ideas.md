name: roblox-game-ideas
title: Roblox game ideas from the market (mobile edition)
description: Suggest Roblox game ideas likely to perform by reading what is breaking out right now, designing for niches still early enough to enter, and feeding the best into a feasibility audit. In this mobile edition the live-scan scripts are disabled; ideas come from Claude's own web search (cited and dated) or from chart data the user pastes. Use when the user asks what Roblox game to build next.
===
## What works here, what does not

| Capability | Status | Notes |
|---|---|---|
| Idea method: niche timing, mutation vs re-skin, combination ideas, anti-patterns | **Working** | `references/` and the original skill |
| Live chart / Steam / meme scans (`trend_scan.py`, `steam_scan.py`, `meme_scan.py`) | **Disabled** | they call external sites; replaced by web search or pasted data |
| Hand-off to `game-feasibility` and `roblox-market-research` | **Working** | install those skills alongside |

## How to run it without the scan scripts

1. Ask what the user wants (genre, team size, build budget). If they pasted chart data, use only that.
2. If your session has web search, search for current Roblox charts and trends; for each game you cite, record name, source, date and the number you saw. If you
   have no search or nothing came back, say so and ask the user to paste the numbers. Never fill gaps from memory and never present a stale number as current.
3. Classify each candidate: re-skin of a leader (usually a trap), mutation (a different proven fantasy in a proven loop), or genuinely new; judge life-cycle stage
   (infancy and early growth are worth entering, a peaked niche is not).
4. Give 3 to 5 ideas, each with the loop, the fantasy, the evidence you actually have, the main risk, and a recommendation. Hand the best to `game-feasibility`.

Full original method (the parts that do not rely on scans): `$SK/references/original-skill-instructions.md`. Scripts are stubs that exit with code 3.
