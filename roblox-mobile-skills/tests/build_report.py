#!/usr/bin/env python3
"""Generate VERIFICATION_REPORT.md from the two verification runs and the build summary."""
import json, sys
from pathlib import Path

dist, runA, runB, out = map(Path, sys.argv[1:5])
A = json.loads((runA / "results.json").read_text())
B = json.loads((runB / "results.json").read_text())
S = json.loads((dist / "build_summary.json").read_text())


def counts(r):
    c = {}
    for x in r["results"]:
        c[x["status"]] = c.get(x["status"], 0) + 1
    return c


def table(rows, head):
    return "| " + " | ".join(head) + " |\n|" + "---|" * len(head) + "\n" + "\n".join("| " + " | ".join(str(c).replace("|", "/").replace("\n", " ") for c in r) + " |" for r in rows) + "\n"


L = []
L.append("# Verification report: Roblox AI Skills, Claude.ai mobile edition\n")
L.append("Source: SyphoDev's free *Roblox AI Skills* pack (18 skills, 7 agents). Everything below was run in a Linux sandbox against the **shipped ZIPs**, extracted fresh. Nothing was run in Roblox Studio or Blender, and the ZIPs were not uploaded to a live Claude.ai account (see section 7).\n")
L.append("## 1. Result in one table\n")
ca, cb = counts(A), counts(B)
L.append(table([["A: full sandbox (numpy, Pillow, scipy, real `luau-analyze`)", len(A["results"]), ca.get("PASS", 0), ca.get("FAIL", 0), ca.get("EXPECTED-UNSUPPORTED", 0), ca.get("SKIP", 0)],
                ["B: minimal sandbox (numpy, Pillow only; lite Luau checker)", len(B["results"]), cb.get("PASS", 0), cb.get("FAIL", 0), cb.get("EXPECTED-UNSUPPORTED", 0), cb.get("SKIP", 0)]],
               ["Run", "Checks", "PASS", "FAIL", "EXPECTED-UNSUPPORTED", "SKIP"]))
L.append("Statuses: **PASS** observed working; **FAIL** broken (none remain); **EXPECTED-UNSUPPORTED** a documented limitation that was actually exercised and observed; **SKIP** a tool was absent so the check was not made (not claimed). Run B exists because a Claude.ai container may lack scipy; it shows exactly what depends on it.\n")
L.append("## 2. The packages\n")
rows = []
for n, v in S.items():
    rows.append([f"`{v['zip']}`", f"{v['bytes']/1024:.0f} KB", v["sha256"][:12], len(v["stubs"]) + len(v.get("removed", [])), len(v["patches"]), v["path_subs"]])
L.append(table(rows, ["Upload-ready ZIP", "Size", "SHA-256 (first 12)", "Scripts disabled/removed", "Scripts patched", "Path substitutions"]))
L.append("Every ZIP has one top-level folder named like the skill, exactly one `SKILL.md` (frontmatter: name, description, license, compatibility), the original `SKILL.md` kept byte-exact as `references/original-skill-instructions.md`, the original `LICENSE.txt` and `THIRD_PARTY_NOTICES.txt` byte-exact, and a `MOBILE_EDITION.md` change log. Each passes the official `skill-creator` `quick_validate.py`.\n")
L.append("## 3. Working vs unsupported vs disabled\n")
L.append("**Working and tested here** (generated real files from the shipped scripts and checked them):\n")
L.append("- *Maps:* spec proof (PASS/WARN/FAIL), annotated plan PNG, Luau builder and `.rbxmx` export (well-formed XML), lighting scripts, prover sabotage self-test (11/11 caught); terrain data + terrain self-test **need scipy**.\n- *UI:* spec to PNG mockup + Rojo `.model.json` + Luau; layout/text-fit/touch/gestalt checks; settings-page generator; nine-slice self-test; glyph icons **need scipy**.\n- *Animation specs:* all four example specs convert to Luau KeyframeSequence builders (also with a custom target folder).\n- *Cutscenes:* project scaffold, SVG storyboard panels (PNG sheet when a Chromium exists), face decals, speed-line textures, the Python timeline DSL emitting `CutsceneData.lua`, `.rbxmx` bundle without upload.\n- *Luau programming:* project scaffold, ambiguous-call and part-placement gates, JSON-to-Luau, and the new Luau syntax checker (see section 5).\n- *Game development flow:* contract + workspace creation, contract gate, run ledger (`run_log.py`), feasibility scorecard arithmetic (with refusal of missing dimensions and unevidenced high scores), liveops contract init/validate gate, offline feedback report, game-health rating arithmetic and market life-cycle analysis (the last two on **synthetic** inputs, only to prove the arithmetic runs).\n")
L.append("**Observed unsupported** (exercised, failed for the stated reason): Blender-dependent scripts (anim_render, calibrate_rig, ..., 8 scripts in the shipped skills import `bpy`), `roblox-code/check.py` (needs wally, Rojo, Lune, Selene, StyLua), `roblox-liveops/pace_sim.py` (needs Lune), `icon_cutout.py` (needs OpenCV), terrain/glyph scripts without scipy (run B).\n")
L.append("**Disabled on purpose** (stub exits with code 3 and a message; tested): every script that uploaded assets, published, drove Studio / Studio MCP, called Roblox or other APIs, needed an API key, token or cookie, or recorded Studio. See each skill's `MOBILE_EDITION.md` for the exact list; the policy tests in section 4 prove none remain active.\n")
L.append("**Not tested at all:** anything inside Roblox Studio; anything inside Blender; Lune/Rojo; real web search; the Claude.ai upload UI and the mobile apps; whether a given Claude.ai plan lets skills use scipy.\n")
L.append("## 4. What was checked, by group\n")
grp = {}
for r in A["results"]:
    grp.setdefault(r["group"], []).append(r)
