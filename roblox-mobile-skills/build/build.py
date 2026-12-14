#!/usr/bin/env python3
"""Build the Claude.ai mobile-compatible skill ZIPs from the original roblox-ai-skills pack.

    python3 build.py --src <roblox-ai-skills-main dir> --dist <output dir>

Reproducible: same input, same ZIP bytes. Original files are copied byte-for-byte except the files listed in
PATCHES (text edits, each asserted to match exactly once), STUBS (replaced by a disabled stub), and the global
path substitution applied to docs and scripts. Every change is written to MOBILE_EDITION.md inside each skill and
to dist/patches/*.diff.
"""
import argparse, ast, difflib, hashlib, json, os, re, shutil, sys, zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from edits import STUBS, PATCHES, SKILLS, EXTRA_HELPERS, REMOVES  # noqa: E402

SOURCE_NOTE = ("Adapted from SyphoDev's free 'Roblox AI Skills' pack (https://github.com/SyphoDev-yt/roblox-ai-skills, "
               "YouTube: https://www.youtube.com/@SyphoDev). Original licence: LICENSE.txt in this folder.")
TEXT_EXT = {".py", ".md", ".txt", ".json", ".lua", ".luau", ".ps1", ".js", ".mjs", ".html", ".toml", ".sh"}
OLD_PATH, NEW_PATH = "~/.claude/skills/", "/mnt/skills/user/"
FIXED_TIME = (2026, 12, 14, 0, 0, 0)


def read_template(name):
    raw = (HERE / "skills" / f"{name}.md").read_text(encoding="utf-8")
    head, body = raw.split("\n===\n", 1)
    meta = dict(l.split(": ", 1) for l in head.strip().splitlines())
    return meta, body.strip() + "\n"


def stub_text(skill, rel, reason, alt, orig_src):
    doc = ""
    try:
        d = ast.get_docstring(ast.parse(orig_src)) if rel.endswith(".py") else None
        doc = (d or "").strip().splitlines()[0] if d else ""
    except SyntaxError:
        pass
    msg = f"DISABLED in the Claude.ai mobile edition: {rel}. Reason: {reason}. Manual alternative: {alt}"
    if rel.endswith(".ps1"):
        return (f"# {msg}\n# Original purpose: {doc or '(see the source pack)'}\n"
                f"Write-Error \"{msg}\"\nexit 3\n")
    return ('#!/usr/bin/env python3\n'
            f'"""DISABLED in the Claude.ai mobile edition.\n\nOriginal purpose: {doc or "(see the source pack)"}\nReason: {reason}\n'
            f'Manual alternative: {alt}\nThe original code is not shipped here; it is in the source pack (roblox-ai-skills-main/skills/{skill}/{rel}).\n"""\n'
            'import sys\n\n'
            f'MESSAGE = {msg!r}\n\n'
            'if __name__ == "__main__":\n'
            '    print("[disabled] " + MESSAGE, file=sys.stderr)\n'
            '    print("This edition never uploads, publishes, calls Roblox or other external APIs, or asks for keys or cookies.", file=sys.stderr)\n'
            '    sys.exit(3)\n'
            'else:\n'
            '    raise SystemExit(MESSAGE)\n')


