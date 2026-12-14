#!/usr/bin/env python3
"""Environment check for the Claude.ai mobile edition (added by the mobile edition, not in the original pack).

    python3 mobile_env_check.py [--json]

Reports what THIS container can actually do, so nothing is claimed that was not checked:
Python and the libraries the scripts import, the output folder, and which desktop tools are present
(Roblox Studio and Blender can never be present in a Claude.ai container; they are listed as
"not available" without being searched for). Makes NO network connection and reads no keys.
"""
import importlib
import json
import os
import shutil
import sys
import tempfile


def out_dir():
    for cand in (os.environ.get("ROBLOX_OUT"), "/mnt/user-data/outputs/roblox", os.path.expanduser("~/roblox-out"),
                 os.path.join(tempfile.gettempdir(), "roblox-out")):
        if not cand:
            continue
        try:
            os.makedirs(cand, exist_ok=True)
            probe = os.path.join(cand, ".w")
            open(probe, "w").close()
            os.remove(probe)
            return cand
        except OSError:
            continue
    return None


def main():
    rep = {"python": sys.version.split()[0], "libs": {}, "tools": {}, "out_dir": out_dir()}
    for m, why in (("numpy", "map/ui/cutscene scripts"), ("PIL", "ui mockups, faces, storyboards"),
                   ("scipy", "map reachability and terrain"), ("yaml", "optional")):
        try:
            mod = importlib.import_module(m)
            rep["libs"][m] = getattr(mod, "__version__", "present")
        except Exception:
            rep["libs"][m] = None
    for t, why in (("luau-analyze", "real Luau parser (else the lite checker is used)"), ("lune", "Luau test runner: roblox-code gate 2, liveops pace_sim"),
                   ("rojo", "project build"), ("selene", "lint"), ("stylua", "format"),
                   ("chromium", "storyboard PNG rendering"), ("google-chrome", "storyboard PNG rendering"), ("node", "")):
        rep["tools"][t] = shutil.which(t)
    rep["tools"]["blender"] = shutil.which("blender")
    rep["never_available"] = ["Roblox Studio (+ Studio MCP)", "Rojo live sync to Studio"]
    if "--json" in sys.argv:
        print(json.dumps(rep, indent=2))
        return 0
    print(f"python {rep['python']}   output folder: {rep['out_dir'] or 'NONE WRITABLE'}")
    for m, v in rep["libs"].items():
        print(f"  lib  {m:8} {'OK ' + str(v) if v else 'MISSING'}")
    for t, v in rep["tools"].items():
        print(f"  tool {t:14} {v or 'not found'}")
    print("  Roblox Studio / Studio MCP: not available in this container (never)")
    miss = [m for m in ("numpy", "PIL", "scipy") if not rep["libs"][m]]
    if miss:
        print(f"\nMissing: {', '.join(miss)}. Scripts that need them will fail; tell the user instead of faking results.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
