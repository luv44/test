"""Declarative edit lists for build.py: which skills ship, which scripts are disabled, which are patched."""

SKILLS = [
    "create-roblox-game", "roblox-code", "roblox-animation", "roblox-ui", "roblox-map", "roblox-cutscene",
    "game-feasibility", "roblox-game-ideas", "roblox-market-research", "roblox-liveops", "roblox-game-health",
    "roblox-build-orchestrator",
]

# helper -> which skills get it
EXTRA_HELPERS = {
    "mobile_env_check.py": "all",
    "mobile_luau_check.py": {"create-roblox-game", "roblox-code", "roblox-animation", "roblox-ui", "roblox-map",
                             "roblox-cutscene", "roblox-liveops", "roblox-build-orchestrator"},
}

STUDIO = "needs Roblox Studio / Studio MCP, which cannot exist in a Claude.ai container, and automatic control of Studio is disabled"
UPLOAD = "uploads assets to a Roblox account (Open Cloud key or cookie): disabled, no external account access"
NET = "calls external websites or APIs: disabled, no external account or network access"

STUBS = [
    # (skill, path, reason, manual alternative)
    ("create-roblox-game", "scripts/apply_attributes.py", STUDIO, "set the attributes by hand in Studio's Properties panel"),
    ("create-roblox-game", "scripts/capture_frames.ps1", "Windows screen capture of Studio", "screenshot in Studio yourself"),
    ("create-roblox-game", "scripts/market_stats.py", NET, "web search with cited, dated numbers, or numbers the user pastes"),
    ("create-roblox-game", "scripts/place_state.py", STUDIO, "ask the user to save the place and keep a backup"),
    ("create-roblox-game", "scripts/preflight.py", "probes Studio, installed Windows tools and the Roblox Open Cloud API with an API key", "run scripts/mobile_env_check.py, which only inspects this container and never touches the network or keys"),
    ("create-roblox-game", "scripts/push_place.py", STUDIO + " (also publishes)", "the user publishes from Studio by hand"),
    ("create-roblox-game", "scripts/push_rojo_build.py", STUDIO, "build with Rojo on a computer and import by hand"),
    ("create-roblox-game", "scripts/push_sources.py", STUDIO, "paste scripts into Studio by hand or sync with Rojo on a computer"),
    ("create-roblox-game", "scripts/rbxmx_apply.py", STUDIO, "Studio > Insert from File"),
    ("create-roblox-game", "scripts/recover_mcp.py", STUDIO, "restart Studio on the user's computer"),
    ("create-roblox-game", "scripts/reload_place.py", STUDIO + " (Windows PowerShell)", "reopen the place by hand"),
    ("create-roblox-game", "scripts/studio_mcp.py", STUDIO, "hand the user the script to paste"),
    ("create-roblox-game", "scripts/verify_sync.py", STUDIO, "ask the user to compare the scripts in Studio with the files"),
    ("roblox-animation", "scripts/upload_animation.py", UPLOAD, "publish the animation from Studio's Animation Editor by hand"),
    ("roblox-animation", "scripts/anim_group_upload.py", UPLOAD, "publish to the group from Studio by hand"),
    ("roblox-ui", "scripts/gen_icons_cf.py", "calls Cloudflare Workers AI with an API token: disabled", "ask the user for their own icon PNGs, or use glyphs.py"),
    ("roblox-ui", "scripts/upload_icons.py", UPLOAD, "upload the PNGs in Creator Dashboard by hand and paste the ids"),
    ("roblox-ui", "scripts/studio_photo.py", STUDIO, "screenshot in Studio yourself"),
    ("roblox-ui", "scripts/studio_preview.py", STUDIO, "preview in Studio yourself"),
    ("roblox-map", "scripts/serve_map.py", STUDIO + " (local server feeding Studio)", "use emit.py output: paste the .lua or Insert from File the .rbxmx"),
    ("roblox-map", "scripts/capture_receiver.py", STUDIO + " (local capture server)", "screenshot in Studio yourself"),
    ("roblox-cutscene", "scripts/upload_images.py", UPLOAD, "upload the PNGs by hand and paste the ids into ids.txt"),
    ("roblox-cutscene", "scripts/record.py", "Windows screen recorder that drives Studio (ctypes.windll)", "record on the user's own computer"),
    ("roblox-cutscene", "scripts/fracture/fracture.py", "needs Blender and the upload route", "describe destruction as a brief"),
    ("roblox-game-health", "scripts/collect.py", "pulls analytics with an Open Cloud key: disabled, never request keys", "the user copies numbers from Creator Dashboard"),
    ("roblox-game-health", "scripts/saves.py", STUDIO + " and keys", "ask the user for their own numbers"),
    ("roblox-game-health", "scripts/set_group_key.ps1", "stores an API key: never request keys", "none"),
    ("roblox-game-ideas", "scripts/trend_scan.py", NET, "web search with cited, dated numbers, or numbers the user pastes"),
    ("roblox-game-ideas", "scripts/steam_scan.py", NET, "web search with cited, dated numbers"),
    ("roblox-game-ideas", "scripts/meme_scan.py", NET, "web search with cited, dated numbers"),
    ("roblox-market-research", "scripts/market_scan.py", NET, "web search with cited, dated numbers, or numbers the user pastes"),
    ("roblox-code", "scripts/check_types.py", "downloads type definitions from the network and needs luau-lsp", "run check.py on a computer with the toolchain"),
]