def build_skill(src_root, dist, name, log):
    sk_src = src_root / "skills" / name
    stage = dist / "staging" / name
    if stage.exists():
        shutil.rmtree(stage)
    shutil.copytree(sk_src, stage, ignore=shutil.ignore_patterns("__pycache__", "*.pyc", ".DS_Store"))
    meta, body = read_template(name)
    changes = {"stubs": [], "patches": [], "path_subs": 0, "added": []}

    # 1. originals preserved
    refs = stage / "references"
    refs.mkdir(exist_ok=True)
    shutil.move(stage / "SKILL.md", refs / "original-skill-instructions.md")
    if (stage / "LOCAL.template.md").exists():
        shutil.move(stage / "LOCAL.template.md", refs / "original-LOCAL.template.md")
    if name == "roblox-build-orchestrator":
        (refs / "original-agents").mkdir(exist_ok=True)
        for f in sorted((stage / "agents").glob("*.md")):
            shutil.move(f, refs / "original-agents" / f.name)
        shutil.rmtree(stage / "agents")
        shutil.copytree(HERE / "workflows", stage / "workflows")
        changes["added"].append("workflows/ (the seven agents adapted into coordinated workflows)")

    # 2a. removals (files that only existed to use a forbidden service)
    for (sk, rel, reason) in REMOVES:
        if sk == name:
            (stage / rel).unlink()
            changes.setdefault("removed", []).append((rel, reason))
    # 2. stubs
    for (sk, rel, reason, alt) in STUBS:
        if sk != name:
            continue
        p = stage / rel
        assert p.exists(), f"stub target missing: {name}/{rel}"
        orig = p.read_text(encoding="utf-8", errors="replace")
        p.write_text(stub_text(name, rel, reason, alt, orig), encoding="utf-8")
        changes["stubs"].append((rel, reason))
        log.append(("stub", name, rel))

    # 3. patches (exact, once each)
    for (sk, rel, old, new, why) in PATCHES:
        if sk != name:
            continue
        p = stage / rel
        s = p.read_text(encoding="utf-8")
        before = s
        if isinstance(old, tuple):  # replace the region [start, end) between two unique markers
            start, end = old
            assert s.count(start) == 1 and s.count(end) == 1, f"region markers not unique: {name}/{rel}"
            i, j = s.index(start), s.index(end)
            assert i < j, f"region markers out of order: {name}/{rel}"
            p.write_text(s[:i] + new + s[j:], encoding="utf-8")
        else:
            assert s.count(old) == 1, f"patch does not match exactly once: {name}/{rel}: {old[:60]!r} ({s.count(old)})"
            p.write_text(s.replace(old, new), encoding="utf-8")
        changes["patches"].append((rel, why))
        d = difflib.unified_diff(before.splitlines(True), p.read_text(encoding="utf-8").splitlines(True),
                                 f"a/{name}/{rel}", f"b/{name}/{rel}")
        (dist / "patches").mkdir(parents=True, exist_ok=True)
        with open(dist / "patches" / f"{name}.diff", "a", encoding="utf-8") as fh:
            fh.write("".join(d))

    # 4. global path substitution (not in original-* copies)
    for p in stage.rglob("*"):
        if p.is_file() and p.suffix in TEXT_EXT and not p.name.startswith("original-") and "original-agents" not in p.parts:
            try:
                s = p.read_text(encoding="utf-8")
            except UnicodeDecodeError:
                continue
            n = s.count(OLD_PATH)
            if n:
                p.write_text(s.replace(OLD_PATH, NEW_PATH), encoding="utf-8")
                changes["path_subs"] += n

    # 5. helpers + licence + notices
    for h, targets in EXTRA_HELPERS.items():
        if targets == "all" or name in targets:
            shutil.copy2(HERE / "common" / h, stage / "scripts" / h)
            changes["added"].append(f"scripts/{h}")
    shutil.copy2(src_root / "LICENSE.txt", stage / "LICENSE.txt")
    shutil.copy2(src_root / "THIRD_PARTY_NOTICES.txt", stage / "THIRD_PARTY_NOTICES.txt")

    # 6. SKILL.md
    common = (HERE / "common" / "COMMON_RULES.md").read_text(encoding="utf-8").replace("{name}", name)
    desc = meta["description"].strip()
    assert len(desc) <= 1024 and "<" not in desc and ">" not in desc, (name, len(desc))
    fm = ("---\n"
          f"name: {name}\n"
          f"description: {json.dumps(desc, ensure_ascii=False)}\n"
          "license: \"SyphoDev free licence (LICENSE.txt); third-party notices in THIRD_PARTY_NOTICES.txt\"\n"
          "compatibility: \"Claude.ai custom skill, mobile-safe. Needs Python 3 code execution; no network, accounts, Studio or Blender used.\"\n"
          "---\n\n")
    top = (f"# {meta['title']}\n\n> {SOURCE_NOTE}\n> The original instructions are kept in `references/original-skill-instructions.md`; the rules and tables below take precedence where they differ.\n\n")
    (stage / "SKILL.md").write_text(fm + top + body.replace("$SK", "$SK") + "\n" + common, encoding="utf-8")

    # 7. MOBILE_EDITION.md
    lines = [f"# {name}: Claude.ai mobile edition change log\n", SOURCE_NOTE + "\n",
             "Licence terms: LICENSE.txt (free use incl. commercial games; may be modified for your own use; **may not be sold or bundled for sale**; if shared free, link back to the SyphoDev channel). "
             "This adapted copy is not endorsed by the original author.\n"]
    lines.append("## Preserved\n- Original SKILL.md: `references/original-skill-instructions.md` (byte-exact)\n- All original references, templates, specs, examples and scripts not listed below\n- LICENSE.txt, THIRD_PARTY_NOTICES.txt (byte-exact)\n")
    lines.append("## Disabled scripts (replaced by stubs that exit 3)\n" + ("".join(f"- `{r}`: {why}\n" for r, why in changes["stubs"]) or "- none\n"))
    lines.append("## Removed files\n" + ("".join(f"- `{r}`: {why}\n" for r, why in changes.get("removed", [])) or "- none\n"))
    lines.append("## Patched scripts\n" + ("".join(f"- `{r}`: {why}\n" for r, why in changes["patches"]) or "- none\n"))
    lines.append(f"## Path substitution\n- `{OLD_PATH}` -> `{NEW_PATH}` in docs and scripts: {changes['path_subs']} occurrence(s)\n")
    lines.append("## Added\n" + ("".join(f"- {a}\n" for a in changes["added"]) or "- none\n") + "- `SKILL.md` rewritten for Claude.ai; `MOBILE_EDITION.md` (this file)\n")
    (stage / "MOBILE_EDITION.md").write_text("\n".join(lines), encoding="utf-8")
    return changes


def zip_skill(dist, name):
    stage = dist / "staging" / name
    out = dist / "skills" / f"{name}.zip"
    out.parent.mkdir(parents=True, exist_ok=True)
    if out.exists():
        out.unlink()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for p in sorted(stage.rglob("*")):
            if p.is_file():
                zi = zipfile.ZipInfo(f"{name}/{p.relative_to(stage).as_posix()}", FIXED_TIME)
                zi.external_attr = (0o755 if p.suffix in (".py", ".sh") else 0o644) << 16
                zi.compress_type = zipfile.ZIP_DEFLATED
                z.writestr(zi, p.read_bytes())
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--dist", required=True)
    a = ap.parse_args()
    src, dist = Path(a.src).resolve(), Path(a.dist).resolve()
    if (dist / "patches").exists():
        shutil.rmtree(dist / "patches")
    log, summary = [], {}
    for name in SKILLS:
        ch = build_skill(src, dist, name, log)
        z = zip_skill(dist, name)
        summary[name] = {"zip": z.name, "bytes": z.stat().st_size, "sha256": hashlib.sha256(z.read_bytes()).hexdigest(),
                         "stubs": [r for r, _ in ch["stubs"]], "removed": [r for r, _ in ch.get("removed", [])], "patches": [r for r, _ in ch["patches"]], "path_subs": ch["path_subs"]}
        print(f"built {name}: {z.stat().st_size/1024:.0f} KB, {len(ch['stubs'])} stubs, {len(ch['patches'])} patches")
    (dist / "build_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
