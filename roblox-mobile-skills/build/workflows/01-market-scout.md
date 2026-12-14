# Workflow 01: market scout (was agent `roblox-market-scout`)

Purpose: research one genre or concept and write one findings file with sources. Read-only with respect to the build.

Needs: the idea in one line. Tools: your web search if available (else the user's pasted data), `roblox-market-research`, `game-feasibility`.

Steps
1. State the idea in one line, then four groups: direct competitors, the parent hit, copies of the parent, the base genre.
2. For each group search the web (one group at a time). Record for every game: name, source URL, date seen, players/visits if shown. Read every row, not the top few.
3. Stage by S-curve (infancy / early growth / peak / decline); a niche that already peaked is not an opening. If you assembled rows into a `market.json`, run `lifecycle.py` and `mutations.py` (roblox-market-research); never feed them invented rows.
4. Run at least one search that tries to break your conclusion.
5. Score with `game-feasibility` (`score.py`). Evidence you do not have scores low; say so.

Output: `$G/work/market/<genre>.md` with sections: Verdict in one line, Life-cycle stage, Live comparables, Cohort base rate, What the niche is missing, Build cost signals, Scorecard, Sources (with dates). Plus `manifest.json`.
Not available: live Roblox API scans (disabled). Every number must carry its source and date or be marked unknown.
