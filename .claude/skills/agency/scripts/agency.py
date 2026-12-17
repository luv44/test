"""agency.py: install The Agency's agents into Claude Code, pick a team for one job, and draw the plan.

The Agency is a free, MIT licensed library of specialist agents at
https://github.com/msitarzewski/agency-agents . Its own installer, scripts/install.sh --tool claude-code,
needs bash. This script does the same thing in plain Python, so it works on Windows without Git Bash
and on a Mac: it reads every division folder named in the library's divisions.json (plus strategy/),
takes each .md file whose first line is ---, subfolders included, and copies it under its own file
name into ~/.claude/agents/ (or $CLAUDE_CONFIG_DIR/agents). Nothing of the library is stored in this
script; it installs from the source each time.

    python -I agency.py check
    python -I agency.py install [--from <zip or folder>] [--divisions a,b] [--dry-run]
    python -I agency.py roster [--find WORDS]
    python -I agency.py tier basic|full
    python -I agency.py team --job "launch a new service" [--size N]
    python -I agency.py numbers --file <csv or zip> --out <job folder>
    python -I agency.py board <job folder>
    python -I agency.py remove

It never sends, posts or buys anything. The only thing it fetches from the internet is the library's
public zip from GitHub, during install, and only when no --from copy is given. Every command ends with
one line of JSON that sums up what happened.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import html
import io
import json
import os
import re
import shutil
import sys
import time
import urllib.request
import zipfile
from datetime import date
from pathlib import Path

REPO_URL = "https://github.com/msitarzewski/agency-agents"
ZIP_URL = "https://codeload.github.com/msitarzewski/agency-agents/zip/refs/heads/main"
STATE = Path.home() / ".config" / "claude-skills" / "agency"
MANIFEST = "installed.json"
SETTINGS = "settings.json"
SIZES = {"basic": 5, "full": 12}
MAX_SIZE = 20
MAX_REVIEW_ROUNDS = 3
# Claude Code shows a note at startup when all agent descriptions together pass this many tokens
# (https://code.claude.com/docs/en/sub-agents). About four characters make a token.
DESC_TOKEN_NOTE = 15000
MAX_ZIP = 60 * 1024 * 1024
MAX_AGENT = 1024 * 1024
FILE_RX = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*\.md$")
DIVISION_RX = re.compile(r"^[a-z0-9][a-z0-9-]*$")
BUSINESS = ["marketing", "paid-media", "sales", "finance", "support", "product", "project-management",
            "design", "specialized", "testing"]

# The first agents to put on each kind of job, by the library's file name, in order. A name that is
# not installed is skipped, so a renamed agent never breaks a pick. The words after each are ours.
JOBS = {
    "service": [
        ("specialized-pricing-analyst", "prices the new service and checks it pays"),
        ("marketing-seo-specialist", "plans the page and the searches it should win"),
        ("paid-media-creative-strategist", "writes the ads that announce it"),
        ("sales-offer-lead-gen-strategist", "shapes the offer and how leads come in"),
        ("finance-bookkeeper-controller", "sets up the books for it: costs, margin, what to track"),
        ("marketing-content-creator", "writes the launch posts and the page copy"),
        ("paid-media-ppc-strategist", "plans the search ads and the budget"),
        ("marketing-social-media-strategist", "plans the social launch"),
        ("marketing-email-strategist", "writes the launch emails to past customers"),
        ("sales-outbound-strategist", "plans outreach to likely buyers"),
        ("design-brand-guardian", "keeps every piece in one voice and look"),
        ("support-support-responder", "writes answers to the questions customers will ask"),
        ("project-management-project-shepherd", "turns every part into one dated plan"),
    ],
    "ads": [
        ("paid-media-ppc-strategist", "plans the search campaign, keywords and budget"),
        ("paid-media-paid-social-strategist", "plans the Meta and social campaign and audiences"),
        ("paid-media-creative-strategist", "writes the ads and the image ideas"),
        ("paid-media-tracking-specialist", "sets up how each lead is counted"),
        ("finance-bookkeeper-controller", "sets the budget cap and what a customer can cost"),
        ("paid-media-search-query-analyst", "lists the searches to bid on and to block"),
        ("sales-offer-lead-gen-strategist", "shapes the offer the ads point to"),
        ("marketing-content-creator", "writes the landing page copy"),
        ("design-brand-guardian", "keeps the ads in one voice and look"),
        ("specialized-pricing-analyst", "checks the price the ads promise"),
        ("paid-media-auditor", "checks the plan against what already ran"),
        ("project-management-project-shepherd", "turns every part into one dated plan"),
    ],
    "content": [
        ("marketing-content-creator", "writes the posts and the calendar"),
        ("marketing-social-media-strategist", "picks the channels and the rhythm"),
        ("marketing-seo-specialist", "plans the articles people search for"),
        ("marketing-instagram-curator", "plans the Instagram grid, reels and stories"),
        ("marketing-email-strategist", "turns the best posts into emails"),
        ("marketing-tiktok-strategist", "plans short videos"),
        ("design-visual-storyteller", "plans the pictures and video for each post"),
        ("marketing-linkedin-content-creator", "writes the LinkedIn posts"),
        ("marketing-carousel-growth-engine", "builds swipe posts from the best ideas"),
        ("marketing-ai-citation-strategist", "helps AI answer engines quote the business"),
        ("design-brand-guardian", "keeps every post in one voice and look"),
        ("project-management-project-shepherd", "turns every part into one dated plan"),
    ],
}
CHECKER = ("testing-reality-checker", "checks the whole plan for gaps and claims it cannot back up")
KIND_WORDS = [
    ("content", ("organic", "content", "posts", "post ", "social", "video", "blog", "newsletter", "reels")),
    ("ads", ("ad campaign", "ads", " ad ", "advert", "ppc", "paid", "google ads", "meta ads", "facebook ads")),
    ("service", ("service", "launch", "product", "offer", "package", "treatment", "class", "program")),
]
STOP = set("a an and the for of to in on with new my our your their launch launching campaign job run "
           "build make get do it this that we i".split())


# ---------------------------------------------------------------- plain failures

class Plain(Exception):
    """A failure said in one plain sentence, with the next step."""


def say(obj: dict) -> None:
    print(json.dumps(obj, ensure_ascii=False))


# ---------------------------------------------------------------- where things live

def agents_dir(override: str | None = None) -> Path:
    """The same rule as the library's installer: --dest, then $CLAUDE_CONFIG_DIR/agents, then ~/.claude/agents."""
    if override:
        return Path(override).expanduser()
    cfg = os.environ.get("CLAUDE_CONFIG_DIR", "").strip()
    if cfg:
        cfg = cfg.rstrip("/\\")
        p = Path(cfg).expanduser()
        return p if p.name == "agents" else p / "agents"
    return Path.home() / ".claude" / "agents"


