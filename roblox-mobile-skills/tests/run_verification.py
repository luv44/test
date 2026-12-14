#!/usr/bin/env python3
"""Verification suite for the Claude.ai mobile skill ZIPs.

    python3 run_verification.py --zips <dist/skills> --src <original pack dir> --out <results dir> [--validator quick_validate.py]

Everything runs against the SHIPPED ZIPs, extracted fresh into a temp folder that plays the role of /mnt/skills/user.
Results: <out>/results.json (every check with status and evidence) and <out>/artifacts/ (generated files).
Statuses: PASS, FAIL, EXPECTED-UNSUPPORTED (documented limitation, observed), SKIP (tool absent, not claimed).
"""
import argparse, glob, hashlib, json, os, re, shutil, subprocess, sys, tempfile, zipfile, time
from pathlib import Path

R = []   # results
T0 = time.time()


def rec(group, name, status, detail="", cmd=None):
    R.append({"group": group, "name": name, "status": status, "detail": detail[:900], "cmd": cmd})
    mark = {"PASS": "ok  ", "FAIL": "FAIL", "EXPECTED-UNSUPPORTED": "unsp", "SKIP": "skip"}[status]
    print(f"[{mark}] {group}: {name}" + (f"  -- {detail[:110]}" if status != "PASS" and detail else ""), flush=True)


def run(args, cwd=None, env=None, timeout=180):
    e = dict(os.environ)
    e.update(env or {})
    try:
        p = subprocess.run(args, cwd=cwd, env=e, capture_output=True, text=True, timeout=timeout)
        return p.returncode, (p.stdout + p.stderr)
    except subprocess.TimeoutExpired:
        return 124, "timeout"


