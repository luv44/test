name: roblox-code
title: Roblox Luau code (mobile edition)
description: Write server-authoritative Roblox Luau (Knit services and controllers, RemoteEvents, Config-driven tunables, pure Core modules with headless specs) and scaffold a Rojo project in the Claude.ai sandbox. Includes ready snippets for datastores, purchases, physics, juice and performance, plus Luau syntax and placement checks. Rojo, Lune, Selene and StyLua are not available. Use for Roblox scripting, architecture and code review.
===
## What works here, what does not

| Capability | Status | Notes |
|---|---|---|
| Project scaffold (`new_project.py`) | **Working, tested** | Knit boot pair, Net, Config, a pure Core module + spec, lune test runner file |
| Luau syntax check (`mobile_luau_check.py`) | **Working, tested** | uses `luau-analyze` if present, otherwise a lite block/bracket checker (not a compiler) |
| Ambiguous-call and part-placement gates (`check_ambiguous_calls.py`, `check_placement.py`) | **Working, tested** | no tools needed |
| JSON to Luau data modules (`json_to_luau.py`) | **Working, tested** | |
| Snippets and references (datastores, purchases, physics, performance, juice, matchmaking) | **Working** | in `references/` |
| `check.py` full gate run (rojo build, lune tests, selene, stylua) | **Unsupported** | none of those tools exist in the container, and `wally install` needs the network |
| `check_types.py` (luau-lsp) | **Disabled** | downloads type definitions; skipped |
| Running anything in Studio | **Unsupported** | hand the user the code and say it is untested in Studio |

## Quick start

```bash
SK=/mnt/skills/user/roblox-code; OUT=/mnt/user-data/outputs/roblox; mkdir -p $OUT
python3 $SK/scripts/new_project.py "Coin Dash" --dir $OUT/CoinDash
python3 $SK/scripts/mobile_luau_check.py $OUT/CoinDash/src $OUT/CoinDash/tests $OUT/CoinDash/lune
python3 $SK/scripts/check_ambiguous_calls.py --dir $OUT/CoinDash
python3 $SK/scripts/check_placement.py --dir $OUT/CoinDash
```

## Workflow

1. Architecture first: what the server owns, what the client may ask for, which numbers live in `Config`. Every rule that can be pure goes in a `Core` module with a spec.
2. Write the code in the scaffold layout. Validate remotes on the server (types, ranges, rate limits), never trust the client, no `wait()`, no `while true` without a yield.
3. Run the three checks above after each file group. A pass means "no structural problem found", not "compiles under Roblox's analyser".
4. Hand off the project folder as files and list how the user should run the real gates on a computer (`aftman install`, `wally install`, `check.py`) and test in Studio.

Full original method and the long rule list: `$SK/references/original-skill-instructions.md`; snippets in `$SK/references/snippets/`.