def project_agents_dir(start: Path | None = None) -> Path | None:
    """Project-level agents (persistent install): the nearest .claude/agents folder that holds agent files,
    found by walking up from the folder Claude Code was opened in, as Claude Code itself does."""
    here = (start or Path.cwd()).resolve()
    for d in [here, *here.parents]:
        cand = d / ".claude" / "agents"
        if cand.is_dir() and next(cand.rglob("*.md"), None) is not None:
            return cand
    return None


def project_config(dest: Path) -> dict:
    """Optional .claude/agency-config.json beside the project agents:
    {"max_agents": 5, "checker": "Reality Checker", "max_review_rounds": 3}."""
    try:
        return json.loads((dest.parent / "agency-config.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def discover_dir(override: str | None = None) -> tuple[Path, bool]:
    """Where to look for agents: --dest, then the project's .claude/agents, then the user folder.
    Returns (folder, is_project). install and remove keep using agents_dir (the user folder)."""
    if override:
        return Path(override).expanduser(), False
    proj = project_agents_dir()
    if proj:
        return proj, True
    return agents_dir(None), False


def scan_agents(dest: Path) -> list[dict]:
    """Every agent file under dest, subfolders included. The division is the first subfolder."""
    out, seen = [], set()
    for p in sorted(dest.rglob("*.md")):
        try:
            fields = frontmatter(p.read_bytes()[:20000])
        except OSError:
            continue
        if not fields or loads_in_claude_code(fields) or not FILE_RX.match(p.name) or p.name in seen:
            continue
        seen.add(p.name)
        rel = p.relative_to(dest).parts
        out.append({"file": p.name, "stem": p.name[:-3], "name": fields.get("name", ""),
                    "division": rel[0] if len(rel) > 1 else "", "description": fields.get("description", "")})
    return out


def resolve_checker(agents: list[dict], dest: Path | None = None) -> dict | None:
    """The checker agent. In a project, .claude/agency-config.json {"checker": ...} names it, by agent name
    ("Reality Checker") or file name ("testing-reality-checker"). A configured checker that is not among the
    available agents is an error, never a silent fallback. Without a setting, the library's Reality Checker."""
    shown = str(project_config(dest).get("checker") or "").strip() if dest else ""
    want = shown.lower()
    if not want:
        return next((a for a in agents if a["stem"] == CHECKER[0]), None)
    for a in agents:
        if want in (a["stem"].lower(), a["name"].lower()):
            return a
    raise Plain(f'The checker set in agency-config.json ("{shown}") is not one of the available agents, so I stopped '
                "instead of using a different one. Fix the name there, or remove the setting to use the Reality Checker.")


def review_limit(dest: Path | None = None) -> int:
    """Review-and-correction rounds allowed per job: the project setting, never more than 3."""
    cfg = project_config(dest) if dest else {}
    n = cfg.get("max_review_rounds", MAX_REVIEW_ROUNDS)
    return max(1, min(int(n), MAX_REVIEW_ROUNDS)) if isinstance(n, int) else MAX_REVIEW_ROUNDS


def backup_dir(dest: Path) -> Path:
    return dest.parent / "agents-backup" / time.strftime("%Y%m%d-%H%M%S")


def load_json(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return default
    except (OSError, ValueError):
        raise Plain(f"I could not read {path}. It may be damaged; move it aside and run this again.")


def save_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


# ---------------------------------------------------------------- reading an agent file

def frontmatter(data: bytes) -> dict | None:
    """The fields of a file whose first line is ---, read the simple way the library's own installer does."""
    text = data.decode("utf-8", errors="replace").replace("\r\n", "\n")
    if not text.startswith("---\n"):
        return None
    end = text.find("\n---", 4)
    if end < 0:
        return {}
    fields, key = {}, None
    for line in text[4:end].split("\n"):
        m = re.match(r"^([A-Za-z_][\w-]*):\s?(.*)$", line)
        if m:
            key = m.group(1)
            fields[key] = m.group(2).strip()
        elif key and line[:1] in (" ", "\t") and line.strip():
            fields[key] = (fields[key] + " " + line.strip()).strip()
    for k, v in fields.items():
        if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
            fields[k] = v[1:-1]
    return fields


def loads_in_claude_code(fields: dict) -> str:
    """Empty when Claude Code will load it; otherwise why it will skip it."""
    name = fields.get("name", "")
    if not name:
        return "it has no name"
    if name.startswith("-") or ":" in name or len(name) > 256:
        return "its name starts with - or holds a colon"
    if not fields.get("description"):
        return "it has no description"
    return ""


# ---------------------------------------------------------------- reading the library

def wanted(rel: str) -> bool:
    return rel.lower().endswith((".md", ".json")) or rel == "LICENSE"


class Library:
    """The library as a set of relative paths and their bytes, from a zip or a folder."""

    def __init__(self, source: Path):
        self.files: dict[str, bytes] = {}
        if source.is_dir():
            for p in source.rglob("*"):
                rel = p.relative_to(source).as_posix()
                if p.is_file() and ".git" not in rel.split("/") and wanted(rel) and p.stat().st_size <= MAX_AGENT:
                    self.files[rel] = p.read_bytes()
        elif source.is_file():
            if source.stat().st_size > MAX_ZIP:
                raise Plain("That download is far bigger than The Agency should be, so I stopped. Download it again from " + REPO_URL)
            try:
                zf = zipfile.ZipFile(source)
            except zipfile.BadZipFile:
                raise Plain(f"{source.name} is not a working zip file. Download it again: {ZIP_URL}")
            names = [n for n in zf.namelist() if not n.endswith("/")]
            tops = {n.split("/", 1)[0] for n in names}
            strip = len(tops) == 1 and all("/" in n for n in names)
            for n in names:
                rel = n.split("/", 1)[1] if strip else n
                parts = rel.split("/")
                if not rel or rel.startswith("/") or ".." in parts or "\\" in rel or ":" in parts[0]:
                    continue  # never trust a path from a download
                if not wanted(rel):
                    continue
                info = zf.getinfo(n)
                if info.file_size > MAX_AGENT:
                    continue
                self.files[rel] = zf.read(n)
        else:
            raise Plain(f"I could not find {source}. Check the path, or leave out --from and I will download The Agency.")
        if "divisions.json" not in self.files:
            raise Plain("This copy has no divisions.json, so it does not look like The Agency. "
                        f"Download it again from {REPO_URL}, or leave out --from.")
        try:
            self.divisions = list(json.loads(self.files["divisions.json"])["divisions"])
        except (ValueError, KeyError, TypeError):
            raise Plain("The library's divisions.json could not be read, so I stopped before copying anything.")
        self.divisions = [d for d in self.divisions if DIVISION_RX.match(d)]
        lic = self.files.get("LICENSE", b"")
        self.license = lic.decode("utf-8", "replace").strip().splitlines()[0] if lic else ""

    def agents(self, only: list[str] | None) -> tuple[list[dict], list[str]]:
        dirs = (only or self.divisions) + ([] if only else ["strategy"])
        found, notes, seen = [], [], {}
        for rel in sorted(self.files):
            parts = rel.split("/")
            if len(parts) < 2 or parts[0] not in dirs or not rel.endswith(".md"):
                continue
            data = self.files[rel]
            fields = frontmatter(data)
            if fields is None:
                continue  # notes and playbooks without a --- first line are not agents
            base = parts[-1]
            if not FILE_RX.match(base):
                notes.append(f"skipped {rel}: its file name is not a plain name")
                continue
            if base in seen:
                notes.append(f"skipped {rel}: {seen[base]} already has that file name")
                continue
            seen[base] = rel
            found.append({"file": base, "path": rel, "division": parts[0], "data": data,
                          "name": fields.get("name", ""), "description": fields.get("description", ""),
                          "skip_reason": loads_in_claude_code(fields)})
        return found, notes


def download(url: str, to: Path) -> Path:
    to.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "agency-skill"})
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            data = r.read(MAX_ZIP + 1)
    except Exception as e:  # any network failure becomes one plain sentence
        reason = getattr(e, "reason", None) or e.__class__.__name__
        raise Plain(f"I could not download The Agency ({reason}). Download it yourself with this line, then run install again "
                    f"with --from and that file: curl -L -o \"{to}\" {url}")
    if len(data) > MAX_ZIP:
        raise Plain("That download is far bigger than The Agency should be, so I stopped.")
    to.write_bytes(data)
    return to


# ---------------------------------------------------------------- commands

def desc_tokens(dest: Path) -> int:
    total = 0
    if dest.is_dir():
        for p in dest.rglob("*.md"):
            try:
                f = frontmatter(p.read_bytes()[:20000])
            except OSError:
                continue
            if f and f.get("name"):
                total += len(f.get("description", ""))
    return total // 4


def cmd_check(args) -> int:
    dest, is_project = discover_dir(args.dest)
    if is_project:
        agents = scan_agents(dest)
        cfg = project_config(dest)
        print(f"Agents folder (project, persistent): {dest}")
        print(f"The Agency: {len(agents)} agents available from the project")
        print(f"Team size per job: {cfg.get('max_agents', SIZES['basic'])} plus one checker (project setting)")
        chk = resolve_checker(agents, dest)
        print(f"Checker: {chk['name']}" if chk else "Checker: not found among the agents")
        print(f"Review rounds per job: up to {review_limit(dest)}")
        tokens = desc_tokens(dest)
        say({"ok": True, "dest": str(dest), "project": True, "installed": len(agents), "others": 0,
             "tier": "project", "size": cfg.get("max_agents", SIZES["basic"]), "checker": chk["name"] if chk else None,
             "review_rounds": review_limit(dest), "bash": bool(shutil.which("bash")),
             "desc_tokens": tokens, "setup_file": (STATE / "setup.md").is_file(), "installed_at": None, "divisions": None})
        return 0
    man = load_json(STATE / MANIFEST, {})
    settings = load_json(STATE / SETTINGS, {})
    mine = set(man.get("files", {}))
    present = sorted(p.name for p in dest.glob("*.md")) if dest.is_dir() else []
    installed = [f for f in present if f in mine]
    others = [f for f in present if f not in mine]
    tokens = desc_tokens(dest)
    bash = shutil.which("bash")
    print(f"Agents folder: {dest}")
    print(f"The Agency: {len(installed)} agents installed" if installed else "The Agency: not installed yet")
    if others:
        print(f"Other agents already in that folder: {len(others)} (left as they are)")
    print(f"Team size per job: {settings.get('size', 'not set')} ({settings.get('tier', 'no tier chosen yet')})")
    print(f"bash: {'found' if bash else 'not found, so I use the Python installer, which copies the same files'}")
    if tokens > DESC_TOKEN_NOTE:
        print(f"Agent descriptions: about {tokens:,} tokens, over the {DESC_TOKEN_NOTE:,} where Claude Code shows a note at startup")
    say({"ok": True, "dest": str(dest), "installed": len(installed), "others": len(others), "tier": settings.get("tier"),
         "size": settings.get("size"), "bash": bool(bash), "desc_tokens": tokens, "setup_file": (STATE / "setup.md").is_file(),
         "installed_at": man.get("installed_at"), "divisions": man.get("divisions")})
    return 0


def cmd_install(args) -> int:
    dest = agents_dir(args.dest)
    if args.source:
        source = Path(args.source).expanduser()
    else:
        cache = Path.home() / ".cache" / "agency" / "agency-agents-main.zip"
        print("Downloading The Agency from GitHub...")
        source = download(args.url or ZIP_URL, cache)
    lib = Library(source)
    only = None
    if args.divisions:
        only = BUSINESS if args.divisions.strip() == "business" else [d.strip() for d in args.divisions.split(",") if d.strip()]
        unknown = [d for d in only if d not in lib.divisions]
        if args.divisions.strip() == "business":
            only = [d for d in only if d in lib.divisions]
        elif unknown:
            raise Plain(f"The Agency has no division called {', '.join(unknown)}. Its divisions are: {', '.join(lib.divisions)}.")
    agents, notes = lib.agents(only)
    if not agents:
        raise Plain("I found no agents in that copy, so nothing was installed. Download it again from " + REPO_URL)
    man = load_json(STATE / MANIFEST, {})
    known = man.get("files", {})
    added, updated, same, backed = [], [], [], []
    bdir = backup_dir(dest)
    if not args.dry_run:
        dest.mkdir(parents=True, exist_ok=True)
    for a in agents:
        target = dest / a["file"]
        if target.is_file():
            cur = target.read_bytes()
            if cur == a["data"]:
                same.append(a["file"])
                continue
            if a["file"] in known and sha(cur) == known[a["file"]].get("sha256"):
                updated.append(a["file"])
            else:
                backed.append(a["file"])  # someone's own file, or one they changed: keep a copy first
                if not args.dry_run:
                    bdir.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(target, bdir / a["file"])
        else:
            added.append(a["file"])
        if not args.dry_run:
            target.write_bytes(a["data"])
    gone = sorted(set(known) - {a["file"] for a in agents})
    by_div: dict[str, int] = {}
    for a in agents:
        by_div[a["division"]] = by_div.get(a["division"], 0) + 1
    skipped = [f"{a['file']} ({a['skip_reason']})" for a in agents if a["skip_reason"]]
    if not args.dry_run:
        files = {a["file"]: {"sha256": sha(a["data"]), "name": a["name"], "division": a["division"]} for a in agents}
        if only:  # a partial install keeps what an earlier install put there
            for f, v in known.items():
                if f not in files and (dest / f).is_file():
                    files[f] = v
        save_json(STATE / MANIFEST, {"source": REPO_URL, "installed_at": date.today().isoformat(), "dest": str(dest),
                                     "divisions": only or "all", "files": files})
    tokens = desc_tokens(dest) if not args.dry_run else sum(len(a["description"]) for a in agents) // 4
    verb = "Would install" if args.dry_run else "Installed"
    print(f"{verb} {len(agents)} agents from The Agency into {dest}")
    for d in sorted(by_div, key=lambda k: -by_div[k]):
        print(f"  {d}: {by_div[d]}")
    print(f"New {len(added)}, updated {len(updated)}, already current {len(same)}"
          + (f", kept a copy of {len(backed)} of your own first in {bdir}" if backed and not args.dry_run else
             (f", {len(backed)} of your own would be copied aside first" if backed else "")))
    if lib.license:
        print(f"Licence: {lib.license}")
    if gone:
        print(f"No longer in the library, left in place: {', '.join(gone[:10])}{' and more' if len(gone) > 10 else ''}")
    if skipped:
        print(f"Claude Code will not load {len(skipped)}: {', '.join(skipped[:5])}")
    for n in notes[:5]:
        print(n)
    if tokens > DESC_TOKEN_NOTE:
        print(f"Note: the agents' descriptions now come to about {tokens:,} tokens. Claude Code shows a one line note at startup "
              f"above {DESC_TOKEN_NOTE:,}. Everything still works. To clear it, install the business divisions only.")
    say({"ok": True, "dry_run": args.dry_run, "dest": str(dest), "count": len(agents), "added": len(added), "updated": len(updated),
         "current": len(same), "backed_up": backed, "backup_dir": str(bdir) if backed and not args.dry_run else None,
         "by_division": by_div, "license": lib.license, "gone": gone, "will_not_load": skipped, "notes": notes,
         "desc_tokens": tokens, "token_note": tokens > DESC_TOKEN_NOTE})
    return 0


def installed_agents(dest: Path) -> list[dict]:
    man = load_json(STATE / MANIFEST, {})
    out = []
    for f, v in sorted(man.get("files", {}).items()):
        p = dest / f
        if not p.is_file():
            continue
        fields = frontmatter(p.read_bytes()) or {}
        out.append({"file": f, "stem": f[:-3], "name": fields.get("name", v.get("name", "")),
                    "division": v.get("division", ""), "description": fields.get("description", "")})
    return out


def cmd_roster(args) -> int:
    dest, is_project = discover_dir(args.dest)
    agents = scan_agents(dest) if is_project else installed_agents(dest)
    if not agents:
        raise Plain("The Agency is not installed yet. Run install first.")
    if args.find:
        words = [w for w in re.findall(r"[a-z0-9]+", args.find.lower()) if w not in STOP]
        agents = [a for a in agents if any(w in (a["name"] + " " + a["description"]).lower() for w in words)]
    groups: dict[str, list[str]] = {}
    for a in agents:
        groups.setdefault(a["division"], []).append(a["name"])
    for d in sorted(groups, key=lambda k: -len(groups[k])):
        names = groups[d]
        print(f"{d} ({len(names)}): {', '.join(names[:12])}{' and more' if len(names) > 12 else ''}")
    say({"ok": True, "count": len(agents), "divisions": {d: len(v) for d, v in groups.items()},
         "agents": [{"name": a["name"], "division": a["division"], "file": a["file"]} for a in agents]})
    return 0


def cmd_tier(args) -> int:
    data = load_json(STATE / SETTINGS, {})
    data.update(tier=args.tier, size=SIZES[args.tier])
    save_json(STATE / SETTINGS, data)
    print(f"Tier {args.tier}: up to {SIZES[args.tier]} agents on each job, plus one checker.")
    say({"ok": True, **data})
    return 0


def job_kind(job: str) -> str:
    text = f" {job.lower()} "
    for kind, words in KIND_WORDS:
        if any(w in text for w in words):
            return kind
    return "other"


def cmd_team(args) -> int:
    dest, is_project = discover_dir(args.dest)
    agents = scan_agents(dest) if is_project else installed_agents(dest)
    if not agents:
        raise Plain("The Agency is not installed yet. Run install first.")
    settings = load_json(STATE / SETTINGS, {})
    size = args.size or settings.get("size") or SIZES["basic"]
    size = max(1, min(int(size), MAX_SIZE))
    if is_project:  # the project's own limit wins, so every task is at most N agents plus one checker
        cap = project_config(dest).get("max_agents")
        if isinstance(cap, int) and cap >= 1:
            size = min(size, cap)
    by_stem = {a["stem"]: a for a in agents}
    checker = resolve_checker(agents, dest if is_project else None)
    checker_stem = checker["stem"] if checker else CHECKER[0]
    kind = job_kind(args.job)
    team, used = [], set()
    for stem, why in JOBS.get(kind, []):
        if len(team) >= size:
            break
        if stem in by_stem and stem != checker_stem:
            team.append({**by_stem[stem], "why": why})
            used.add(stem)
    if len(team) < size:  # fill from the job's own words, business divisions first
        words = [w for w in re.findall(r"[a-z0-9]+", args.job.lower()) if w not in STOP and len(w) > 2]
        scored = []
        for a in agents:
            if a["stem"] in used or a["stem"] == checker_stem:
                continue
            name, desc = a["name"].lower(), a["description"].lower()
            hits = sum(3 * (w in name) + desc.count(w) for w in words)
            if hits >= 2:  # one passing mention is not a reason to put an agent on the job
                scored.append((hits + (1 if a["division"] in BUSINESS else 0), a["name"], a))
        for _, _, a in sorted(scored, key=lambda t: (-t[0], t[1]))[: size - len(team)]:
            team.append({**a, "why": "matches the words of the job"})
            used.add(a["stem"])
    print(f"Job: {args.job} ({kind}). Team of {len(team)}:")
    for i, a in enumerate(team, 1):
        print(f"  {i}. {a['name']} ({a['division']}): {a['why']}")
    if checker:
        print(f"  Checker: {checker['name']}: {CHECKER[1]}")
    say({"ok": True, "job": args.job, "kind": kind, "size": size,
         "team": [{"name": a["name"], "division": a["division"], "file": a["file"], "why": a["why"]} for a in team],
         "checker": {"name": checker["name"], "file": checker["file"], "why": CHECKER[1]} if checker else None})
    return 0


# ---------------------------------------------------------------- the owner's own numbers

PREFERRED = ["clicks", "impressions", "amount spent", "spend", "cost", "results", "conversions", "revenue", "sales", "total"]


def number(v: str):
    v = (v or "").strip().replace(",", "").replace("$", "").replace("%", "")
    try:
        return float(v)
    except ValueError:
        return None


def summarize_csv(name: str, text: str, top: int = 15) -> list[str]:
    rows = list(csv.reader(io.StringIO(text)))
    rows = [r for r in rows if any(c.strip() for c in r)]
    if not rows:
        return [f"## {name}", "", "Empty.", ""]
    head, body = rows[0], rows[1:]
    sort_col = None
    for want in PREFERRED:
        for i, h in enumerate(head):
            if want in h.lower() and sum(1 for r in body[:50] if i < len(r) and number(r[i]) is not None) > len(body[:50]) // 2:
                sort_col = i
                break
        if sort_col is not None:
            break
    if sort_col is not None:
        body = sorted(body, key=lambda r: -(number(r[sort_col]) if sort_col < len(r) and number(r[sort_col]) is not None else -1))
    out = [f"## {name}", "", f"{len(rows) - 1:,} rows. Columns: {', '.join(head)}."]
    if sort_col is not None:
        out.append(f"Top {min(top, len(body))} by {head[sort_col]}:")
    out += ["", "| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    for r in body[:top]:
        out.append("| " + " | ".join((c.replace("|", "/")[:60]) for c in r) + " |")
    return out + [""]


def cmd_numbers(args) -> int:
    src = Path(args.file).expanduser()
    if not src.is_file():
        raise Plain(f"I could not find {src}. Check where the export was saved, usually Downloads.")
    parts = []
    if src.suffix.lower() == ".zip":
        try:
            zf = zipfile.ZipFile(src)
        except zipfile.BadZipFile:
            raise Plain(f"{src.name} is not a working zip file. Export it again.")
        for n in zf.namelist():
            if n.lower().endswith(".csv") and ".." not in n.split("/"):
                parts += summarize_csv(Path(n).name, zf.read(n).decode("utf-8-sig", "replace"))
    elif src.suffix.lower() in (".csv", ".txt"):
        parts += summarize_csv(src.name, src.read_text(encoding="utf-8-sig", errors="replace"))
    else:
        raise Plain(f"{src.name} is not a CSV or a zip of CSVs. Export it as CSV and run this again.")
    if not parts:
        raise Plain(f"{src.name} holds no CSV files.")
    out = Path(args.out).expanduser()
    out.mkdir(parents=True, exist_ok=True)
    target = out / "numbers.md"
    prior = target.read_text(encoding="utf-8") if target.is_file() else "# Your Own Numbers\n\n"
    target.write_text(prior + f"# From {src.name}\n\n" + "\n".join(parts) + "\n", encoding="utf-8", newline="\n")
    print("\n".join(parts[:30]))
    say({"ok": True, "file": src.name, "written": str(target)})
    return 0


# ---------------------------------------------------------------- the plan page

REQUIRED = {"business": dict, "job": dict, "parts": list}


def text_of(v) -> str:
    return "" if v is None else str(v)


def safe_url(u: str) -> str:
    u = text_of(u).strip()
    return u if re.match(r"^https?://[^\s\"'<>]+$", u) else ""


def load_job(folder: Path) -> dict:
    path = folder / "job.json"
    if not path.is_file():
        raise Plain(f"There is no job.json in {folder}. Write it first, using the layout in the skill.")
    try:
        job = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as e:
        raise Plain(f"job.json is not valid JSON (line {getattr(e, 'lineno', '?')}). Fix that line and run board again.")
    if not isinstance(job, dict):
        raise Plain("job.json should hold one object with business, job and parts.")
    for key, kind in REQUIRED.items():
        if not isinstance(job.get(key), kind):
            raise Plain(f"job.json is missing {key}. Add it and run board again.")
    if not job["parts"]:
        raise Plain("job.json has no parts yet. Each agent's part goes in parts.")
    for i, p in enumerate(job["parts"], 1):
        if not isinstance(p, dict) or not p.get("agent") or not p.get("summary"):
            raise Plain(f"Part {i} in job.json needs an agent and a summary.")
    return job


STYLE = """
:root{--ground:#f5f4ef;--card:#fffefb;--ink:#1e1d1a;--soft:#66635b;--line:#e4e1d8;--accent:#2d5b4f;--accent-soft:#e6eee9;
--s1:4px;--s2:8px;--s3:16px;--s4:24px;--s5:32px;--s6:48px}
@media (prefers-color-scheme:dark){:root{--ground:#171715;--card:#201f1c;--ink:#ecebe6;--soft:#a5a297;--line:#34322d;--accent:#8cc5b2;--accent-soft:#1f2c27}}
*{box-sizing:border-box}
body{margin:0;background:var(--ground);color:var(--ink);font:16px/1.55 -apple-system,"Segoe UI",system-ui,sans-serif}
main{max-width:1120px;margin:0 auto;padding:var(--s6) var(--s4) 80px}
.eyebrow{color:var(--soft);font-size:13px;letter-spacing:.04em;text-transform:uppercase;margin:0 0 var(--s2)}
h1{font:600 34px/1.15 Charter,Georgia,serif;margin:0 0 var(--s3);max-width:820px}
.goal{font-size:19px;line-height:1.45;margin:0 0 var(--s5);max-width:780px}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--s3);margin:0 0 var(--s6)}
.stat{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:var(--s3) var(--s4)}
.stat b{display:block;font:600 30px/1.1 Charter,Georgia,serif;font-variant-numeric:tabular-nums}
.stat span{color:var(--soft);font-size:13px}
h2{font:600 22px/1.2 Charter,Georgia,serif;margin:var(--s6) 0 var(--s3)}
.yes{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:12px;padding:var(--s2) var(--s4)}
.row{display:grid;grid-template-columns:1fr 220px 110px;gap:var(--s3);padding:var(--s3) 0;border-bottom:1px solid var(--line);align-items:baseline}
.row:last-child{border-bottom:0}
.who{color:var(--soft);font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cost{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;font-size:14px}
.plan{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:var(--s2) var(--s4)}
.step{display:grid;grid-template-columns:110px 1fr 220px;gap:var(--s3);padding:var(--s3) 0;border-bottom:1px solid var(--line);align-items:baseline}
.step:last-child{border-bottom:0}
.when{font-weight:600;white-space:nowrap;font-size:14px}
.mark{display:inline-block;margin-left:var(--s2);padding:1px 8px;border-radius:999px;background:var(--accent-soft);color:var(--accent);font-size:12px;white-space:nowrap}
.team{display:flex;flex-wrap:wrap;gap:var(--s2);margin:0 0 var(--s6);padding:0;list-style:none}
.team li{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:4px 12px;font-size:14px;white-space:nowrap}
.team li.checker{color:var(--soft)}
.stats{margin-bottom:var(--s4)}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--s3)}
.grid .part:last-child:nth-child(odd){grid-column:1/-1}
.part{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:var(--s4)}
.div{color:var(--soft);font-size:12px;letter-spacing:.04em;text-transform:uppercase;margin:0 0 var(--s1)}
.part h3{font-size:18px;margin:0 0 var(--s1)}
.part .title{font-weight:600;margin:0 0 var(--s2)}
.part p{margin:0 0 var(--s2)}
.part ul{margin:0 0 var(--s2);padding-left:20px}.part li{margin:2px 0}
.after{color:var(--soft);font-size:14px;border-top:1px solid var(--line);padding-top:var(--s2);margin-top:var(--s3)}
.check{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:var(--s4)}
.check p{margin:0 0 var(--s2)}
footer{margin-top:var(--s6);color:var(--soft);font-size:14px}
footer ul{padding-left:20px}
footer a{color:var(--accent);overflow-wrap:anywhere}
@media (max-width:720px){
main{padding:var(--s5) var(--s3) 64px}
h1{font-size:28px}.goal{font-size:17px}
.stats{grid-template-columns:repeat(3,1fr);gap:var(--s2)}.stat{padding:var(--s2) var(--s3)}.stat b{font-size:24px}
.stat span{font-size:12px;white-space:nowrap}.team li{font-size:13px}
.row,.step{grid-template-columns:1fr;gap:var(--s1)}
.cost{text-align:left}
.grid{grid-template-columns:1fr}
.yes,.plan{padding:var(--s1) var(--s3)}.part,.check{padding:var(--s3)}
}
"""
CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"


def nice_date(d: str) -> str:
    try:
        y, m, dd = (int(x) for x in d.split("-"))
        return date(y, m, dd).strftime("%b %d, %Y").replace(" 0", " ")
    except (ValueError, AttributeError):
        return d or date.today().strftime("%b %d, %Y").replace(" 0", " ")


def board_html(job: dict) -> str:
    e = lambda v: html.escape(text_of(v), quote=True)  # noqa: E731
    biz, task, parts = job["business"], job["job"], job["parts"]
    plan = [s for s in job.get("plan", []) if isinstance(s, dict)]
    yes = [a for a in job.get("approvals", []) if isinstance(a, dict)]
    title = f"{text_of(task.get('title')) or 'The Job'}: {text_of(biz.get('name'))}"
    out = ["<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">",
           f"<meta http-equiv=\"Content-Security-Policy\" content=\"{CSP}\">",
           "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
           f"<title>{e(title)}</title><style>{STYLE}</style></head><body><main>",
           f"<p class=\"eyebrow\">{e(biz.get('name'))} &middot; {e(nice_date(text_of(job.get('date'))))}</p>",
           f"<h1>{e(task.get('title'))}</h1>"]
    if task.get("goal"):
        out.append(f"<p class=\"goal\">{e(task.get('goal'))}</p>")
    team_count = len({text_of(p.get('agent')) for p in parts})
    out.append("<div class=\"stats\">"
               f"<div class=\"stat\"><b>{team_count}</b><span>Agents On It</span></div>"
               f"<div class=\"stat\"><b>{len(plan)}</b><span>Steps</span></div>"
               f"<div class=\"stat\"><b>{len(yes)}</b><span>Need Your Yes</span></div></div>")
    names = list(dict.fromkeys(text_of(p.get("agent")) for p in parts))
    chk0 = job.get("checker") if isinstance(job.get("checker"), dict) else {}
    out.append("<ul class=\"team\">" + "".join(f"<li>{e(n)}</li>" for n in names)
               + (f"<li class=\"checker\">{e(chk0.get('agent'))}, checker</li>" if chk0.get("agent") else "") + "</ul>")
    if yes:
        out.append("<h2>Needs Your Yes</h2><div class=\"yes\">")
        for a in yes:
            out.append(f"<div class=\"row\"><div>{e(a.get('what'))}</div><div class=\"who\">{e(a.get('who'))}</div>"
                       f"<div class=\"cost\">{e(a.get('cost') or '')}</div></div>")
        out.append("</div>")
    if plan:
        out.append("<h2>The Plan</h2><div class=\"plan\">")
        for s in plan:
            mark = "<span class=\"mark\">Your yes</span>" if s.get("needs_yes") else ""
            out.append(f"<div class=\"step\"><div class=\"when\">{e(s.get('when'))}</div><div>{e(s.get('step'))}{mark}</div>"
                       f"<div class=\"who\">{e(s.get('owner'))}</div></div>")
        out.append("</div>")
    out.append("<h2>Who Did What</h2><div class=\"grid\">")
    for p in parts:
        out.append("<article class=\"part\">")
        if p.get("division"):
            out.append(f"<p class=\"div\">{e(text_of(p.get('division')).replace('-', ' '))}</p>")
        out.append(f"<h3>{e(p.get('agent'))}</h3>")
        if p.get("title"):
            out.append(f"<p class=\"title\">{e(p.get('title'))}</p>")
        out.append(f"<p>{e(p.get('summary'))}</p>")
        items = [i for i in p.get("deliverables", []) if text_of(i).strip()]
        if items:
            out.append("<ul>" + "".join(f"<li>{e(i)}</li>" for i in items) + "</ul>")
        if p.get("changed_after_review"):
            out.append(f"<p class=\"after\">After reading the others: {e(p.get('changed_after_review'))}</p>")
        out.append("</article>")
    out.append("</div>")
    chk = job.get("checker")
    if isinstance(chk, dict) and chk.get("verdict"):
        out.append(f"<h2>Checked By {e(chk.get('agent') or 'The Checker')}</h2><div class=\"check\"><p>{e(chk.get('verdict'))}</p>")
        fixes = [f for f in chk.get("fixes", []) if text_of(f).strip()]
        if fixes:
            out.append("<ul>" + "".join(f"<li>{e(f)}</li>" for f in fixes) + "</ul>")
        out.append("</div>")
    rd = job.get("_rounds")
    if isinstance(rd, dict):
        out.append(f"<h2>Review Status</h2><div class=\"check\"><p>{e(rd.get('status'))}: {e(rd.get('round'))} of {e(rd.get('max'))} review rounds used.</p>")
        if rd.get("unresolved"):
            out.append("<p>Still unresolved, not claimed as done:</p><ul>" + "".join(f"<li>{e(u)}</li>" for u in rd["unresolved"]) + "</ul>")
        out.append("</div>")
    out.append("<footer>")
    nums = [n for n in job.get("numbers_used", []) if text_of(n).strip()]
    out.append(f"<p>Your numbers: {e('; '.join(nums))}</p>" if nums else "<p>Your numbers: none connected, so every figure is an estimate.</p>")
    srcs = [s for s in job.get("sources", []) if isinstance(s, dict)]
    if srcs:
        out.append("<p>Read for this plan:</p><ul>")
        for s in srcs:
            u = safe_url(s.get("url"))
            label = e(s.get("title") or s.get("url"))
            out.append(f"<li><a href=\"{e(u)}\" rel=\"noreferrer\">{label}</a></li>" if u else f"<li>{label}</li>")
        out.append("</ul>")
    out.append("<p>Nothing in this plan was sent, posted, published or bought.</p></footer></main></body></html>")
    return "".join(out)


def board_md(job: dict) -> str:
    biz, task, parts = job["business"], job["job"], job["parts"]
    t = text_of
    out = [f"# {t(task.get('title'))}", "", f"{t(biz.get('name'))}, {nice_date(t(job.get('date')))}", ""]
    if task.get("goal"):
        out += [t(task.get("goal")), ""]
    yes = [a for a in job.get("approvals", []) if isinstance(a, dict)]
    if yes:
        out += ["## Needs Your Yes", ""] + [f"- {t(a.get('what'))} ({t(a.get('who'))}{', ' + t(a.get('cost')) if a.get('cost') else ''})" for a in yes] + [""]
    plan = [s for s in job.get("plan", []) if isinstance(s, dict)]
    if plan:
        out += ["## The Plan", "", "| When | Step | Who |", "|---|---|---|"]
        out += [f"| {t(s.get('when'))} | {t(s.get('step'))}{' (your yes)' if s.get('needs_yes') else ''} | {t(s.get('owner'))} |" for s in plan]
        out.append("")
    out += ["## Who Did What", ""]
    for p in parts:
        out += [f"### {t(p.get('agent'))}" + (f": {t(p.get('title'))}" if p.get("title") else ""), "", t(p.get("summary")), ""]
        out += [f"- {t(i)}" for i in p.get("deliverables", []) if t(i).strip()]
        if p.get("changed_after_review"):
            out += ["", f"After reading the others: {t(p.get('changed_after_review'))}"]
        if p.get("file"):
            out += ["", f"The full part: {t(p.get('file'))}"]
        out.append("")
    chk = job.get("checker")
    if isinstance(chk, dict) and chk.get("verdict"):
        out += [f"## Checked By {t(chk.get('agent') or 'The Checker')}", "", t(chk.get("verdict")), ""]
        out += [f"- {t(f)}" for f in chk.get("fixes", []) if t(f).strip()] + [""]
    rd = job.get("_rounds")
    if isinstance(rd, dict):
        out += ["## Review Status", "", f"{t(rd.get('status'))}: {t(rd.get('round'))} of {t(rd.get('max'))} review rounds used.", ""]
        if rd.get("unresolved"):
            out += ["Still unresolved, not claimed as done:"] + [f"- {t(u)}" for u in rd["unresolved"]] + [""]
    srcs = [s for s in job.get("sources", []) if isinstance(s, dict)]
    if srcs:
        out += ["## Read For This Plan", ""] + [f"- {t(s.get('title'))}: {t(s.get('url'))}" for s in srcs] + [""]
    out += ["Nothing in this plan was sent, posted, published or bought.", ""]
    return "\n".join(out)


ROUNDS = "rounds.json"
COMBINED_MD, COMBINED_JSON = "combined.md", "combined.json"


def part_hashes(folder: Path) -> dict:
    return {p.name: sha(p.read_bytes()) for p in sorted((folder / "parts").glob("*.md"))}


def cmd_combine(args) -> int:
    """Write combined.md: every part, in order, as one versioned file. Reviewers read this, never old summaries."""
    folder = Path(args.folder).expanduser()
    hashes = part_hashes(folder)
    if not hashes:
        raise Plain(f"There are no parts in {folder / 'parts'} yet. Save each specialist's part there first.")
    dest = project_agents_dir()
    limit = project_config(dest).get("max_agents", MAX_SIZE) if dest else MAX_SIZE
    if len(hashes) > limit:
        raise Plain(f"There are {len(hashes)} parts but this project allows {limit} specialists per job. "
                    "Keep checker reports in a reviews folder, not in parts, and drop extra parts.")
    version = int(load_json(folder / COMBINED_JSON, {}).get("version", 0)) + 1
    body = [f"# Combined results, version {version}", "",
            "This is the latest combined text of every part. Review this file, not earlier summaries.", ""]
    for name in hashes:
        body += [f"## {name}", "", (folder / "parts" / name).read_text(encoding="utf-8").strip(), ""]
    (folder / COMBINED_MD).write_text("\n".join(body), encoding="utf-8", newline="\n")
    save_json(folder / COMBINED_JSON, {"version": version, "parts": hashes})
    print(f"Combined version {version}: {len(hashes)} parts in {(folder / COMBINED_MD).resolve()}")
    say({"ok": True, "version": version, "parts": len(hashes), "file": str((folder / COMBINED_MD).resolve())})
    return 0


def cmd_rounds(args) -> int:
    """Keeps count of review-and-correction rounds, at most three, and refuses to call an open problem solved."""
    folder = Path(args.folder).expanduser()
    limit = review_limit(project_agents_dir())
    st = load_json(folder / ROUNDS, {"max": limit, "round": 0, "status": "open", "history": [], "unresolved": []})
    st["max"] = limit
    comb = load_json(folder / COMBINED_JSON, {})
    fresh = bool(comb) and comb.get("parts") == part_hashes(folder)

    def finish(msg: str) -> int:
        save_json(folder / ROUNDS, st)
        print(msg)
        say({"ok": True, "status": st["status"], "round": st["round"], "max": st["max"], "unresolved": st["unresolved"]})
        return 0

    if args.action == "status":
        return finish(f"Status {st['status']}: {st['round']} of {st['max']} review rounds used."
                      + (f" Unresolved: {'; '.join(st['unresolved'])}" if st["unresolved"] else ""))
    if args.action == "start":
        if st["status"] in ("passed", "unresolved"):
            raise Plain(f"This job is already closed as {st['status']}. Start a new job folder for a new run.")
        if st["round"] >= st["max"]:
            raise Plain(f"The limit of {st['max']} review rounds is used up. Close the job and report what is unresolved.")
        if not comb:
            raise Plain("Run combine first, so the checker reviews the latest combined results.")
        if not fresh:
            raise Plain("A part changed since the last combine, so the checker would read old text. Run combine again, then start.")
        st["round"] += 1
        st["history"].append({"round": st["round"], "combined_version": comb["version"]})
        return finish(f"Round {st['round']} of {st['max']} started on combined version {comb['version']}.")
    # close
    if st["round"] < 1:
        raise Plain("No review round has started. Run start first.")
    if st["status"] in ("passed", "unresolved"):
        raise Plain(f"This job is already closed as {st['status']}.")
    items = [i.strip() for i in (args.unresolved or []) if i.strip()]
    if args.verdict == "pass":
        if items:
            raise Plain("You listed unresolved items and also said pass. A pass means nothing is left open.")
        if not fresh or comb.get("version") != st["history"][-1]["combined_version"]:
            raise Plain("The parts changed after this round began, so the pass would not cover the latest text. Combine and review again.")
        st["status"], st["unresolved"] = "passed", []
        return finish(f"Passed in round {st['round']} of {st['max']}, on combined version {comb['version']}.")
    if not items:
        raise Plain("Name what is still open with --unresolved, or the checker's findings cannot be tracked.")
    st["unresolved"] = items
    if st["round"] >= st["max"]:
        st["status"] = "unresolved"
        return finish(f"Round limit reached with {len(items)} unresolved. Report them; do not call this done.")
    st["status"] = "open"
    return finish(f"Round {st['round']} done, {st['max'] - st['round']} left. Send each finding to its owner, then combine again.")


def cmd_board(args) -> int:
    folder = Path(args.folder).expanduser()
    job = load_job(folder)
    job["_rounds"] = load_json(folder / ROUNDS, None)
    (folder / "plan.html").write_text(board_html(job), encoding="utf-8", newline="\n")
    (folder / "plan.md").write_text(board_md(job), encoding="utf-8", newline="\n")
    print(f"Plan page: {(folder / 'plan.html').resolve()}")
    print(f"Same plan as text: {(folder / 'plan.md').resolve()}")
    say({"ok": True, "html": str((folder / "plan.html").resolve()), "md": str((folder / "plan.md").resolve()),
         "parts": len(job["parts"]), "approvals": len(job.get("approvals", []))})
    return 0


def cmd_remove(args) -> int:
    dest = agents_dir(args.dest)
    man = load_json(STATE / MANIFEST, {})
    files = man.get("files", {})
    if not files:
        raise Plain("There is no record of The Agency being installed by this skill, so I removed nothing.")
    removed, kept = 0, []
    bdir = backup_dir(dest)
    for f, v in files.items():
        p = dest / f
        if not p.is_file():
            continue
        if sha(p.read_bytes()) != v.get("sha256"):
            bdir.mkdir(parents=True, exist_ok=True)
            shutil.copy2(p, bdir / f)
            kept.append(f)
        p.unlink()
        removed += 1
    (STATE / MANIFEST).unlink()
    print(f"Removed {removed} agents of The Agency from {dest}. Your own agents were not touched."
          + (f" {len(kept)} you had changed were copied to {bdir} first." if kept else ""))
    say({"ok": True, "removed": removed, "changed_copied": kept})
    return 0


def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except AttributeError:
            pass
    ap = argparse.ArgumentParser(description="Install The Agency into Claude Code and give the team one job.")
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("check", "install", "roster", "team", "remove"):
        p = sub.add_parser(name)
        p.add_argument("--dest", help=argparse.SUPPRESS)
        if name == "install":
            p.add_argument("--from", dest="source")
            p.add_argument("--divisions")
            p.add_argument("--dry-run", action="store_true")
            p.add_argument("--url", help=argparse.SUPPRESS)
        if name == "roster":
            p.add_argument("--find")
        if name == "team":
            p.add_argument("--job", required=True)
            p.add_argument("--size", type=int)
    sub.add_parser("tier").add_argument("tier", choices=sorted(SIZES))
    p = sub.add_parser("numbers")
    p.add_argument("--file", required=True)
    p.add_argument("--out", required=True)
    sub.add_parser("board").add_argument("folder")
    sub.add_parser("combine").add_argument("folder")
    p = sub.add_parser("rounds")
    p.add_argument("action", choices=["status", "start", "close"])
    p.add_argument("folder")
    p.add_argument("--verdict", choices=["pass", "needs-work"])
    p.add_argument("--unresolved", action="append")
    args = ap.parse_args()
    try:
        return {"check": cmd_check, "install": cmd_install, "roster": cmd_roster, "tier": cmd_tier, "team": cmd_team,
                "numbers": cmd_numbers, "board": cmd_board, "remove": cmd_remove,
                "combine": cmd_combine, "rounds": cmd_rounds}[args.cmd](args)
    except Plain as e:
        print(str(e))
        say({"ok": False, "error": str(e)})
        return 1
    except OSError as e:
        msg = f"I could not read or write {getattr(e, 'filename', '') or 'a file'} ({e.strerror or e.__class__.__name__}). Check the folder exists and is not open elsewhere, then run this again."
        print(msg)
        say({"ok": False, "error": msg})
        return 1


if __name__ == "__main__":
    sys.exit(main())