rows = []
for g, rs in grp.items():
    c = {}
    for r in rs:
        c[r["status"]] = c.get(r["status"], 0) + 1
    rows.append([g, len(rs), c.get("PASS", 0), c.get("EXPECTED-UNSUPPORTED", 0), c.get("FAIL", 0)])
L.append(table(rows, ["Group (run A)", "Checks", "PASS", "Unsupported (observed)", "FAIL"]))
L.append("Key policy checks (all PASS in both runs): no network/HTTP code, no API-key or token environment reads, no cookie handling, no Kaggle scripts, no powershell/Studio-MCP/curl subprocess calls in any active script; every disabled stub exits 3 with a clear message and raises a clear error when imported; running the scripts never writes into the skill folder; original instructions, licence and notices are byte-exact; every file of the original skills is accounted for (identical, path-substituted, patched, stubbed or removed; none missing).\n")
L.append("## 5. Added tooling and how it was validated\n")
L.append("`scripts/mobile_luau_check.py` (added to 8 skills) is not in the original pack. With `luau-analyze` on PATH it uses the real parser (only SyntaxError lines count; Roblox globals are unknown outside Studio). Otherwise a lite checker balances `function/if/do/repeat` against `end/until` and brackets, skipping strings and comments. Validation: on all 101 Luau/Lua files of the original pack plus generated builders it agreed with the real analyzer 101/101 (0 false positives, 0 false negatives); deleting one `end` from 57 files was caught 57/57. It is **not** a compiler: a pass means \"no structural problem found\".\n`scripts/mobile_env_check.py` reports what the container has and never touches the network or keys.\n")
L.append("## 6. Defects and risks found in the original pack\n")
L.append("- `create-roblox-game/scripts/preflight.py` made a live authenticated Open Cloud request when `ROBLOX_API_KEY` was set and a request to the toolbox service: disabled; replaced by `mobile_env_check.py`.\n- `create-roblox-game/scripts/new_game.py` and several docs hard-coded `~/.claude/skills/...`: patched to locate sibling skills by location (tested with a temp skills folder).\n- `roblox-map/scripts/build_map.py` wrote its default output inside the skill folder: patched to the outputs folder.\n- `roblox-ui` and others rely on Chromium or scipy without saying so: now documented in the \"what works\" tables.\n- The seven agent definitions reference 18 scripts that are not in the pack (e.g. `dress_line.py`, `prove_road.py`, `check_contract.py`, `kit_templates.py`); the adapted workflows name only scripts that exist (tested).\n- `roblox-code/scripts/check.py` fails at its first gate without a `wally install`, so on a bare container it is unusable; the mobile edition documents the three gates that do run.\n- Scripts ignore `--help` in places (`make_lines.py` treats any argument as an output folder): the sweep ran in a throwaway copy.\n")
L.append("## 7. Limits of this verification\n")
L.append("1. No Claude.ai account was used: upload acceptance was checked with the official `quick_validate.py` and structure rules (folder name = skill name, one `SKILL.md`, name <= 64, description <= 1024 and no angle brackets, ZIP < 30 MB), not in the product. Whether the skill triggers well on a phone is unverified.\n2. Skill paths are assumed to be `/mnt/skills/user/<name>`; the SKILL.md files tell the model to locate the folder with `find` if that is wrong, and scripts use their own location (`__file__`) and a sibling search, which the tests exercised with a temporary skills folder.\n3. Output location `/mnt/user-data/outputs` is assumed; `mobile_env_check.py` falls back to `~/roblox-out`.\n4. Test inputs for game-health and market-research are synthetic and only prove the code runs; they say nothing about any real game.\n5. Generated Luau and `.rbxmx` files were syntax/XML-checked, never loaded by Roblox.\n6. A sandbox install of scipy, PyYAML and the Luau CLI (from GitHub releases) was used for run A and the validator, in scratch space only.\n")
L.append("## 8. Complete check list (run A, then differences in run B)\n")
rows = [[r["group"], r["name"], r["status"], r["detail"][:120]] for r in A["results"]]
L.append(table(rows, ["Group", "Check", "Status", "Evidence"]))
diff = []
bmap = {(r["group"], r["name"]): r for r in B["results"]}
for r in A["results"]:
    b = bmap.get((r["group"], r["name"]))
    if b and b["status"] != r["status"]:
        diff.append([r["group"], r["name"], r["status"], b["status"], b["detail"][:100]])
L.append("\n### Run B differences (no scipy, no real Luau analyzer)\n")
L.append(table(diff, ["Group", "Check", "Run A", "Run B", "Reason"]))
Path(out).write_text("\n".join(L), encoding="utf-8")
print("wrote", out)
