# Verification report: Roblox AI Skills, Claude.ai mobile edition

Source: SyphoDev's free *Roblox AI Skills* pack (18 skills, 7 agents). Everything below was run in a Linux sandbox against the **shipped ZIPs**, extracted fresh. Nothing was run in Roblox Studio or Blender, and the ZIPs were not uploaded to a live Claude.ai account (see section 7).

## 1. Result in one table

| Run | Checks | PASS | FAIL | EXPECTED-UNSUPPORTED | SKIP |
|---|---|---|---|---|---|
| A: full sandbox (numpy, Pillow, scipy, real `luau-analyze`) | 182 | 178 | 0 | 4 | 0 |
| B: minimal sandbox (numpy, Pillow only; lite Luau checker) | 182 | 168 | 0 | 7 | 7 |

Statuses: **PASS** observed working; **FAIL** broken (none remain); **EXPECTED-UNSUPPORTED** a documented limitation that was actually exercised and observed; **SKIP** a tool was absent so the check was not made (not claimed). Run B exists because a Claude.ai container may lack scipy; it shows exactly what depends on it.

## 2. The packages

| Upload-ready ZIP | Size | SHA-256 (first 12) | Scripts disabled/removed | Scripts patched | Path substitutions |
|---|---|---|---|---|---|
| `create-roblox-game.zip` | 131 KB | 1897357abe7f | 13 | 1 | 21 |
| `roblox-code.zip` | 169 KB | a6c3b4fcf3a8 | 1 | 0 | 1 |
| `roblox-animation.zip` | 174 KB | 45c2a1259a8e | 2 | 0 | 0 |
| `roblox-ui.zip` | 258 KB | a1c72481872a | 5 | 0 | 1 |
| `roblox-map.zip` | 198 KB | 4367bf2c6e67 | 2 | 2 | 0 |
| `roblox-cutscene.zip` | 154 KB | 5110689d2915 | 3 | 6 | 2 |
| `game-feasibility.zip` | 35 KB | faa99fc30201 | 0 | 0 | 2 |
| `roblox-game-ideas.zip` | 26 KB | 33c6d746d1c9 | 3 | 0 | 1 |
| `roblox-market-research.zip` | 21 KB | aedfc2ad6fc5 | 1 | 0 | 0 |
| `roblox-liveops.zip` | 98 KB | feaa877d4b18 | 0 | 2 | 2 |
| `roblox-game-health.zip` | 44 KB | ae44dd9ed06b | 3 | 0 | 1 |
| `roblox-build-orchestrator.zip` | 68 KB | 00294762cba7 | 0 | 0 | 0 |

Every ZIP has one top-level folder named like the skill, exactly one `SKILL.md` (frontmatter: name, description, license, compatibility), the original `SKILL.md` kept byte-exact as `references/original-skill-instructions.md`, the original `LICENSE.txt` and `THIRD_PARTY_NOTICES.txt` byte-exact, and a `MOBILE_EDITION.md` change log. Each passes the official `skill-creator` `quick_validate.py`.

## 3. Working vs unsupported vs disabled

**Working and tested here** (generated real files from the shipped scripts and checked them):

- *Maps:* spec proof (PASS/WARN/FAIL), annotated plan PNG, Luau builder and `.rbxmx` export (well-formed XML), lighting scripts, prover sabotage self-test (11/11 caught); terrain data + terrain self-test **need scipy**.
- *UI:* spec to PNG mockup + Rojo `.model.json` + Luau; layout/text-fit/touch/gestalt checks; settings-page generator; nine-slice self-test; glyph icons **need scipy**.
- *Animation specs:* all four example specs convert to Luau KeyframeSequence builders (also with a custom target folder).
- *Cutscenes:* project scaffold, SVG storyboard panels (PNG sheet when a Chromium exists), face decals, speed-line textures, the Python timeline DSL emitting `CutsceneData.lua`, `.rbxmx` bundle without upload.
- *Luau programming:* project scaffold, ambiguous-call and part-placement gates, JSON-to-Luau, and the new Luau syntax checker (see section 5).
- *Game development flow:* contract + workspace creation, contract gate, run ledger (`run_log.py`), feasibility scorecard arithmetic (with refusal of missing dimensions and unevidenced high scores), liveops contract init/validate gate, offline feedback report, game-health rating arithmetic and market life-cycle analysis (the last two on **synthetic** inputs, only to prove the arithmetic runs).