_NEW_GAME_OLD = 'CODE_SKILL = Path.home() / ".claude" / "skills" / "roblox-code" / "scripts" / "new_project.py"'
_NEW_GAME_NEW = '''def _sibling_skill_script(skill, rel):
    """Find a sibling skill (mobile edition: skills sit side by side, e.g. /mnt/skills/user/<skill>)."""
    import os as _os
    here = Path(__file__).resolve().parents[2]
    for base in (_os.environ.get("ROBLOX_SKILLS_DIR"), str(here), "/mnt/skills/user", str(Path.home() / ".claude" / "skills")):
        if base and (Path(base) / skill / rel).exists():
            return Path(base) / skill / rel
    return Path("/mnt/skills/user") / skill / rel


CODE_SKILL = _sibling_skill_script("roblox-code", "scripts/new_project.py")'''

_PREFLIGHT_OLD = 'SKILLS = Path.home() / ".claude" / "skills"'
_PREFLIGHT_NEW = '''def _skills_dir():
    """Mobile edition: sibling skills sit next to this one (e.g. /mnt/skills/user)."""
    for base in (os.environ.get("ROBLOX_SKILLS_DIR"), str(Path(__file__).resolve().parents[2]), "/mnt/skills/user",
                 str(Path.home() / ".claude" / "skills")):
        if base and (Path(base) / "roblox-code" / "SKILL.md").exists():
            return Path(base)
    return Path("/mnt/skills/user")


SKILLS = _skills_dir()'''

PATCHES = [
    # (skill, path, old, new, why)
    ("create-roblox-game", "scripts/new_game.py", _NEW_GAME_OLD, _NEW_GAME_NEW, "find the sibling roblox-code skill by location instead of ~/.claude/skills"),
    ("roblox-map", "scripts/build_map.py",
     'out = os.path.abspath(a.out or os.path.join(os.path.dirname(raw["__dir__"]), "work", name))',
     'out = os.path.abspath(a.out or os.path.join(os.environ.get("ROBLOX_OUT", "/mnt/user-data/outputs/roblox"), "map", name))',
     "default output goes to the outputs folder instead of writing inside the skill folder"),
    ("roblox-map", "scripts/build_map.py",
     '    if a.serve:\n        print("\\nIn Studio, run the bootstrap first',
     '    if a.serve:\n        raise SystemExit("--serve is disabled in the Claude.ai mobile edition (it feeds Studio over a local server). Use emit.py and import by hand.")\n    if False:\n        print("\\nIn Studio, run the bootstrap first',
     "--serve disabled (automatic Studio control)"),
    ("roblox-cutscene", "scripts/make_bundle.py",
     '    subprocess.run(["lune", "run", str(HERE / "luau" / "to_rbxm.luau"), str(xml), str(rbxm)], check=True, cwd=a.lune_cwd)\n    print("rbxm", rbxm.stat().st_size, "bytes")\n    if a.upload:',
     '    if a.upload:\n        raise SystemExit("--upload is disabled in the Claude.ai mobile edition (no uploading to Roblox accounts). The .rbxmx bundle was written; import it by hand.")\n    import shutil as _sh\n    if not _sh.which("lune"):\n        print("bundle .rbxmx written:", xml, "(no Lune in this container, so the binary .rbxm step is skipped)")\n        return\n    subprocess.run(["lune", "run", str(HERE / "luau" / "to_rbxm.luau"), str(xml), str(rbxm)], check=True, cwd=a.lune_cwd)\n    print("rbxm", rbxm.stat().st_size, "bytes")\n    if False:',
     "--upload disabled; works without Lune (writes the .rbxmx only)"),
    ("roblox-cutscene", "scripts/storyboard/examples/example_panels.py",
     'for _p in (r"__SKILL_STORYBOARD__", os.path.dirname(os.path.dirname(os.path.abspath(__file__))),',
     'for _p in (r"__SKILL_STORYBOARD__", os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "/mnt/skills/user/roblox-cutscene/scripts/storyboard",',
     "also look in the cloud skills folder"),
    ("roblox-cutscene", "scripts/storyboard/render.py",
     '    for name in ("msedge", "chrome", "google-chrome", "chromium"):',
     '    if os.environ.get("ROBLOX_BROWSER") and os.path.exists(os.environ["ROBLOX_BROWSER"]):\n        return os.environ["ROBLOX_BROWSER"]\n    for name in ("msedge", "chrome", "google-chrome", "chromium", "chromium-browser", "google-chrome-stable"):',
     "find Linux Chromium builds (cloud container); SVG panels exist even without a browser"),
    ("roblox-liveops", "scripts/feedback_report.py", ("def api(url: str, key: str) -> dict:", "def from_csv("),
     'def pull(*args, **kwargs):\n    sys.exit("--pull is disabled in the Claude.ai mobile edition: it needed an Open Cloud API key. Export notes from Creator Dashboard and use --notes, --csv or --ai.")\n\n\n',
     "network code removed: --pull is disabled (needed an Open Cloud key)"),
    ("roblox-liveops", "scripts/feedback_report.py", "import urllib.parse\nimport urllib.request\n", "", "unused network imports removed"),
    ("roblox-cutscene", "scripts/make_bundle.py", ("def call(key, method, url, body=None, headers=None):", "def main():"),
     'def upload(*args, **kwargs):\n    raise SystemExit("--upload is disabled in the Claude.ai mobile edition (no uploading to Roblox accounts).")\n\n\n',
     "network/upload code removed"),
    ("roblox-cutscene", "scripts/make_bundle.py", "import urllib.error\nimport urllib.request\n", "", "unused network imports removed"),
    ("roblox-cutscene", "scripts/make_bundle.py", 'API = "https://apis.roblox.com/assets/v1"\n', "", "Roblox API endpoint removed"),
]


REMOVES = [
    # (skill, path, reason) - files deleted outright rather than stubbed
    ("roblox-ui", "scripts/kaggle_icon_ab.py", "Kaggle is not used (its terms forbid this use); the original already refused to run"),
]
