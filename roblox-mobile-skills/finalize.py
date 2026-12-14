#!/usr/bin/env python3
"""Assemble the final deliverables folder from dist/ and docs/ (run after build.py and both verification runs)."""
import shutil, sys, zipfile, hashlib, json
from pathlib import Path

base = Path(__file__).resolve().parent
dist, docs = base / "dist", base / "docs"
runA, runB = Path(sys.argv[1]), Path(sys.argv[2])
rel = base / "release"
shutil.rmtree(rel, ignore_errors=True)
(rel / "skills").mkdir(parents=True)
for z in sorted((dist / "skills").glob("*.zip")):
    shutil.copy2(z, rel / "skills" / z.name)
for f in ("INSTALL.md", "COMPATIBILITY_MATRIX.md"):
    shutil.copy2(docs / f, rel / f)
shutil.copy2(base / "VERIFICATION_REPORT.md", rel / "VERIFICATION_REPORT.md")
(rel / "evidence").mkdir()
shutil.copytree(dist / "patches", rel / "evidence" / "patches")
for tag, r in (("runA-full", runA), ("runB-minimal", runB)):
    shutil.copy2(r / "results.json", rel / "evidence" / f"results-{tag}.json")
shutil.copy2(dist / "build_summary.json", rel / "evidence" / "build_summary.json")
sums = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((rel / "skills").glob("*.zip"))}
(rel / "SHA256SUMS.txt").write_text("".join(f"{h}  skills/{n}\n" for n, h in sums.items()))

FIX = (2026, 12, 14, 0, 0, 0)


def add_tree(z, root, prefix, skip=("__pycache__", ".pyc")):
    for p in sorted(Path(root).rglob("*")):
        if p.is_file() and not any(s in str(p) for s in skip):
            zi = zipfile.ZipInfo(f"{prefix}/{p.relative_to(root).as_posix()}", FIX)
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.external_attr = 0o644 << 16
            z.writestr(zi, p.read_bytes())


with zipfile.ZipFile(base / "roblox-claude-mobile-skills-ALL.zip", "w", zipfile.ZIP_DEFLATED) as z:
    add_tree(z, rel, "roblox-claude-mobile-skills")
with zipfile.ZipFile(base / "roblox-mobile-build-and-tests.zip", "w", zipfile.ZIP_DEFLATED) as z:
    add_tree(z, base / "build", "build")
    add_tree(z, base / "tests", "tests")
    add_tree(z, docs, "docs")
print("ok")