**Observed unsupported** (exercised, failed for the stated reason): Blender-dependent scripts (anim_render, calibrate_rig, ..., 8 scripts in the shipped skills import `bpy`), `roblox-code/check.py` (needs wally, Rojo, Lune, Selene, StyLua), `roblox-liveops/pace_sim.py` (needs Lune), `icon_cutout.py` (needs OpenCV), terrain/glyph scripts without scipy (run B).

**Disabled on purpose** (stub exits with code 3 and a message; tested): every script that uploaded assets, published, drove Studio / Studio MCP, called Roblox or other APIs, needed an API key, token or cookie, or recorded Studio. See each skill's `MOBILE_EDITION.md` for the exact list; the policy tests in section 4 prove none remain active.

**Not tested at all:** anything inside Roblox Studio; anything inside Blender; Lune/Rojo; real web search; the Claude.ai upload UI and the mobile apps; whether a given Claude.ai plan lets skills use scipy.

## 4. What was checked, by group

| Group (run A) | Checks | PASS | Unsupported (observed) | FAIL |
|---|---|---|---|---|
| package | 36 | 36 | 0 | 0 |
| preservation | 24 | 24 | 0 | 0 |
| references | 12 | 12 | 0 | 0 |
| policy | 7 | 7 | 0 | 0 |
| compile | 1 | 1 | 0 | 0 |
| sweep | 2 | 1 | 1 | 0 |
| map | 16 | 16 | 0 | 0 |
| ui | 15 | 15 | 0 | 0 |
| animation | 8 | 7 | 1 | 0 |
| cutscene | 13 | 13 | 0 | 0 |
| code | 11 | 10 | 1 | 0 |
| feasibility | 3 | 3 | 0 | 0 |
| liveops | 6 | 5 | 1 | 0 |
| health | 2 | 2 | 0 | 0 |
| market | 1 | 1 | 0 | 0 |
| orchestrator | 7 | 7 | 0 | 0 |
| create-roblox-game | 6 | 6 | 0 | 0 |
| hygiene | 12 | 12 | 0 | 0 |

Key policy checks (all PASS in both runs): no network/HTTP code, no API-key or token environment reads, no cookie handling, no Kaggle scripts, no powershell/Studio-MCP/curl subprocess calls in any active script; every disabled stub exits 3 with a clear message and raises a clear error when imported; running the scripts never writes into the skill folder; original instructions, licence and notices are byte-exact; every file of the original skills is accounted for (identical, path-substituted, patched, stubbed or removed; none missing).

## 5. Added tooling and how it was validated

`scripts/mobile_luau_check.py` (added to 8 skills) is not in the original pack. With `luau-analyze` on PATH it uses the real parser (only SyntaxError lines count; Roblox globals are unknown outside Studio). Otherwise a lite checker balances `function/if/do/repeat` against `end/until` and brackets, skipping strings and comments. Validation: on all 101 Luau/Lua files of the original pack plus generated builders it agreed with the real analyzer 101/101 (0 false positives, 0 false negatives); deleting one `end` from 57 files was caught 57/57. It is **not** a compiler: a pass means "no structural problem found".
`scripts/mobile_env_check.py` reports what the container has and never touches the network or keys.

## 6. Defects and risks found in the original pack

- `create-roblox-game/scripts/preflight.py` made a live authenticated Open Cloud request when `ROBLOX_API_KEY` was set and a request to the toolbox service: disabled; replaced by `mobile_env_check.py`.
- `create-roblox-game/scripts/new_game.py` and several docs hard-coded `~/.claude/skills/...`: patched to locate sibling skills by location (tested with a temp skills folder).
- `roblox-map/scripts/build_map.py` wrote its default output inside the skill folder: patched to the outputs folder.
- `roblox-ui` and others rely on Chromium or scipy without saying so: now documented in the "what works" tables.
- The seven agent definitions reference 18 scripts that are not in the pack (e.g. `dress_line.py`, `prove_road.py`, `check_contract.py`, `kit_templates.py`); the adapted workflows name only scripts that exist (tested).
- `roblox-code/scripts/check.py` fails at its first gate without a `wally install`, so on a bare container it is unusable; the mobile edition documents the three gates that do run.
- Scripts ignore `--help` in places (`make_lines.py` treats any argument as an output folder): the sweep ran in a throwaway copy.

