# Installing the Roblox skills in Claude.ai (mobile-compatible edition)

Twelve skills, each in its own upload-ready ZIP (`skills/*.zip`). The all-in-one bundle contains the same ZIPs plus these documents.

## Before you start
- Custom skills need a Claude plan that offers them, with **code execution / file creation** switched on. Skills you add on claude.ai (web or desktop) are available in the mobile app too, but you add them on the web or desktop app (the mobile app is for using them). Menu names change; look under *Settings > Capabilities* (or *Customize*) for **Skills**.
- Nothing here needs an API key, a Roblox login, a cookie, Studio or Blender. If any conversation asks you for one, stop: that is not part of this edition.

## Install
1. Unzip the all-in-one bundle (or download single files from `skills/`). **Do not unzip the individual skill ZIPs**; upload them as they are.
2. In Claude.ai open Skills, choose *Upload skill*, and pick one ZIP. Repeat for each skill you want. Turn each skill on.
3. Install together what works together:
   - `create-roblox-game` calls `roblox-code` (to scaffold the project): install both.
   - `roblox-build-orchestrator` drives `roblox-map`, `roblox-ui`, `roblox-animation`: install those with it.
   - `roblox-game-ideas` hands over to `game-feasibility` and `roblox-market-research`.
4. Start a chat and ask for something concrete, for example: *"Use roblox-map to design a 4-player duel arena and prove it is playable"*, *"Use roblox-ui to make a shop screen for phones"*, *"Plan a 40-second boss-reveal cutscene"*, *"Start a Roblox obby with create-roblox-game"*.

## Recommended sets
| Goal | Install |
|---|---|
| Plan a game | `create-roblox-game`, `game-feasibility`, `roblox-game-ideas`, `roblox-market-research` |
| Write Luau | `roblox-code` |
| Levels and screens | `roblox-map`, `roblox-ui` |
| Animation specs and cutscenes | `roblox-animation`, `roblox-cutscene` |
| Launch and tune | `roblox-liveops`, `roblox-game-health` |
| Run a multi-stage build | `roblox-build-orchestrator` + the ones above |

## How a session works
- Claude runs the skill's Python scripts in its sandbox and saves results under `/mnt/user-data/outputs/roblox/...` (offered to you as downloads). Nothing is sent to Roblox.
- **You** import the results by hand on a computer: paste a `.lua` into Studio's command bar, *Insert from File* for `.rbxmx`, or use Rojo with `.model.json`. Claude will say these are **untested in Studio**.
- Anything needing an uploaded asset id comes back as `rbxassetid://0 -- TODO(user)`; you upload the file in Creator Dashboard and paste the id.
- Long builds: ask for one stage per message; the skills write a `HANDOFF.md` so the next message can pick up.

## If something is missing
Ask Claude to run `python3 <skill folder>/scripts/mobile_env_check.py`. It lists Python libraries (numpy, Pillow, scipy) and tools present. Without **scipy**, terrain generation and glyph icons are unavailable; without a Chromium, storyboard PNG sheets are not rendered (the SVG panels still are). Without `luau-analyze`, Luau is checked by a lighter structural checker.

## Licence
Free to use, including in commercial Roblox games; may be modified for your own use; **may not be sold or put in a paid bundle**; if you share these for free, link back to SyphoDev's YouTube channel (https://www.youtube.com/@SyphoDev) and keep `LICENSE.txt` and `THIRD_PARTY_NOTICES.txt` inside each skill. This adapted edition is not made or endorsed by SyphoDev.