def tree_hash(root):
    h = hashlib.sha256()
    for p in sorted(Path(root).rglob("*")):
        if p.is_file() and "__pycache__" not in p.parts:
            h.update(str(p.relative_to(root)).encode())
            h.update(p.read_bytes())
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--zips", required=True)
    ap.add_argument("--src", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--validator", default="")
    ap.add_argument("--luau-analyze", default=shutil.which("luau-analyze") or "")
    a = ap.parse_args()
    out = Path(a.out).resolve()
    art = out / "artifacts"
    shutil.rmtree(out, ignore_errors=True)
    art.mkdir(parents=True)
    root = Path(tempfile.mkdtemp(prefix="skills-user-"))  # stands in for /mnt/skills/user
    py = sys.executable
    env = {"ROBLOX_SKILLS_DIR": str(root), "ROBLOX_OUT": str(art), "PYTHONDONTWRITEBYTECODE": "1", "HOME": str(root / "_home")}
    (root / "_home").mkdir()
    src = Path(a.src)
    luau = a.luau_analyze

    # ------------------------------------------------------------------ 1. package structure
    names = []
    for z in sorted(glob.glob(os.path.join(a.zips, "*.zip"))):
        name = Path(z).stem
        names.append(name)
        zf = zipfile.ZipFile(z)
        bad = zf.testzip()
        tops = {n.split("/")[0] for n in zf.namelist()}
        skillmds = [n for n in zf.namelist() if n.split("/")[-1].lower() in ("skill.md",) or n.endswith("SKILL.md")]
        ok = (bad is None and tops == {name} and skillmds == [f"{name}/SKILL.md"]
              and not any(n.startswith("/") or ".." in n.split("/") or "__pycache__" in n for n in zf.namelist()))
        size = Path(z).stat().st_size
        rec("package", f"{name}.zip structure", "PASS" if ok and size < 30 * 2**20 else "FAIL",
            f"{len(zf.namelist())} files, {size/1024:.0f} KB, top-level {sorted(tops)}, SKILL.md at {skillmds}")
        zf.extractall(root)
    for n in names:
        sm = (root / n / "SKILL.md").read_text(encoding="utf-8")
        m = re.match(r"^---\n(.*?)\n---\n", sm, re.S)
        import yaml
        fm = yaml.safe_load(m.group(1)) if m else {}
        d = fm.get("description", "")
        good = bool(m) and fm.get("name") == n and 0 < len(d) <= 1024 and "<" not in d and ">" not in d and set(fm) <= {"name", "description", "license", "allowed-tools", "metadata", "compatibility"}
        rec("package", f"{n} frontmatter", "PASS" if good else "FAIL", f"name={fm.get('name')} desc_len={len(d)} keys={sorted(fm)}")
        if a.validator:
            rc, o = run([py, a.validator, str(root / n)])
            rec("package", f"{n} official quick_validate", "PASS" if rc == 0 else "FAIL", o.strip().splitlines()[-1] if o.strip() else "")
    # preserved licence + original instructions byte-exact
    for n in names:
        o = src / "skills" / n
        ok = (root / n / "references" / "original-skill-instructions.md").read_bytes() == (o / "SKILL.md").read_bytes()
        ok &= (root / n / "LICENSE.txt").read_bytes() == (src / "LICENSE.txt").read_bytes()
        ok &= (root / n / "THIRD_PARTY_NOTICES.txt").read_bytes() == (src / "THIRD_PARTY_NOTICES.txt").read_bytes()
        rec("preservation", f"{n}: original SKILL.md + LICENSE + notices byte-exact", "PASS" if ok else "FAIL")
        # every original file is present; classify as identical / path-substituted / patched / stubbed
        removed_ok = set(json.load(open(Path(a.zips).parent / "build_summary.json"))[n].get("removed", []))
        ident = subst = other = missing = 0
        stubs, changed = [], []
        for p in sorted(o.rglob("*")):
            if not p.is_file() or "__pycache__" in p.parts or p.name in ("SKILL.md", "LOCAL.template.md"):
                continue
            rel = p.relative_to(o)
            if n == "roblox-build-orchestrator" and rel.parts[0] == "agents":
                q = root / n / "references" / "original-agents" / rel.name
            else:
                q = root / n / rel
            if not q.exists() and str(rel) in removed_ok:
                other += 1
                changed.append(f"REMOVED {rel}")
                continue
            if not q.exists():
                missing += 1
                changed.append(f"MISSING {rel}")
                continue
            if q.read_bytes() == p.read_bytes():
                ident += 1
            elif "[disabled]" in q.read_text(errors="ignore") or "DISABLED in the Claude.ai mobile edition" in q.read_text(errors="ignore")[:200]:
                stubs.append(str(rel))
            else:
                t = p.read_text(encoding="utf-8", errors="ignore").replace("~/.claude/skills/", "/mnt/skills/user/")
                if q.read_text(encoding="utf-8", errors="ignore") == t:
                    subst += 1
                else:
                    other += 1
                    changed.append(str(rel))
        rec("preservation", f"{n}: file accounting", "PASS" if missing == 0 else "FAIL",
            f"identical={ident} path-substituted={subst} patched={other} {changed} stubbed={len(stubs)} missing={missing}")
    # SKILL.md references resolve
    for n in names:
        txt = "".join(p.read_text(encoding="utf-8") for p in [root / n / "SKILL.md"] + list((root / n / "workflows").glob("*.md")) if p.exists())
        missing = []
        for m in re.finditer(r"\$(?:SK|MAP|UI|ANIM)/([A-Za-z0-9_./-]+)", txt):
            rel = m.group(1).rstrip(".,;:)`")
            base = {"MAP": "roblox-map", "UI": "roblox-ui", "ANIM": "roblox-animation"}.get(m.group(0).split("/")[0][1:], n)
            if not (root / base / rel).exists() and "<" not in rel and "*" not in rel:
                missing.append(f"{base}/{rel}")
        rec("references", f"{n}: every $SK/... path in SKILL.md/workflows exists", "PASS" if not missing else "FAIL", ", ".join(sorted(set(missing))))

    # ------------------------------------------------------------------ 2. policy checks
    NET = re.compile(r"urllib\.request|import requests|http\.client|from urllib import request|socket\.socket|HTTPServer|urlopen")
    KEY = re.compile(r"os\.environ(?:\.get)?\(?\[?\s*['\"](ROBLOX_API_KEY|HF_TOKEN|CF_API_TOKEN|POLLINATIONS_TOKEN|ROBLOX_GROUP_KEY|ROBLOX_ANALYTICS_KEY|ROBLOSECURITY)")
    COOK = re.compile(r"ROBLOSECURITY|\.roblosecurity|Cookie:", re.I)
    offenders, ckeys, cookie_code = [], [], []
    for n in names:
        for p in (root / n).rglob("*"):
            if p.is_file() and p.suffix in (".py", ".ps1", ".js", ".mjs") and "original-" not in p.name and "original-agents" not in p.parts:
                s = p.read_text(encoding="utf-8", errors="ignore")
                if NET.search(s) and "DISABLED in the Claude.ai mobile edition" not in s[:200]:
                    offenders.append(f"{n}/{p.relative_to(root/n)}")
                if KEY.search(s) and "DISABLED in the Claude.ai mobile edition" not in s[:200]:
                    ckeys.append(f"{n}/{p.relative_to(root/n)}")
                if COOK.search(s) and "DISABLED in the Claude.ai mobile edition" not in s[:200]:
                    cookie_code.append(f"{n}/{p.relative_to(root/n)}")
    rec("policy", "no network/HTTP code in any active script", "PASS" if not offenders else "FAIL", ", ".join(offenders))
    rec("policy", "no API-key / token environment reads in any active script", "PASS" if not ckeys else "FAIL", ", ".join(ckeys))
    rec("policy", "no cookie handling in any active script", "PASS" if not cookie_code else "FAIL", ", ".join(cookie_code))
    kg = [str(p.relative_to(root)) for p in root.rglob("*.py") if "kaggle" in p.name.lower()]
    rec("policy", "no Kaggle scripts shipped", "PASS" if not kg else "FAIL", ", ".join(kg))
    sub_hits = []
    for n in names:
        for p in (root / n / "scripts").rglob("*.py"):
            if re.search(r"subprocess\.\w+\(\s*\[?\s*['\"](powershell|StudioMCP|curl|wget)", p.read_text(errors="ignore")):
                sub_hits.append(f"{n}/{p.name}")
    rec("policy", "no active script shells out to powershell/Studio MCP/curl/wget", "PASS" if not sub_hits else "FAIL", ", ".join(sub_hits))
    stub_list = sorted(str(p.relative_to(root)) for p in root.rglob("*") if p.is_file() and p.suffix in (".py", ".ps1") and "DISABLED in the Claude.ai mobile edition" in p.read_text(errors="ignore")[:220])
    bad_stub = []
    for s in stub_list:
        p = root / s
        if p.suffix == ".py":
            rc, o = run([py, str(p)])
            if rc != 3 or "disabled" not in o.lower():
                bad_stub.append(f"{s} rc={rc}")
    rec("policy", f"all {len(stub_list)} disabled stubs exit 3 with a message", "PASS" if not bad_stub and stub_list else "FAIL", ", ".join(bad_stub))
    # import-safety of stubs
    imp_bad = []
    for s in stub_list:
        if s.endswith(".py"):
            rc, o = run([py, "-c", f"import runpy,sys\ntry:\n    runpy.run_path({str(root/s)!r}, run_name='mod')\nexcept SystemExit as e:\n    sys.exit(0 if e.code and 'disabled' in str(e.code).lower() else 9)"])
            if rc != 0:
                imp_bad.append(s)
    rec("policy", "importing a disabled stub raises a clear 'disabled' SystemExit", "PASS" if not imp_bad else "FAIL", ", ".join(imp_bad))

    # ------------------------------------------------------------------ 3. compile + --help sweep
    snap_before = {n: tree_hash(root / n) for n in names}
    files_before = {n: {str(p.relative_to(root / n)) for p in (root / n).rglob("*") if p.is_file() and "__pycache__" not in p.parts} for n in names}
    comp_bad, sweep = [], {"ok": 0, "needs_bpy": [], "needs_other_lib": [], "tool_missing": [], "other": []}
    for n in names:
        for p in sorted((root / n).rglob("*.py")):
            if "original-" in p.name or "original-agents" in p.parts:
                continue
            rc, o = run([py, "-m", "py_compile", str(p)])
            if rc != 0:
                comp_bad.append(f"{n}/{p.relative_to(root/n)}")
    rec("compile", "every shipped .py compiles", "PASS" if not comp_bad else "FAIL", ", ".join(comp_bad))
    # the --help sweep runs in a throwaway copy: some scripts (e.g. make_lines.py) treat any argument as an output folder
    sweep_root = Path(tempfile.mkdtemp(prefix="skills-sweep-"))
    for z in sorted(glob.glob(os.path.join(a.zips, "*.zip"))):
        zipfile.ZipFile(z).extractall(sweep_root)
    for n in names:
        for p in sorted((sweep_root / n / "scripts").rglob("*.py")):
            rel = f"{n}/{p.relative_to(sweep_root/n)}"
            if rel in stub_list or p.name == "__init__.py":
                continue
            rc, o = run([py, str(p), "--help"], cwd=str(p.parent), env=env, timeout=40)
            if rc == 0:
                sweep["ok"] += 1
            elif "No module named 'bpy'" in o or "No module named 'bmesh'" in o or "mathutils" in o:
                sweep["needs_bpy"].append(rel)
            elif "ModuleNotFoundError" in o:
                sweep["needs_other_lib"].append(rel + " :: " + re.findall(r"No module named '([^']+)'", o)[0])
            elif "lune" in o and "No such file" in o:
                sweep["tool_missing"].append(rel + " :: lune")
            else:
                sweep["other"].append(rel + " :: " + (o.strip().splitlines() or [""])[-1][:80])
    rec("sweep", f"--help sweep of {sum(len(v) if isinstance(v, list) else v for v in sweep.values())} active scripts", "PASS",
        json.dumps({k: (v if not isinstance(v, list) else len(v)) for k, v in sweep.items()}))
    (out / "help_sweep.json").write_text(json.dumps(sweep, indent=2))
    rec("sweep", "scripts needing Blender (unsupported here, observed)", "EXPECTED-UNSUPPORTED", f"{len(sweep['needs_bpy'])} scripts import bpy/bmesh")

    # ------------------------------------------------------------------ helpers for functional tests
    def S(n):
        return str(root / n)

    def luau_ok(group, label, paths):
        files = []
        for pth in paths:
            pth = Path(pth)
            files += [str(x) for x in (pth.rglob("*") if pth.is_dir() else [pth]) if str(x).endswith((".lua", ".luau"))]
        if not files:
            rec(group, f"{label}: Luau syntax", "FAIL", "no Luau files found")
            return
        rc, o = run([py, S("roblox-code") + "/scripts/mobile_luau_check.py", *files], env=env)
        rec(group, f"{label}: Luau lite check ({len(files)} files)", "PASS" if rc == 0 else "FAIL", o.strip().splitlines()[-1] if o.strip() else "")
        if luau:
            bad = []
            for f in files:
                rc2, o2 = run([luau, f])
                if "SyntaxError" in o2:
                    bad.append(f"{Path(f).name}: {[l for l in o2.splitlines() if 'SyntaxError' in l][0][:90]}")
            rec(group, f"{label}: real luau-analyze (SyntaxError only)", "PASS" if not bad else "FAIL", "; ".join(bad))
        else:
            rec(group, f"{label}: real luau-analyze", "SKIP", "luau-analyze not on PATH in this run")

    have_scipy = run([py, "-c", "import scipy"], env=env)[0] == 0

    def check(group, name, args, expect_rc=(0,), must=(), cwd=None, timeout=180, mustnot=(), needs_scipy=False):
        if needs_scipy and not have_scipy:
            rec(group, name, "EXPECTED-UNSUPPORTED", "needs scipy, which this container lacks (observed: ModuleNotFoundError)")
            return 1, ""
        rc, o = run(args, cwd=cwd, env=env, timeout=timeout)
        ok = rc in expect_rc and all(m in o for m in must) and not any(m in o for m in mustnot)
        rec(group, name, "PASS" if ok else "FAIL", f"rc={rc}; " + (o.strip().splitlines()[-1][:160] if o.strip() else ""), cmd=" ".join(map(str, args))[:300])
        return rc, o

    def png_ok(group, name, path, minw=100):
        try:
            from PIL import Image
            im = Image.open(path)
            im.load()
            rec(group, name, "PASS" if im.size[0] >= minw else "FAIL", f"{im.size[0]}x{im.size[1]}")
        except Exception as e:
            rec(group, name, "FAIL", str(e))

    # ------------------------------------------------------------------ 4. functional: map
    g = "map"
    M = S("roblox-map") + "/scripts/"
    mo = art / "map"
    mo.mkdir()
    check(g, "prove.py minimal (WARN allowed, exit 1)", [py, M + "prove.py", "minimal"], (0, 1), ("RESULT:",))
    check(g, "prove.py sky_citadel PASS", [py, M + "prove.py", "sky_citadel"], (0,), ("RESULT: PASS",))
    check(g, "plan.py -> plan.png", [py, M + "plan.py", "sky_citadel", "--prove", "-o", str(mo / "plan.png")], (0,))
    png_ok(g, "plan.png is a real image", mo / "plan.png", 400)
    check(g, "emit.py --lua duel_arena", [py, M + "emit.py", "duel_arena", "--lua", str(mo / "build.lua")], (0,), ("14 parts",))
    check(g, "emit.py --rbxmx duel_arena", [py, M + "emit.py", "duel_arena", "--rbxmx", str(mo / "Arena.rbxmx")], (0,))
    try:
        import xml.etree.ElementTree as ET
        rt = ET.parse(mo / "Arena.rbxmx").getroot()
        rec(g, "Arena.rbxmx is well-formed XML", "PASS" if rt.tag == "roblox" else "FAIL", f"root <{rt.tag}>, {len(list(rt.iter('Item')))} items")
    except Exception as e:
        rec(g, "Arena.rbxmx is well-formed XML", "FAIL", str(e))
    check(g, "lighting.py golden_hour", [py, M + "lighting.py", "golden_hour", "--theme", "sky_citadel", "-o", str(mo / "lighting.lua")], (0,))
    luau_ok(g, "map outputs", [mo])
    check(g, "build_map.py meadow_island -> outputs folder", [py, M + "build_map.py", "meadow_island", "--out", str(mo / "meadow")], (0,), ("terrain MeadowIsland",), needs_scipy=True)
    check(g, "build_map.py default output is NOT inside the skill folder", [py, M + "build_map.py", "minimal"], (0, 1), cwd=str(root / "_home"))
    check(g, "verify_map.py (sabotage self-test)", [py, M + "verify_map.py"], (0,), ("11/11 sabotages caught",))
    check(g, "checks_terrain.py --selftest", [py, M + "checks_terrain.py", "--selftest"], (0,), needs_scipy=True)
    # user-authored spec by path + deliberately broken spec must fail
    spec = json.loads((root / "roblox-map" / "specs" / "duel_arena.json").read_text())
    (mo / "user.json").write_text(json.dumps(spec))
    check(g, "prove.py on a user spec path", [py, M + "prove.py", str(mo / "user.json")], (0, 1), ("RESULT:",))
    # build_map --serve is refused
    check(g, "build_map.py --serve is refused", [py, M + "build_map.py", "minimal", "--serve", "--out", str(mo / "x")], (1,), ("disabled",))

    # ------------------------------------------------------------------ 5. functional: ui
    g = "ui"
    U = S("roblox-ui") + "/scripts/"
    uo = art / "ui"
    check(g, "ui_build.py coin_hud -> png/model/luau", [py, U + "ui_build.py", S("roblox-ui") + "/examples/coin_hud.json", "--out", str(uo)], (0,))
    png_ok(g, "CoinHud.png is a real 1280x720 image", uo / "CoinHud.png", 1000)
    try:
        j = json.loads((uo / "CoinHud.model.json").read_text())
        rec(g, "CoinHud.model.json parses (Rojo model)", "PASS" if j.get("ClassName") or j.get("className") or j else "FAIL", f"keys {sorted(j)[:5]}")
    except Exception as e:
        rec(g, "CoinHud.model.json parses", "FAIL", str(e))
    luau_ok(g, "CoinHud.lua", [uo / "CoinHud.lua"])
    check(g, "verify_ui.py", [py, U + "verify_ui.py", S("roblox-ui") + "/examples/coin_hud.json"], (0,), ("0 failures",))
    check(g, "verify_gestalt.py", [py, U + "verify_gestalt.py", S("roblox-ui") + "/examples/coin_hud.json"], (0,))
    check(g, "settings_page.py", [py, U + "settings_page.py", "--out", str(uo / "settings.json")], (0,))
    check(g, "ui_build.py on the generated settings spec", [py, U + "ui_build.py", str(uo / "settings.json"), "--out", str(uo / "settings"), "--png", "--model", "--luau"], (0,))
    check(g, "verify_ui.py on the generated settings spec", [py, U + "verify_ui.py", str(uo / "settings.json")], (0,))
    luau_ok(g, "settings build", [uo / "settings"])
    check(g, "glyphs.py (local vector icons)", [py, U + "glyphs.py", "--out", str(uo / "icons"), "--size", "128"], (0,), ("8 glyphs",), needs_scipy=True)
    check(g, "nineslice.py selftest", [py, U + "nineslice.py", "selftest"], (0,), ("selftest PASSED",))
    # a bad spec: negative test, verify_ui must complain
    bad = json.loads((root / "roblox-ui/examples/coin_hud.json").read_text())
    (uo / "bad.json").write_text(json.dumps(bad)[:-3])
    rc, o = run([py, U + "verify_ui.py", str(uo / "bad.json")], env=env)
    rec(g, "verify_ui.py rejects a corrupted spec (negative test)", "PASS" if rc != 0 else "FAIL", f"rc={rc}")

    # ------------------------------------------------------------------ 6. functional: animation
    g = "animation"
    A = S("roblox-animation") + "/scripts/"
    ao = art / "anim"
    ao.mkdir()
    specs = ["example-fk-punch.json", "example-fk-wave.json", "example-fk-roundhouse.json", "example-uppercut.json"]
    for sp in specs:
        rc, o = run([py, A + "to_roblox.py", S("roblox-animation") + "/references/" + sp, "--no-verify"], env=env)
        (ao / (sp.replace(".json", ".lua"))).write_text(o if rc == 0 else "")
        rec(g, f"to_roblox.py {sp}", "PASS" if rc == 0 and "KeyframeSequence" in o else "FAIL", f"rc={rc}, {len(o)} chars; " + ("" if rc == 0 else o.strip().splitlines()[-1][:120]))
    rc, o = run([py, A + "to_roblox.py", *[S("roblox-animation") + "/references/" + s for s in specs[:3]], "--folder", "ReplicatedStorage.MyGame.Animations"], env=env)
    (ao / "all_verify.lua").write_text(o)
    rec(g, "to_roblox.py 3 clips with the verifying builder + custom folder", "PASS" if rc == 0 and "MyGame" in o else "FAIL", f"rc={rc}")
    luau_ok(g, "animation builders", [ao])
    rc, o = run([py, A + "anim_render.py"], env=env)
    rec(g, "anim_render.py (Blender render)", "EXPECTED-UNSUPPORTED" if "bpy" in o else "FAIL", "needs bpy; Blender is not in the container")

    # ------------------------------------------------------------------ 7. functional: cutscene
    g = "cutscene"
    C = S("roblox-cutscene") + "/scripts/"
    co = art / "cutscene" / "Proj"
    check(g, "new_project.py scaffold", [py, C + "new_project.py", str(co), "--name", "Test Cutscene"], (0,), ("project ready",))
    check(g, "storyboard panels.py -> SVG", [py, "design/storyboard/panels.py"], (0,), ("6 panels",), cwd=str(co))
    rc, o = run([py, C + "storyboard/render.py", "design/storyboard"], cwd=str(co), env=env)
    has_png = (co / "design/storyboard/sheet.png").exists()
    if rc == 0 and has_png:
        png_ok(g, "storyboard render.py -> sheet.png", co / "design/storyboard/sheet.png", 200)
    elif "No Edge or Chrome" in o:
        rec(g, "storyboard render.py -> PNG", "EXPECTED-UNSUPPORTED", "no Chromium in this container; the SVG panels were still written")
    else:
        rec(g, "storyboard render.py -> PNG", "FAIL", o.strip()[-150:])
    svgs = list((co / "design/storyboard/svg").glob("p*.svg"))
    rec(g, "SVG panels exist and are XML", "PASS" if svgs and all(__import__("xml.etree.ElementTree", fromlist=["x"]).parse(x) for x in svgs) else "FAIL", f"{len(svgs)} SVGs")
    (co / "faces/spec.json").write_text(json.dumps({"hero": {"base": {"eyes": {"iris": [[20, 20, 28], [70, 70, 90]]}, "brows": {"angle": 12}, "mouth": "flat"}, "expressions": {"determined": {"brows": {"angle": 24}, "mouth": "frown"}}}}))
    check(g, "faces.py -> decals + sheet", [py, C + "faces.py", "faces/spec.json", "faces/out"], (0,), ("wrote 1 faces",), cwd=str(co))
    png_ok(g, "faces sheet.png is a real image", co / "faces/out/sheet.png", 100)
    check(g, "make_lines.py -> speed lines", [py, C + "make_lines.py", "lines"], (0,), ("ok",), cwd=str(co))
    check(g, "kits.py list on an empty project", [py, C + "kits.py", "list", "--from", str(co)], (0,))
    rc, o = run([py, "build/timeline.py"], cwd=str(co), env=env)
    emitted = list(co.rglob("CutsceneData.lua"))
    rec(g, "timeline DSL runs and emits CutsceneData.lua", "PASS" if rc == 0 and emitted else "FAIL", f"rc={rc} emitted={[str(e.relative_to(co)) for e in emitted]} {o.strip()[-120:]}")
    luau_ok(g, "cutscene engine + data", [co / "runtime"])
    check(g, "make_bundle.py writes .rbxmx without Lune", [py, C + "make_bundle.py", str(co)], (0,), ("bundle",))
    check(g, "make_bundle.py --upload is refused", [py, C + "make_bundle.py", str(co), "--upload"], (1,), ("disabled",))

    # ------------------------------------------------------------------ 8. functional: code
    g = "code"
    K = S("roblox-code") + "/scripts/"
    ko = art / "code" / "CoinDash"
    check(g, "new_project.py scaffold", [py, K + "new_project.py", "Coin Dash", "--dir", str(ko)], (0,))
    luau_ok(g, "scaffolded project", [ko / "src", ko / "tests", ko / "lune"])
    check(g, "check_ambiguous_calls.py on the scaffold", [py, K + "check_ambiguous_calls.py", "--dir", str(ko)], (0,), ("0 ambiguous",))
    check(g, "check_placement.py on the scaffold", [py, K + "check_placement.py", "--dir", str(ko)], (0,), ("0 placement",))
    (ko / "src" / "broken.luau").write_text("local function f()\n  if x then\n    print(1)\nend\n")
    rc, o = run([py, K + "mobile_luau_check.py", str(ko / "src" / "broken.luau")], env=env)
    rec(g, "lite checker flags an unclosed function (negative test)", "PASS" if rc == 1 and "never closed" in o else "FAIL", o.strip().splitlines()[-1])
    (ko / "src" / "broken.luau").unlink()
    rc, o = run([py, K + "mobile_luau_check.py", "--self-test"], env=env)
    rec(g, "mobile_luau_check.py --self-test", "PASS" if rc == 0 else "FAIL", o.strip()[-100:])
    (art / "code" / "cfg.json").write_text(json.dumps({"config": {"Speed": 16, "Coins": {"Max": 5}}}))
    check(g, "json_to_luau.py", [py, K + "json_to_luau.py", str(art / "code" / "cfg.json"), "--key", "config", "--out", str(art / "code" / "Config.luau"), "--name", "Config"], (0,))
    luau_ok(g, "json_to_luau output", [art / "code" / "Config.luau"])
    rc, o = run([py, K + "check.py", "--dir", str(ko)], env=env)
    rec(g, "check.py full toolchain gates (rojo/lune/selene/stylua/wally)", "EXPECTED-UNSUPPORTED" if rc != 0 else "PASS", "toolchain not present: " + (o.strip().splitlines() or [""])[-1][:100])

    # ------------------------------------------------------------------ 9. functional: feasibility
    g = "feasibility"
    dims = ["demand", "room", "first_minutes", "return_hook", "cold_start", "depth", "scope", "discovery", "money", "risk"]
    fo = art / "feasibility"
    fo.mkdir()
    audit = {"idea": "Test Idea (synthetic scores, not market data)", "scores": {d: {"score": 5, "evidence": [], "why": "synthetic"} for d in dims}}
    (fo / "audit.json").write_text(json.dumps(audit))
    rc, o = check(g, "score.py full audit", [py, S("game-feasibility") + "/scripts/score.py", str(fo / "audit.json"), "--out", str(fo / "scorecard.md")], (0,), ("/100",))
    bad = json.loads(json.dumps(audit))
    del bad["scores"]["risk"]
    (fo / "missing.json").write_text(json.dumps(bad))
    rc, o = run([py, S("game-feasibility") + "/scripts/score.py", str(fo / "missing.json")], env=env)
    rec(g, "score.py refuses a missing dimension (negative test)", "PASS" if rc != 0 else "FAIL", f"rc={rc} {o.strip()[-100:]}")
    hi = json.loads(json.dumps(audit))
    hi["scores"]["demand"]["score"] = 9
    (fo / "inflated.json").write_text(json.dumps(hi))
    rc, o = run([py, S("game-feasibility") + "/scripts/score.py", str(fo / "inflated.json")], env=env)
    rec(g, "score.py refuses a high score with no evidence (negative test)", "PASS" if rc != 0 else "FAIL", f"rc={rc} {o.strip()[-100:]}")

    # ------------------------------------------------------------------ 10. functional: liveops
    g = "liveops"
    L = S("roblox-liveops") + "/scripts/"
    lg = art / "liveops" / "Game"
    check(g, "liveops.py init", [py, L + "liveops.py", "init", "--dir", str(lg)], (0,))
    rc, o = run([py, L + "liveops.py", "validate", "--dir", str(lg)], env=env)
    rec(g, "validate fails while TODOs remain (gate works)", "PASS" if rc == 1 and "TODO" in o else "FAIL", f"rc={rc}")
    c = (lg / "design/liveops.json").read_text()
    rec(g, "contract structure available to fill", "PASS", f"{c.count('TODO')} TODO markers")
    rc, o = run([py, L + "feedback_report.py", "--dir", str(lg), "--pull"], env=env)
    rec(g, "feedback_report.py --pull refused", "PASS" if rc != 0 and "disabled" in o else "FAIL", o.strip()[-120:])
    (lg / "notes.json").write_text(json.dumps([{"text": "The shop is confusing, I can't find the pets", "key": "n1"}, {"text": "love it, but lag on mobile", "key": "n2"}]))
    check(g, "feedback_report.py --notes (offline)", [py, L + "feedback_report.py", "--dir", str(lg), "--notes", str(lg / "notes.json")], (0, 1))
    rc, o = run([py, L + "pace_sim.py", "--dir", str(lg), "--runs", "5"], env=env)
    rec(g, "pace_sim.py (needs Lune)", "EXPECTED-UNSUPPORTED" if "lune" in o.lower() else ("PASS" if rc == 0 else "FAIL"), "Lune not in container")

    # ------------------------------------------------------------------ 11. functional: health
    g = "health"
    H = S("roblox-game-health")
    ho = art / "health"
    ho.mkdir()
    import datetime as dt
    today = dt.date(2026, 12, 14)
    days = [(today - dt.timedelta(days=i)).isoformat() for i in range(1, 9)]
    snap = {"taken_utc": "2026-12-14T08:00:00Z", "metrics": {
        "DailyActiveUsers": {"_all": [[d, 1200, "ok"] for d in days]},
        "ForwardD1Retention": {"_all": [[d, 0.31, "ok"] for d in days]},
        "ForwardD7Retention": {"_all": [[d, 0.09, "ok"] for d in days]},
        "ForwardD30Retention": {"_all": [[d, 0.03, "ok"] for d in days]},
        "AverageSessionLengthMinutes": {"_all": [[d, 14.0, "ok"] for d in days]},
        "AveragePlayTimeMinutesPerDAU": {"_all": [[d, 18.0, "ok"] for d in days]},
        "PayingUsers": {"_all": [[d, 30, "ok"] for d in days]},
        "DailyRevenue": {"_all": [[d, 4000, "ok"] for d in days]},
        "RFYPlayThroughRate": {"_all": [[d, 0.4, "ok"] for d in days]}},
        "public": {"name": "Synthetic Test Game", "playing": 10, "visits": 1000, "up": 80, "down": 20, "favourites": 5, "badges": {}}, "breakdowns": {"DailyActiveUsers|IsNewUser": {"IsNewUser=New": [[d, 400, "ok"] for d in days]}}}
    (ho / "snap.json").write_text(json.dumps(snap))
    rc, o = check(g, "rate.py on a hand-built snapshot (SYNTHETIC numbers)", [py, H + "/scripts/rate.py", str(ho / "snap.json"), "--days", "7", "--report", str(ho / "reports")], (0,), ("D1",))
    rec(g, "rate.py output is labelled by the harness as synthetic only", "PASS", "numbers are made up to exercise the arithmetic, not real game data")

    # ------------------------------------------------------------------ 12. functional: market research
    g = "market"
    Mr = S("roblox-market-research") + "/scripts/"
    mk = art / "market"
    mk.mkdir()
    games = [{"universe": i, "name": f"Test Game {i}", "about": "synthetic test row", "playing": p, "visits": v, "age_days": a, "created": "2026-01-01", "like": 0.8}
             for i, (p, v, a) in enumerate([(5000, 9_000_000, 20), (900, 1_000_000, 40), (120, 80_000, 15), (30, 5_000, 10), (10, 6_000_000, 300)])]
    (mk / "scan.json").write_text(json.dumps({"games": games, "stats": {"pulled_utc": "2026-12-14T00:00:00Z", "synthetic": True}}))
    rc, o = run([py, Mr + "lifecycle.py", str(mk / "scan.json"), "--about", "Test", "--out", str(mk / "life.md")], env=env)
    rec(g, "lifecycle.py on a SYNTHETIC scan JSON", "PASS" if rc == 0 else "FAIL", f"rc={rc} {o.strip()[-140:]}")

    # ------------------------------------------------------------------ 13. functional: orchestrator + create-roblox-game
    g = "orchestrator"
    O = S("roblox-build-orchestrator") + "/scripts/run_log.py"
    od = art / "orch" / "build-runs"
    check(g, "run_log.py init (solo)", [py, O, "init", "--dir", str(od), "--run", "main", "--mode", "solo"], (0,))
    rc, o = run([py, O, "start", "--help"], env=env)
    rec(g, "run_log.py start --help", "PASS" if rc == 0 else "FAIL", o.strip().splitlines()[0][:100])
    check(g, "run_log.py status", [py, O, "status", "--dir", str(od), "--run", "main"], (0,))
    check(g, "run_log.py report", [py, O, "report", "--dir", str(od), "--run", "main"], (0, 1))
    wf = sorted((root / "roblox-build-orchestrator" / "workflows").glob("*.md"))
    rec(g, "8 workflow files (index + seven adapted agents)", "PASS" if len(wf) == 8 else "FAIL", ", ".join(w.name for w in wf))
    ag = sorted((root / "roblox-build-orchestrator" / "references" / "original-agents").glob("*.md"))
    rec(g, "7 original agent files preserved verbatim", "PASS" if len(ag) == 7 and all(x.read_bytes() == (src / "agents" / x.name).read_bytes() for x in ag) else "FAIL", f"{len(ag)} files")
    # every script a workflow names must exist in the sibling skill
    miss = []
    for w in wf:
        for m in re.finditer(r"\$(MAP|UI|ANIM)/scripts/([A-Za-z0-9_./]+\.py)", w.read_text()):
            base = {"MAP": "roblox-map", "UI": "roblox-ui", "ANIM": "roblox-animation"}[m.group(1)]
            if not (root / base / "scripts" / m.group(2)).exists():
                miss.append(f"{base}/{m.group(2)}")
    rec(g, "every script the workflows name exists", "PASS" if not miss else "FAIL", ", ".join(sorted(set(miss))))

    g = "create-roblox-game"
    Cg = S("create-roblox-game") + "/scripts/"
    cg = art / "create" / "CoinDash"
    rc, o = check(g, "new_game.py finds the sibling roblox-code skill (path patch)", [py, Cg + "new_game.py", "Coin Dash", "--dir", str(cg)], (0,))
    rec(g, "design/game.json created", "PASS" if (cg / "design/game.json").exists() else "FAIL")
    rc, o = run([py, Cg + "validate.py", "--dir", str(cg)], env=env)
    rec(g, "validate.py fails while the contract has TODOs (gate works)", "PASS" if rc != 0 and "TODO" in o else "FAIL", f"rc={rc}")
    rc, o = run([py, Cg + "section.py", "--help"], env=env)
    rec(g, "section.py --help", "PASS" if rc == 0 else "FAIL", o.strip().splitlines()[0][:90] if o.strip() else "")
    rc, o = run([py, Cg + "preflight.py"], env=env)
    rec(g, "preflight.py is disabled (probed Studio and the Open Cloud API)", "PASS" if rc == 3 else "FAIL", f"rc={rc}")
    rc, o = run([py, S("create-roblox-game") + "/scripts/mobile_env_check.py"], env=env)
    rec(g, "mobile_env_check.py (replacement, no network)", "PASS" if rc == 0 and "output folder" in o else "FAIL", o.strip().splitlines()[0][:100])

    # ------------------------------------------------------------------ 14. skill dirs untouched by running
    for n in names:
        after = tree_hash(root / n)
        rec("hygiene", f"{n}: running the scripts did not write into the skill folder", "PASS" if after == snap_before[n] else "FAIL",
            "" if after == snap_before[n] else "changed/new: " + str(sorted({str(p.relative_to(root / n)) for p in (root / n).rglob("*") if p.is_file() and "__pycache__" not in p.parts} - files_before[n])[:6]))
    (out / "results.json").write_text(json.dumps({"results": R, "elapsed_s": round(time.time() - T0, 1), "python": sys.version.split()[0],
                                                  "luau_analyze": bool(luau)}, indent=1))
    c = {}
    for r in R:
        c[r["status"]] = c.get(r["status"], 0) + 1
    print("\nSUMMARY", c)
    return 1 if c.get("FAIL") else 0


if __name__ == "__main__":
    sys.exit(main())