## 7. Limits of this verification

1. No Claude.ai account was used: upload acceptance was checked with the official `quick_validate.py` and structure rules (folder name = skill name, one `SKILL.md`, name <= 64, description <= 1024 and no angle brackets, ZIP < 30 MB), not in the product. Whether the skill triggers well on a phone is unverified.
2. Skill paths are assumed to be `/mnt/skills/user/<name>`; the SKILL.md files tell the model to locate the folder with `find` if that is wrong, and scripts use their own location (`__file__`) and a sibling search, which the tests exercised with a temporary skills folder.
3. Output location `/mnt/user-data/outputs` is assumed; `mobile_env_check.py` falls back to `~/roblox-out`.
4. Test inputs for game-health and market-research are synthetic and only prove the code runs; they say nothing about any real game.
5. Generated Luau and `.rbxmx` files were syntax/XML-checked, never loaded by Roblox.
6. A sandbox install of scipy, PyYAML and the Luau CLI (from GitHub releases) was used for run A and the validator, in scratch space only.

## 8. Complete check list (run A, then differences in run B)

| Group | Check | Status | Evidence |
|---|---|---|---|
| package | create-roblox-game.zip structure | PASS | 34 files, 131 KB, top-level ['create-roblox-game'], SKILL.md at ['create-roblox-game/SKILL.md'] |
| package | game-feasibility.zip structure | PASS | 12 files, 35 KB, top-level ['game-feasibility'], SKILL.md at ['game-feasibility/SKILL.md'] |
| package | roblox-animation.zip structure | PASS | 46 files, 174 KB, top-level ['roblox-animation'], SKILL.md at ['roblox-animation/SKILL.md'] |
| package | roblox-build-orchestrator.zip structure | PASS | 26 files, 68 KB, top-level ['roblox-build-orchestrator'], SKILL.md at ['roblox-build-orchestrator/SKILL.md'] |
| package | roblox-code.zip structure | PASS | 53 files, 169 KB, top-level ['roblox-code'], SKILL.md at ['roblox-code/SKILL.md'] |
| package | roblox-cutscene.zip structure | PASS | 42 files, 154 KB, top-level ['roblox-cutscene'], SKILL.md at ['roblox-cutscene/SKILL.md'] |
| package | roblox-game-health.zip structure | PASS | 15 files, 44 KB, top-level ['roblox-game-health'], SKILL.md at ['roblox-game-health/SKILL.md'] |
| package | roblox-game-ideas.zip structure | PASS | 11 files, 26 KB, top-level ['roblox-game-ideas'], SKILL.md at ['roblox-game-ideas/SKILL.md'] |
| package | roblox-liveops.zip structure | PASS | 36 files, 98 KB, top-level ['roblox-liveops'], SKILL.md at ['roblox-liveops/SKILL.md'] |
| package | roblox-map.zip structure | PASS | 52 files, 198 KB, top-level ['roblox-map'], SKILL.md at ['roblox-map/SKILL.md'] |
| package | roblox-market-research.zip structure | PASS | 10 files, 21 KB, top-level ['roblox-market-research'], SKILL.md at ['roblox-market-research/SKILL.md'] |
| package | roblox-ui.zip structure | PASS | 47 files, 258 KB, top-level ['roblox-ui'], SKILL.md at ['roblox-ui/SKILL.md'] |
| package | create-roblox-game frontmatter | PASS | name=create-roblox-game desc_len=471 keys=['compatibility', 'description', 'license', 'name'] |
| package | create-roblox-game official quick_validate | PASS | Skill is valid! |
| package | game-feasibility frontmatter | PASS | name=game-feasibility desc_len=414 keys=['compatibility', 'description', 'license', 'name'] |
| package | game-feasibility official quick_validate | PASS | Skill is valid! |
| package | roblox-animation frontmatter | PASS | name=roblox-animation desc_len=399 keys=['compatibility', 'description', 'license', 'name'] |
| package | roblox-animation official quick_validate | PASS | Skill is valid! |
| package | roblox-build-orchestrator frontmatter | PASS | name=roblox-build-orchestrator desc_len=418 keys=['compatibility', 'description', 'license', 'name'] |
| package | roblox-build-orchestrator official quick_validate | PASS | Skill is valid! |
| package | roblox-code frontmatter | PASS | name=roblox-code desc_len=428 keys=['compatibility', 'description', 'license', 'name'] |
| package | roblox-code official quick_validate | PASS | Skill is valid! |
| package | roblox-cutscene frontmatter | PASS | name=roblox-cutscene desc_len=390 keys=['compatibility', 'description', 'license', 'name'] |
| package | roblox-cutscene official quick_validate | PASS | Skill is valid! |
| package | roblox-game-health frontmatter | PASS | name=roblox-game-health desc_len=437 keys=['compatibility', 'description', 'license', 'name'] |
| package | roblox-game-health official quick_validate | PASS | Skill is valid! |
| package | roblox-game-ideas frontmatter | PASS | name=roblox-game-ideas desc_len=391 keys=['compatibility', 'description', 'license', 'name'] |
| package | roblox-game-ideas official quick_validate | PASS | Skill is valid! |
| package | roblox-liveops frontmatter | PASS | name=roblox-liveops desc_len=491 keys=['compatibility', 'description', 'license', 'name'] |
| package | roblox-liveops official quick_validate | PASS | Skill is valid! |
| package | roblox-map frontmatter | PASS | name=roblox-map desc_len=441 keys=['compatibility', 'description', 'license', 'name'] |
| package | roblox-map official quick_validate | PASS | Skill is valid! |
| package | roblox-market-research frontmatter | PASS | name=roblox-market-research desc_len=417 keys=['compatibility', 'description', 'license', 'name'] |
| package | roblox-market-research official quick_validate | PASS | Skill is valid! |
| package | roblox-ui frontmatter | PASS | name=roblox-ui desc_len=392 keys=['compatibility', 'description', 'license', 'name'] |
| package | roblox-ui official quick_validate | PASS | Skill is valid! |
| preservation | create-roblox-game: original SKILL.md + LICENSE + notices byte-exact | PASS |  |
| preservation | create-roblox-game: file accounting | PASS | identical=8 path-substituted=4 patched=1 ['scripts/new_game.py'] stubbed=13 missing=0 |
| preservation | game-feasibility: original SKILL.md + LICENSE + notices byte-exact | PASS |  |
| preservation | game-feasibility: file accounting | PASS | identical=4 path-substituted=1 patched=0 [] stubbed=0 missing=0 |
| preservation | roblox-animation: original SKILL.md + LICENSE + notices byte-exact | PASS |  |
| preservation | roblox-animation: file accounting | PASS | identical=36 path-substituted=0 patched=0 [] stubbed=2 missing=0 |
| preservation | roblox-build-orchestrator: original SKILL.md + LICENSE + notices byte-exact | PASS |  |
| preservation | roblox-build-orchestrator: file accounting | PASS | identical=10 path-substituted=0 patched=0 [] stubbed=0 missing=0 |
| preservation | roblox-code: original SKILL.md + LICENSE + notices byte-exact | PASS |  |
| preservation | roblox-code: file accounting | PASS | identical=43 path-substituted=1 patched=0 [] stubbed=1 missing=0 |
| preservation | roblox-cutscene: original SKILL.md + LICENSE + notices byte-exact | PASS |  |
| preservation | roblox-cutscene: file accounting | PASS | identical=26 path-substituted=2 patched=3 ['scripts/make_bundle.py', 'scripts/storyboard/examples/example_panels.py', 's |
| preservation | roblox-game-health: original SKILL.md + LICENSE + notices byte-exact | PASS |  |
| preservation | roblox-game-health: file accounting | PASS | identical=4 path-substituted=1 patched=0 [] stubbed=3 missing=0 |
| preservation | roblox-game-ideas: original SKILL.md + LICENSE + notices byte-exact | PASS |  |
| preservation | roblox-game-ideas: file accounting | PASS | identical=0 path-substituted=1 patched=0 [] stubbed=3 missing=0 |
| preservation | roblox-liveops: original SKILL.md + LICENSE + notices byte-exact | PASS |  |
| preservation | roblox-liveops: file accounting | PASS | identical=25 path-substituted=2 patched=1 ['scripts/feedback_report.py'] stubbed=0 missing=0 |
| preservation | roblox-map: original SKILL.md + LICENSE + notices byte-exact | PASS |  |
| preservation | roblox-map: file accounting | PASS | identical=41 path-substituted=0 patched=1 ['scripts/build_map.py'] stubbed=2 missing=0 |
| preservation | roblox-market-research: original SKILL.md + LICENSE + notices byte-exact | PASS |  |
| preservation | roblox-market-research: file accounting | PASS | identical=2 path-substituted=0 patched=0 [] stubbed=1 missing=0 |
| preservation | roblox-ui: original SKILL.md + LICENSE + notices byte-exact | PASS |  |
| preservation | roblox-ui: file accounting | PASS | identical=34 path-substituted=1 patched=1 ['REMOVED scripts/kaggle_icon_ab.py'] stubbed=4 missing=0 |
| references | create-roblox-game: every $SK/... path in SKILL.md/workflows exists | PASS |  |
| references | game-feasibility: every $SK/... path in SKILL.md/workflows exists | PASS |  |
| references | roblox-animation: every $SK/... path in SKILL.md/workflows exists | PASS |  |
| references | roblox-build-orchestrator: every $SK/... path in SKILL.md/workflows exists | PASS |  |
| references | roblox-code: every $SK/... path in SKILL.md/workflows exists | PASS |  |
| references | roblox-cutscene: every $SK/... path in SKILL.md/workflows exists | PASS |  |
| references | roblox-game-health: every $SK/... path in SKILL.md/workflows exists | PASS |  |
| references | roblox-game-ideas: every $SK/... path in SKILL.md/workflows exists | PASS |  |
| references | roblox-liveops: every $SK/... path in SKILL.md/workflows exists | PASS |  |
| references | roblox-map: every $SK/... path in SKILL.md/workflows exists | PASS |  |
| references | roblox-market-research: every $SK/... path in SKILL.md/workflows exists | PASS |  |
| references | roblox-ui: every $SK/... path in SKILL.md/workflows exists | PASS |  |
| policy | no network/HTTP code in any active script | PASS |  |
| policy | no API-key / token environment reads in any active script | PASS |  |
| policy | no cookie handling in any active script | PASS |  |
| policy | no Kaggle scripts shipped | PASS |  |
| policy | no active script shells out to powershell/Studio MCP/curl/wget | PASS |  |
| policy | all 32 disabled stubs exit 3 with a message | PASS |  |
| policy | importing a disabled stub raises a clear 'disabled' SystemExit | PASS |  |
| compile | every shipped .py compiles | PASS |  |
| sweep | --help sweep of 112 active scripts | PASS | {"ok": 99, "needs_bpy": 8, "needs_other_lib": 1, "tool_missing": 1, "other": 3} |
| sweep | scripts needing Blender (unsupported here, observed) | EXPECTED-UNSUPPORTED | 8 scripts import bpy/bmesh |
| map | prove.py minimal (WARN allowed, exit 1) | PASS | rc=1; RESULT: WARN |
| map | prove.py sky_citadel PASS | PASS | rc=0; RESULT: PASS |
| map | plan.py -> plan.png | PASS | rc=0; wrote /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/map/plan.png |
| map | plan.png is a real image | PASS | 1720x980 |
| map | emit.py --lua duel_arena | PASS | rc=0; wrote /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/map/build.lua  (4760 bytes, 14 parts) |
| map | emit.py --rbxmx duel_arena | PASS | rc=0; wrote /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/map/Arena.rbxmx  (8857 bytes, 14 parts) |
| map | Arena.rbxmx is well-formed XML | PASS | root <roblox>, 15 items |
| map | lighting.py golden_hour | PASS | rc=0; wrote /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/map/lighting.lua |
| map | map outputs: Luau lite check (2 files) | PASS | 2 file(s) checked with LITE heuristic (no luau-analyze on PATH; not a compiler): 0 with problems |
| map | map outputs: real luau-analyze (SyntaxError only) | PASS |  |
| map | build_map.py meadow_island -> outputs folder | PASS | rc=0; wrote /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/map/meadow/terrain |
| map | build_map.py default output is NOT inside the skill folder | PASS | rc=0; wrote /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/map/Minimal/plan.png |
| map | verify_map.py (sabotage self-test) | PASS | rc=0; 11/11 sabotages caught by the intended check |
| map | checks_terrain.py --selftest | PASS | rc=0; ok   organic  T2 want PASS got PASS land p5-p95 44-176 studs, gentle ground levels at [50, 74, 92, 110, 176] |
| map | prove.py on a user spec path | PASS | rc=1; RESULT: FAIL |
| map | build_map.py --serve is refused | PASS | rc=1; --serve is disabled in the Claude.ai mobile edition (it feeds Studio over a local server). Use emit.py and import  |
| ui | ui_build.py coin_hud -> png/model/luau | PASS | rc=0; [luau]  /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/ui/CoinHud.lua |
| ui | CoinHud.png is a real 1280x720 image | PASS | 1280x720 |
| ui | CoinHud.model.json parses (Rojo model) | PASS | keys ['attributes', 'children', 'className', 'properties'] |
| ui | CoinHud.lua: Luau lite check (1 files) | PASS | 1 file(s) checked with LITE heuristic (no luau-analyze on PATH; not a compiler): 0 with problems |
| ui | CoinHud.lua: real luau-analyze (SyntaxError only) | PASS |  |
| ui | verify_ui.py | PASS | rc=0; 1 specs, 0 failures |
| ui | verify_gestalt.py | PASS | rc=0; 1 specs, 0 gestalt warning(s) |
| ui | settings_page.py | PASS | rc=0; [spec] /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/ui/settings.json  SettingsPage |
| ui | ui_build.py on the generated settings spec | PASS | rc=0; [luau]  /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/ui/settings/SettingsPage.lua |
| ui | verify_ui.py on the generated settings spec | PASS | rc=0; 1 specs, 0 failures |
| ui | settings build: Luau lite check (1 files) | PASS | 1 file(s) checked with LITE heuristic (no luau-analyze on PATH; not a compiler): 0 with problems |
| ui | settings build: real luau-analyze (SyntaxError only) | PASS |  |
| ui | glyphs.py (local vector icons) | PASS | rc=0; 8 glyphs -> /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/ui/icons |
| ui | nineslice.py selftest | PASS | rc=0; selftest PASSED |
| ui | verify_ui.py rejects a corrupted spec (negative test) | PASS | rc=1 |
| animation | to_roblox.py example-fk-punch.json | PASS | rc=0, 6195 chars;  |
| animation | to_roblox.py example-fk-wave.json | PASS | rc=0, 6166 chars;  |
| animation | to_roblox.py example-fk-roundhouse.json | PASS | rc=0, 6655 chars;  |
| animation | to_roblox.py example-uppercut.json | PASS | rc=0, 4761 chars;  |
| animation | to_roblox.py 3 clips with the verifying builder + custom folder | PASS | rc=0 |
| animation | animation builders: Luau lite check (5 files) | PASS | 5 file(s) checked with LITE heuristic (no luau-analyze on PATH; not a compiler): 0 with problems |
| animation | animation builders: real luau-analyze (SyntaxError only) | PASS |  |
| animation | anim_render.py (Blender render) | EXPECTED-UNSUPPORTED | needs bpy; Blender is not in the container |
| cutscene | new_project.py scaffold | PASS | rc=0;       python "/tmp/skills-user-c0maqvwf/roblox-cutscene/scripts/storyboard/render.py" design/storyboard) |
| cutscene | storyboard panels.py -> SVG | PASS | rc=0; 6 panels written to /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/cutscene/Proj/design/storyboard/ |
| cutscene | storyboard render.py -> sheet.png | PASS | 1630x468 |
| cutscene | SVG panels exist and are XML | PASS | 6 SVGs |
| cutscene | faces.py -> decals + sheet | PASS | rc=0; wrote 1 faces + sheet.png to faces/out |
| cutscene | faces sheet.png is a real image | PASS | 1280x256 |
| cutscene | make_lines.py -> speed lines | PASS | rc=0; ok /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/cutscene/Proj/lines |
| cutscene | kits.py list on an empty project | PASS | rc=0;  |
| cutscene | timeline DSL runs and emits CutsceneData.lua | PASS | rc=0 emitted=['runtime/CutsceneData.lua']  2.40-  3.05  0.65s  medium_hero_low     3.05-  4.40  1.35s  reverse_rival_pus |
| cutscene | cutscene engine + data: Luau lite check (3 files) | PASS | 3 file(s) checked with LITE heuristic (no luau-analyze on PATH; not a compiler): 0 with problems |
| cutscene | cutscene engine + data: real luau-analyze (SyntaxError only) | PASS |  |
| cutscene | make_bundle.py writes .rbxmx without Lune | PASS | rc=0; bundle .rbxmx written: /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/cutscene/Proj/work/bundle.rbx |
| cutscene | make_bundle.py --upload is refused | PASS | rc=1; --upload is disabled in the Claude.ai mobile edition (no uploading to Roblox accounts). The .rbxmx bundle was writ |
| code | new_project.py scaffold | PASS | rc=0; if it is not, the toolchain is broken and nothing after this is trustworthy. |
| code | scaffolded project: Luau lite check (9 files) | PASS | 9 file(s) checked with LITE heuristic (no luau-analyze on PATH; not a compiler): 0 with problems |
| code | scaffolded project: real luau-analyze (SyntaxError only) | PASS |  |
| code | check_ambiguous_calls.py on the scaffold | PASS | rc=0; 0 ambiguous call(s) |
| code | check_placement.py on the scaffold | PASS | rc=0; 0 placement finding(s) |
| code | lite checker flags an unclosed function (negative test) | PASS | 1 file(s) checked with LITE heuristic (no luau-analyze on PATH; not a compiler): 1 with problems |
| code | mobile_luau_check.py --self-test | PASS | self-test OK: lite checker accepts the good sample and flags 5 broken samples |
| code | json_to_luau.py | PASS | rc=0; wrote /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/code/Config.luau (301 bytes) |
| code | json_to_luau output: Luau lite check (1 files) | PASS | 1 file(s) checked with LITE heuristic (no luau-analyze on PATH; not a compiler): 0 with problems |
| code | json_to_luau output: real luau-analyze (SyntaxError only) | PASS |  |
| code | check.py full toolchain gates (rojo/lune/selene/stylua/wally) | EXPECTED-UNSUPPORTED | toolchain not present:   [31mFAIL[0m  Packages/ is missing - run `wally install` first |
| feasibility | score.py full audit | PASS | rc=0; **After the changes (forecast, not measured): 50/100, WEAK.** |
| feasibility | score.py refuses a missing dimension (negative test) | PASS | rc=1 REFUSED: - dimension 'risk' is not scored |
| feasibility | score.py refuses a high score with no evidence (negative test) | PASS | rc=1 REFUSED: - demand: a score of 9 needs at least one evidence item |
| liveops | liveops.py init | PASS | rc=0; wrote /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/liveops/Game/design/liveops.json - fill every  |
| liveops | validate fails while TODOs remain (gate works) | PASS | rc=1 |
| liveops | contract structure available to fill | PASS | 16 TODO markers |
| liveops | feedback_report.py --pull refused | PASS | .ai mobile edition: it needed an Open Cloud API key. Export notes from Creator Dashboard and use --notes, --csv or --ai. |
| liveops | feedback_report.py --notes (offline) | PASS | rc=0; wrote liveops/feedback/report_2026-12-14_0631.md |
| liveops | pace_sim.py (needs Lune) | EXPECTED-UNSUPPORTED | Lune not in container |
| health | rate.py on a hand-built snapshot (SYNTHETIC numbers) | PASS | rc=0; WROTE /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts/health/reports/health_2026-12-14.md |
| health | rate.py output is labelled by the harness as synthetic only | PASS | numbers are made up to exercise the arithmetic, not real game data |
| market | lifecycle.py on a SYNTHETIC scan JSON | PASS | rc=0 st Game 3 / 5,000 / 0.8 / 2026-01-01 / 3 / synthetic test row / / 10 / Test Game 4 / 6,000,000 / 0.8 / 2026-01-01 / |
| orchestrator | run_log.py init (solo) | PASS | rc=0; some other kind of run, because there is no other kind of run. |
| orchestrator | run_log.py start --help | PASS | usage: run_log.py start [-h] [--dir DIR] [--run RUN] --stage STAGE |
| orchestrator | run_log.py status | PASS | rc=0; no stage currently running |
| orchestrator | run_log.py report | PASS | rc=0;   none |
| orchestrator | 8 workflow files (index + seven adapted agents) | PASS | 00-coordination.md, 01-market-scout.md, 02-map.md, 03-ui.md, 04-animation.md, 05-mesh-brief.md, 06-vfx-brief.md, 07-sfx- |
| orchestrator | 7 original agent files preserved verbatim | PASS | 7 files |
| orchestrator | every script the workflows name exists | PASS |  |
| create-roblox-game | new_game.py finds the sibling roblox-code skill (path patch) | PASS | rc=0;   python /mnt/skills/user/create-roblox-game/scripts/validate.py |
| create-roblox-game | design/game.json created | PASS |  |
| create-roblox-game | validate.py fails while the contract has TODOs (gate works) | PASS | rc=1 |
| create-roblox-game | section.py --help | PASS | usage: section.py [-h] {brief,resume,handoff,close,approve} ... |
| create-roblox-game | preflight.py is disabled (probed Studio and the Open Cloud API) | PASS | rc=3 |
| create-roblox-game | mobile_env_check.py (replacement, no network) | PASS | python 3.13.18   output folder: /tmp/claude-0/s/459718129191/scratchpad/work/finalA/artifacts |
| hygiene | create-roblox-game: running the scripts did not write into the skill folder | PASS |  |
| hygiene | game-feasibility: running the scripts did not write into the skill folder | PASS |  |
| hygiene | roblox-animation: running the scripts did not write into the skill folder | PASS |  |
| hygiene | roblox-build-orchestrator: running the scripts did not write into the skill folder | PASS |  |
| hygiene | roblox-code: running the scripts did not write into the skill folder | PASS |  |
| hygiene | roblox-cutscene: running the scripts did not write into the skill folder | PASS |  |
| hygiene | roblox-game-health: running the scripts did not write into the skill folder | PASS |  |
| hygiene | roblox-game-ideas: running the scripts did not write into the skill folder | PASS |  |
| hygiene | roblox-liveops: running the scripts did not write into the skill folder | PASS |  |
| hygiene | roblox-map: running the scripts did not write into the skill folder | PASS |  |
| hygiene | roblox-market-research: running the scripts did not write into the skill folder | PASS |  |
| hygiene | roblox-ui: running the scripts did not write into the skill folder | PASS |  |


### Run B differences (no scipy, no real Luau analyzer)

| Group | Check | Run A | Run B | Reason |
|---|---|---|---|---|
| map | build_map.py meadow_island -> outputs folder | PASS | EXPECTED-UNSUPPORTED | needs scipy, which this container lacks (observed: ModuleNotFoundError) |
| map | checks_terrain.py --selftest | PASS | EXPECTED-UNSUPPORTED | needs scipy, which this container lacks (observed: ModuleNotFoundError) |
| ui | glyphs.py (local vector icons) | PASS | EXPECTED-UNSUPPORTED | needs scipy, which this container lacks (observed: ModuleNotFoundError) |
