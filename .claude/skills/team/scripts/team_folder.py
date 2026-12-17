"""team_folder.py: keep one shared team skills folder clean, and install from it.

The shared folder lives in Google Drive. This script only ever works on folders that are
already on this computer (through Google Drive for desktop, or a downloaded copy). It never
signs in to anything and never touches the internet.

    python -I team_folder.py find-drive
    python -I team_folder.py business [--set <folder>]
    python -I team_folder.py init   <shared folder>
    python -I team_folder.py stage  --from <your skills folder> --to <shared folder> NAME [NAME ...]
    python -I team_folder.py check  <shared folder>
    python -I team_folder.py status --from <shared folder> --to <your skills folder>
    python -I team_folder.py install --from <shared folder> --to <your skills folder> [--only NAME ...] [--dry-run]
    python -I team_folder.py zip    --from <shared folder> --out <folder> [--only NAME ...]

The rule it enforces: the shared folder holds skills and install notes only. Never mail,
memory files, contact lists, exports, keys, a brain folder or its files, or anything else
from someone's own setup. Every command ends with one line of JSON that sums up what happened.

business finds this person's business folder the one way every skill does: the current folder
if it holds brain/, a parent up to 3 levels up that holds brain/, then the path saved in
~/.config/claude-skills/business-folder.txt. It never searches the computer. --set makes brain/
in the folder named and saves that path; a home folder or a whole drive is refused.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import string
import sys
import time
import zipfile
from datetime import date
from pathlib import Path

SKILLS = "skills"
NOTES = "install notes"
SETUP = "setup files"
START = "START HERE.md"
SETUP_OK = {"folder-prompt.md"}
MANIFEST = "team-skills.json"
SELF_NAME = "team_folder.py"
ROOT_OK = {SKILLS, NOTES, SETUP, START, MANIFEST, SELF_NAME}
# Files the operating system or Drive may drop into any folder. Ignored, never copied.
OS_JUNK = {"desktop.ini", ".ds_store", "thumbs.db", "icon\r", ".localized"}

NAME_RX = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")
TEXT_EXT = {".md", ".txt", ".py", ".js", ".mjs", ".ts", ".sh", ".ps1", ".json", ".yaml", ".yml",
            ".html", ".css", ".svg", ".toml"}
IMAGE_EXT = {".png", ".jpg", ".jpeg", ".gif", ".webp"}
# Memory and context files belong to one person's setup. They never go in a team folder.
BLOCKED_NAMES = {"claude.md", "claude.local.md", "agents.md", "agents.override.md", "memory.md",
                 "memory-setup.md", "keys.env"}
# File names (before the extension) that are almost always a saved key or login.
BLOCKED_STEMS = {"secret", "secrets", "token", "tokens", "password", "passwords", "credential",
                 "credentials", "keys", "private-key", "id_rsa", "id_ed25519"}
MAX_FILE = 2 * 1024 * 1024
MAX_SKILL = 25 * 1024 * 1024

# Shapes of real keys and tokens. A skill that carries one is refused.
SECRET_RX = [
    (re.compile(r"sk-ant-[A-Za-z0-9_\-]{20,}"), "an Anthropic key"),
    (re.compile(r"\bsk-[A-Za-z0-9]{32,}"), "an API secret key"),
    (re.compile(r"AIza[0-9A-Za-z_\-]{35}"), "a Google API key"),
    (re.compile(r"\bghp_[A-Za-z0-9]{36}"), "a GitHub token"),
    (re.compile(r"\bxox[abpr]-[A-Za-z0-9\-]{10,}"), "a Slack token"),
    (re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"), "a private key"),
    (re.compile(r"\bapify_api_[A-Za-z0-9]{20,}"), "an Apify token"),
    (re.compile(r"\bya29\.[0-9A-Za-z_\-]{20,}"), "a Google sign-in token"),
    (re.compile(r"\bAKIA[0-9A-Z]{16}\b"), "an Amazon key"),
    (re.compile(r"\bEAA[A-Za-z0-9]{40,}"), "a Meta token"),
]
EMAIL_RX = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")
SAFE_EMAIL = re.compile(r"@(example\.(com|org|net)|yourcompany\.com|company\.com)$", re.I)
# The brain folder and its files hold one business's private detail. They never go in a team folder.
BRAIN = "brain"
BRAIN_FILES = {"facts.md", "voice-me.md", "voice-brand.md", "workflows.md", "requests.md", "schedule.md", "team.md"}
SYNC_WORDS = ("onedrive", "dropbox", "google drive", "googledrive", "my drive", "shared drives", "icloud",
              "mobile documents", "cloudstorage", "sharepoint", "box sync")


def pointer_file() -> Path:
    return Path.home() / ".config" / "claude-skills" / "business-folder.txt"


class Stop(Exception):
    """A plain sentence for the person, plus the next step."""


def say(text: str) -> None:
    print(text, flush=True)


def summary(data: dict) -> None:
    print(json.dumps(data, ensure_ascii=False), flush=True)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 16), b""):
            h.update(chunk)
    return h.hexdigest()


def fingerprint(files: dict[str, str]) -> str:
    h = hashlib.sha256()
    for rel in sorted(files):
        h.update(f"{rel}\0{files[rel]}\n".encode("utf-8"))
    return h.hexdigest()


def is_junk(name: str) -> bool:
    return name.lower() in OS_JUNK


def scan_text(path: Path, rel: str, problems: list[str], warnings: list[str]) -> None:
    try:
        text = path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        problems.append(f"{rel} is not plain text")
        return
    for rx, label in SECRET_RX:
        if rx.search(text):
            problems.append(f"{rel} looks like it holds {label}")
    emails = {m.group(0) for m in EMAIL_RX.finditer(text) if not SAFE_EMAIL.search(m.group(0))}
    if emails:
        warnings.append(f"{rel} has {len(emails)} email address(es) in it. Read them before you share it")


def check_file(path: Path, rel: str, problems: list[str], warnings: list[str], allowed: set[str]) -> bool:
    """True when the file may be copied. Problems explain every refusal."""
    name = path.name.lower()
    if path.is_symlink():
        problems.append(f"{rel} is a shortcut to somewhere else, not a real file")
        return False
    if name.startswith("."):
        problems.append(f"{rel} is a hidden file")
        return False
    if name in BLOCKED_NAMES:
        problems.append(f"{rel} is a memory or settings file from someone's own setup")
        return False
    if Path(name).stem in BLOCKED_STEMS or name.endswith(".env"):
        problems.append(f"{rel} has a name that suggests a password or key")
        return False
    ext = path.suffix.lower()
    if ext not in allowed:
        problems.append(f"{rel} is a {ext or 'no extension'} file, which does not belong in a skill")
        return False
    size = path.stat().st_size
    if size > MAX_FILE:
        problems.append(f"{rel} is {size // 1024} KB, over the 2 MB limit for one file")
        return False
    if ext in TEXT_EXT:
        before = len(problems)
        scan_text(path, rel, problems, warnings)
        if len(problems) > before:
            return False
    return True


def read_frontmatter(text: str) -> dict[str, str]:
    m = re.match(r"---\r?\n(.*?)\r?\n---\r?\n", text, re.S)
    if not m:
        return {}
    out = {}
    for line in m.group(1).splitlines():
        key, sep, val = line.partition(":")
        if sep and not line.startswith((" ", "\t")):
            out[key.strip()] = val.strip()
    return out


def validate_skill(folder: Path) -> tuple[list[str], list[str], dict[str, str], str]:
    """Return (problems, warnings, files rel->sha256, description) for one skill folder."""
    problems: list[str] = []
    warnings: list[str] = []
    files: dict[str, str] = {}
    name = folder.name
    if not NAME_RX.match(name):
        problems.append(f"the folder name '{name}' must be lowercase letters, numbers and dashes")
    if folder.is_symlink():
        problems.append(f"{name} is a shortcut to somewhere else, not a real folder")
        return problems, warnings, files, ""
    skill_md = folder / "SKILL.md"
    desc = ""
    if not skill_md.is_file():
        problems.append(f"{name} has no SKILL.md, so it is not a skill")
    else:
        fm = read_frontmatter(skill_md.read_text(encoding="utf-8", errors="replace"))
        if not fm.get("description"):
            problems.append(f"{name}/SKILL.md has no description line at the top")
        desc = fm.get("description", "")[:200]
        if fm.get("name") and fm["name"] != name:
            warnings.append(f"{name}/SKILL.md calls itself '{fm['name']}'; the folder name is what people type")
    total = 0
    for path in sorted(folder.rglob("*")):
        rel_parts = path.relative_to(folder).parts
        if "__pycache__" in rel_parts or is_junk(path.name):
            continue
        rel = "/".join(rel_parts)
        if any(p.startswith(".") for p in rel_parts[:-1]):
            continue  # reported once, at the hidden folder itself
        if path.is_dir() and not path.is_symlink():
            if path.name.startswith("."):
                problems.append(f"{name}/{rel} is a hidden folder")
            if path.name.lower() == BRAIN:
                problems.append(f"{name}/{rel} is a brain folder, which holds one business's private facts and notes")
            continue
        if check_file(path, f"{name}/{rel}", problems, warnings, TEXT_EXT | IMAGE_EXT):
            files[rel] = sha256_file(path)
            total += path.stat().st_size
    if total > MAX_SKILL:
        problems.append(f"{name} is {total // (1024 * 1024)} MB in all, over the 25 MB limit")
    return problems, warnings, files, desc


def installed_files(folder: Path) -> dict[str, str]:
    out = {}
    if not folder.is_dir():
        return out
    for path in sorted(folder.rglob("*")):
        parts = path.relative_to(folder).parts
        if path.is_file() and "__pycache__" not in parts and not is_junk(path.name):
            out["/".join(parts)] = sha256_file(path)
    return out


def copy_files(src: Path, dest: Path, files: dict[str, str]) -> None:
    for rel in files:
        target = dest / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src / rel, target)


def stamp() -> str:
    return time.strftime("%Y%m%d-%H%M%S")


def need_dir(path: Path, what: str) -> Path:
    path = path.expanduser()
    if not path.is_dir():
        raise Stop(f"I cannot find {what} at {path}. Check the path, or ask me to look for it.")
    return path.resolve()


def apart(a: Path, b: Path) -> None:
    a, b = a.resolve(), b.resolve()
    if a == b or a in b.parents or b in a.parents:
        raise Stop("The shared folder and the skills folder overlap. They must be two separate folders.")


def in_drive(path: Path) -> bool:
    s = str(path).lower()
    return any(k in s for k in ("my drive", "google drive", "googledrive", "cloudstorage", "shared drives"))


# ---------------------------------------------------------------- commands

def cmd_find_drive(args) -> int:
    found: list[str] = []
    roots: list[Path] = [Path(r) for r in (args.search or [])]
    if not roots:
        if os.name == "nt":
            roots = [Path(f"{letter}:\\") for letter in string.ascii_uppercase]
        else:
            home = Path.home()
            roots = sorted((home / "Library" / "CloudStorage").glob("GoogleDrive-*")) + [Path("/Volumes/GoogleDrive")]
    for root in roots:
        try:
            for sub in ("My Drive", "Shared drives"):
                if (root / sub).is_dir():
                    found.append(str(root / sub))
        except OSError:
            continue
    if found:
        say("Google Drive for desktop is on this computer. Its folders:")
        for f in found:
            say(f"  {f}")
    else:
        say("I did not find Google Drive for desktop on this computer. That is fine: use the download route, "
            "or install Drive for desktop from https://www.google.com/drive/download/")
    summary({"command": "find-drive", "found": found})
    return 0


def ensure_layout(shared: Path) -> list[str]:
    made = []
    for sub in (SKILLS, NOTES, SETUP):
        if not (shared / sub).is_dir():
            (shared / sub).mkdir(parents=True)
            made.append(sub)
    me = Path(__file__).resolve()
    there = shared / SELF_NAME
    if me != there.resolve() and (not there.is_file() or sha256_file(there) != sha256_file(me)):
        shutil.copyfile(me, there)
        made.append(SELF_NAME)
    return made


def write_manifest(shared: Path) -> dict:
    skills = {}
    for folder in sorted(p for p in (shared / SKILLS).iterdir() if p.is_dir()):
        problems, _warn, files, desc = validate_skill(folder)
        if not problems:
            skills[folder.name] = {"fingerprint": fingerprint(files), "files": len(files), "description": desc}
    data = {"made_by": SELF_NAME, "updated": date.today().isoformat(), "skills": skills}
    (shared / MANIFEST).write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return data


def brain_clash(shared: Path) -> None:
    """The shared folder may not be a business folder, nor sit inside a brain folder."""
    s = shared.expanduser().resolve()
    if (s / BRAIN).exists():
        raise Stop(f"{s} has a brain folder in it, so it is someone's business folder. The team folder must be its own "
                   "folder, with nothing private in it. Pick or make a separate folder called Team Skills.")
    if any(p.name.lower() == BRAIN for p in [s] + list(s.parents)):
        raise Stop(f"{s} is inside a brain folder. The team folder must be its own folder, outside every brain folder.")


def _plain(p) -> str:
    """The path as text, made absolute without touching the disk (no stat, no listing)."""
    return os.path.normcase(os.path.abspath(os.path.expanduser(str(p)))).rstrip("\\/")


def too_wide(folder: Path) -> str:
    # Judged from the path alone first, so a home folder or a drive is never opened to decide.
    absf = Path(os.path.abspath(os.path.expanduser(str(folder))))
    if absf.parent == absf:
        return f"{absf} is a whole drive"
    if _plain(absf) == _plain(Path.home()):
        return f"{absf} is your home folder"
    folder = folder.resolve()  # a link that points at a drive or the home folder (the home folder itself is never resolved)
    if folder.parent == folder:
        return f"{folder} is a whole drive"
    if _plain(folder) == _plain(Path.home()):
        return f"{folder} is your home folder"
    return ""


def saved_business() -> Path | None:
    """The folder saved in business-folder.txt, when it is still a usable business folder."""
    try:
        saved = pointer_file().read_text(encoding="utf-8-sig").strip().strip('"')
    except OSError:
        return None
    if not saved:
        return None
    folder = Path(saved).expanduser()
    if too_wide(folder) or not (folder / BRAIN).is_dir():
        return None
    return folder.resolve()


def find_business() -> tuple:
    here = Path(os.path.abspath(os.getcwd()))
    for depth, folder in enumerate([here] + list(here.parents)[:3]):
        if too_wide(folder):
            continue  # a home folder or a drive is never looked inside, not even for brain/
        if (folder / BRAIN).is_dir():
            return folder.resolve(), "this folder" if depth == 0 else f"{depth} folder(s) up"
    try:
        saved = pointer_file().read_text(encoding="utf-8-sig").strip().strip('"')
    except OSError:
        saved = ""
    if saved:
        folder = Path(saved).expanduser()
        if not too_wide(folder) and (folder / BRAIN).is_dir():
            return folder.resolve(), f"saved in {pointer_file()}"
        return None, f"the saved business folder {folder} is gone or has no brain folder"
    return None, "no folder with a brain folder in it was found here or up to 3 levels up, and none is saved"


def shared_or_synced(folder: Path) -> list[str]:
    found = []
    for d in [folder] + list(folder.parents):
        config = d / ".git" / "config"
        if config.is_file():
            try:
                if "[remote " in config.read_text(encoding="utf-8", errors="replace"):
                    found.append("it is a git folder with a remote, so a push sends it to another computer")
            except OSError:
                pass
            break
    hit = next((w for w in SYNC_WORDS if w in str(folder).lower()), "")
    if hit:
        found.append(f"its path has {hit} in it, so it is a synced or shared folder")
    return found


def cmd_business(args) -> int:
    if args.set:
        why = too_wide(Path(args.set))
        if why:
            saved = saved_business()
            say(f"Stopped: {why}. It needs to be the one folder that holds the business or this person's work. "
                "Nothing inside it was listed or read.")
            if saved:
                say(f"SAVED FOLDER: {saved} is already saved as the business folder. Offer it first, in one line: "
                    f"\"Your saved business folder is {saved}. Use that one?\"")
            else:
                say("No business folder is saved yet. Ask which folder holds the business.")
            summary({"command": "business", "found": None, "refused": why, "saved": str(saved) if saved else None})
            return 2
        folder = Path(args.set).expanduser().resolve()
        if not folder.is_dir():
            raise Stop(f"There is no folder at {folder}. Check the path.")
        (folder / BRAIN).mkdir(exist_ok=True)
        pointer_file().parent.mkdir(parents=True, exist_ok=True)
        pointer_file().write_text(str(folder) + "\n", encoding="utf-8")
        found, how = folder, "just set"
        say(f"Saved: the business folder is {folder}. It has a brain folder now, and every skill finds it from here.")
    else:
        found, how = find_business()
    if not found:
        say(f"The business folder was not found ({how}). Ask once, in one line: \"Which folder holds your business?\" "
            "Offer the current folder, then run business --set with the answer.")
        summary({"command": "business", "found": None, "why": how})
        return 2
    warn = shared_or_synced(found)
    unsaved = False
    if not args.set:
        say(f"Business folder: {found} ({how}).")
        try:
            saved = pointer_file().read_text(encoding="utf-8-sig").strip()
        except OSError:
            saved = ""
        if not saved and not how.startswith("saved in"):
            unsaved = True
            say(f"SAVE IT: no business folder is saved for other sessions yet. Run business --set \"{found}\" "
                "so a session started in another folder finds this one too.")
    if warn:
        say("WARN ONCE: " + "; ".join(warn) + ". Say it once, and note in setup.md that it was said.")
    summary({"command": "business", "found": str(found), "how": how, "warn": warn, "unsaved": unsaved})
    return 0


def cmd_init(args) -> int:
    shared = Path(args.shared).expanduser()
    brain_clash(shared)
    shared.mkdir(parents=True, exist_ok=True)
    made = ensure_layout(shared)
    write_manifest(shared)
    say(f"The shared folder is ready at {shared}.")
    if not in_drive(shared):
        say("It is not inside Google Drive for desktop, so you will upload it to Drive by hand when it is filled.")
    summary({"command": "init", "folder": str(shared), "made": made, "in_drive": in_drive(shared)})
    return 0


def cmd_stage(args) -> int:
    src_root = need_dir(Path(args.source), "your skills folder")
    shared = Path(args.to).expanduser()
    brain_clash(shared)
    shared.mkdir(parents=True, exist_ok=True)
    apart(src_root, shared)
    ensure_layout(shared)
    backup_root = Path(args.backup).expanduser() if args.backup else Path.home() / ".config" / "claude-skills" / "team" / "backups"
    result = {"command": "stage", "added": [], "updated": [], "same": [], "refused": [], "warnings": [], "backups": []}
    for name in args.names:
        src = src_root / name
        if not src.is_dir():
            say(f"Not shared: {name}. There is no skill folder called {name} in {src_root}.")
            result["refused"].append({"skill": name, "why": ["not found"]})
            continue
        problems, warnings, files, _desc = validate_skill(src)
        for w in warnings:
            say(f"Check: {w}.")
        result["warnings"] += warnings
        if problems:
            say(f"Not shared: {name}. " + " ".join(p[0].upper() + p[1:] + "." for p in problems))
            result["refused"].append({"skill": name, "why": problems})
            continue
        dest = shared / SKILLS / name
        if dest.exists():
            if installed_files(dest) == files:
                say(f"Already up to date in the shared folder: {name}.")
                result["same"].append(name)
                continue
            backup = backup_root / f"{name}-{stamp()}"
            backup.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(dest), str(backup))
            result["backups"].append(str(backup))
            copy_files(src, dest, files)
            say(f"Updated in the shared folder: {name} ({len(files)} files). The old copy is at {backup}.")
            result["updated"].append(name)
        else:
            copy_files(src, dest, files)
            say(f"Added to the shared folder: {name} ({len(files)} files).")
            result["added"].append(name)
    write_manifest(shared)
    if not in_drive(shared):
        say("This folder is not inside Google Drive for desktop, so upload it to Drive by hand when you are done.")
    summary(result)
    return 1 if result["refused"] else 0


def check_md_folder(folder: Path, label: str, problems: list[str], warnings: list[str],
                    only: set[str] | None = None) -> None:
    if not folder.is_dir():
        return
    for path in sorted(folder.iterdir()):
        rel = f"{label}/{path.name}"
        if is_junk(path.name):
            continue
        if path.is_dir():
            problems.append(f"{rel} is a folder; {label} holds plain .md files only")
            continue
        if path.name.lower() in BRAIN_FILES:
            problems.append(f"{rel} is a file from someone's brain folder or own setup, not a setup note")
            continue
        before = len(problems)
        check_file(path, rel, problems, warnings, {".md"})
        if only is not None and len(problems) == before and path.name.lower() not in only:
            problems.append(f"{rel} is not one of the playbook's setup files ({', '.join(sorted(only))}); "
                            f"{label} holds only those, never a note of business knowledge")


def cmd_check(args) -> int:
    shared = need_dir(Path(args.shared), "the shared folder")
    problems: list[str] = []
    warnings: list[str] = []
    for entry in sorted(shared.iterdir()):
        if is_junk(entry.name):
            continue
        if entry.name.lower() == BRAIN:
            problems.append("'brain' is someone's private brain folder and never belongs in the shared folder. Move it out")
        elif entry.name not in ROOT_OK:
            problems.append(f"'{entry.name}' does not belong in the shared folder. Move it out")
    good = []
    skills_dir = shared / SKILLS
    if skills_dir.is_dir():
        for entry in sorted(skills_dir.iterdir()):
            if is_junk(entry.name):
                continue
            if not entry.is_dir():
                problems.append(f"skills/{entry.name} is a loose file; every skill is a folder")
                continue
            p, w, _files, _desc = validate_skill(entry)
            problems += [f"skills/{x}" for x in p]
            warnings += w
            if not p:
                good.append(entry.name)
    else:
        problems.append("there is no skills folder inside it")
    check_md_folder(shared / NOTES, NOTES, problems, warnings)
    check_md_folder(shared / SETUP, SETUP, problems, warnings, SETUP_OK)
    if (shared / START).is_file():
        check_file(shared / START, START, problems, warnings, {".md"})
    for w in warnings:
        say(f"Check: {w}.")
    if problems:
        say(f"The shared folder has {len(problems)} problem(s):")
        for p in problems:
            say(f"  {p[0].upper() + p[1:]}.")
        say("Fix these before anyone installs from it.")
    else:
        say(f"The shared folder is clean: {len(good)} skill(s), install notes and setup files only.")
    summary({"command": "check", "clean": not problems, "skills": good, "problems": problems, "warnings": warnings})
    return 1 if problems else 0


def target_skills_dir(path: Path) -> Path:
    path = path.expanduser()
    if path.name != "skills":
        raise Stop(f"{path} does not end in a folder called skills. Point me at your Claude skills folder, "
                   "which is .claude/skills in your home folder.")
    path.mkdir(parents=True, exist_ok=True)
    return path.resolve()


def plan(shared: Path, target: Path, only: list[str] | None) -> list[dict]:
    rows = []
    skills_dir = shared / SKILLS
    if not skills_dir.is_dir():
        raise Stop(f"{shared} has no skills folder inside it. Check that this is the team skills folder.")
    names = sorted(p.name for p in skills_dir.iterdir() if p.is_dir() and not is_junk(p.name))
    if only:
        missing = [n for n in only if n not in names]
        for n in missing:
            rows.append({"skill": n, "state": "missing", "why": ["not in the shared folder"]})
        names = [n for n in names if n in only]
    for name in names:
        problems, warnings, files, _desc = validate_skill(skills_dir / name)
        if problems:
            rows.append({"skill": name, "state": "blocked", "why": problems, "warnings": warnings})
            continue
        have = installed_files(target / name)
        if not have:
            state = "new"
        elif have == files:
            state = "same"
        else:
            state = "changed"
        rows.append({"skill": name, "state": state, "files": files, "warnings": warnings})
    return rows


def cmd_status(args) -> int:
    shared = need_dir(Path(args.source), "the shared folder")
    target = target_skills_dir(Path(args.to))
    apart(shared, target)
    rows = plan(shared, target, None)
    words = {"new": "new, not installed yet", "changed": "changed since you installed it",
             "same": "up to date", "blocked": "blocked, has a problem", "missing": "missing"}
    for r in rows:
        say(f"  {r['skill']}: {words[r['state']]}")
    shared_names = {r["skill"] for r in rows}
    local_only = sorted(p.name for p in target.iterdir() if p.is_dir() and p.name not in shared_names
                        and not p.name.startswith(".") and p.name != "synced")
    if local_only:
        say("Only on this computer, not in the shared folder (left alone): " + ", ".join(local_only))
    summary({"command": "status", **{s: [r["skill"] for r in rows if r["state"] == s] for s in words},
             "only_here": local_only})
    return 0


def cmd_install(args) -> int:
    shared = need_dir(Path(args.source), "the shared folder")
    target = target_skills_dir(Path(args.to))
    apart(shared, target)
    rows = plan(shared, target, args.only)
    result = {"command": "install", "dry_run": bool(args.dry_run), "installed": [], "updated": [], "same": [],
              "skipped": [], "backups": []}
    backup_root = target.parent / "skills-backup"
    for r in rows:
        name, state = r["skill"], r["state"]
        for w in r.get("warnings", []):
            say(f"Check: {w}.")
        if state in ("blocked", "missing"):
            say(f"Skipped {name}: " + " ".join(p[0].upper() + p[1:] + "." for p in r["why"]))
            result["skipped"].append({"skill": name, "why": r["why"]})
            continue
        if state == "same":
            say(f"Up to date: {name}.")
            result["same"].append(name)
            continue
        if args.dry_run:
            say(f"Would {'install' if state == 'new' else 'update'}: {name} ({len(r['files'])} files).")
            result["installed" if state == "new" else "updated"].append(name)
            continue
        dest = target / name
        if dest.exists():
            backup = backup_root / f"{name}-{stamp()}"
            backup.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(dest), str(backup))
            result["backups"].append(str(backup))
            say(f"Kept your old copy of {name} at {backup}.")
        copy_files(shared / SKILLS / name, dest, r["files"])
        if installed_files(dest) != r["files"]:
            raise Stop(f"{name} did not copy cleanly. Run the same command again; if it fails twice, "
                       "check that Google Drive has finished downloading the folder.")
        say(f"{'Installed' if state == 'new' else 'Updated'}: {name} ({len(r['files'])} files).")
        result["installed" if state == "new" else "updated"].append(name)
    manifest = shared / MANIFEST
    if manifest.is_file():
        try:
            listed = json.loads(manifest.read_text(encoding="utf-8")).get("skills", {})
        except ValueError:
            listed = {}
        for r in rows:
            entry = listed.get(r["skill"])
            if entry and r.get("files") and entry.get("fingerprint") != fingerprint(r["files"]):
                say(f"Note: {r['skill']} was changed in the shared folder after the owner last updated it. "
                    "Tell the owner.")
    if not args.dry_run and (result["installed"] or result["updated"]):
        say("New skills show up right away. If one is missing from the menu, start a new session.")
    summary(result)
    return 1 if result["skipped"] else 0


def cmd_zip(args) -> int:
    shared = need_dir(Path(args.source), "the shared folder")
    out = Path(args.out).expanduser()
    out.mkdir(parents=True, exist_ok=True)
    apart(shared, out)
    made, skipped = [], []
    for name in sorted(p.name for p in (shared / SKILLS).iterdir() if p.is_dir()):
        if args.only and name not in args.only:
            continue
        problems, _w, files, _d = validate_skill(shared / SKILLS / name)
        if problems:
            say(f"Skipped {name}: " + " ".join(p[0].upper() + p[1:] + "." for p in problems))
            skipped.append(name)
            continue
        dest = out / f"{name}.zip"
        with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as zf:
            for rel in sorted(files):
                info = zipfile.ZipInfo(f"{name}/{rel}", date_time=(2026, 1, 1, 0, 0, 0))
                info.compress_type = zipfile.ZIP_DEFLATED
                zf.writestr(info, (shared / SKILLS / name / rel).read_bytes())
        say(f"Made {dest.name}, ready to upload.")
        made.append(str(dest))
    summary({"command": "zip", "made": made, "skipped": skipped})
    return 1 if skipped else 0


def main(argv: list[str]) -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    ap = argparse.ArgumentParser(description="Keep the shared team skills folder clean, and install from it.")
    sub = ap.add_subparsers(dest="cmd")
    p = sub.add_parser("find-drive")
    p.add_argument("--search", action="append", help="look only in this folder (repeatable)")
    p = sub.add_parser("business")
    p.add_argument("--set", default="")
    p = sub.add_parser("init")
    p.add_argument("shared")
    p = sub.add_parser("stage")
    p.add_argument("--from", dest="source", required=True)
    p.add_argument("--to", required=True)
    p.add_argument("--backup")
    p.add_argument("names", nargs="+")
    p = sub.add_parser("check")
    p.add_argument("shared")
    p = sub.add_parser("status")
    p.add_argument("--from", dest="source", required=True)
    p.add_argument("--to", required=True)
    p = sub.add_parser("install")
    p.add_argument("--from", dest="source", required=True)
    p.add_argument("--to", required=True)
    p.add_argument("--only", nargs="+")
    p.add_argument("--dry-run", action="store_true")
    p = sub.add_parser("zip")
    p.add_argument("--from", dest="source", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--only", nargs="+")
    try:
        args = ap.parse_args(argv)
    except SystemExit:
        return 2
    if not args.cmd:
        ap.print_help()
        return 2
    try:
        return {"find-drive": cmd_find_drive, "business": cmd_business, "init": cmd_init, "stage": cmd_stage, "check": cmd_check,
                "status": cmd_status, "install": cmd_install, "zip": cmd_zip}[args.cmd](args)
    except Stop as e:
        say(f"Stopped: {e}")
        summary({"command": args.cmd, "stopped": str(e)})
        return 2
    except PermissionError as e:
        say(f"Stopped: this computer would not let me write to {e.filename}. Close any app using that folder "
            "and try again. If it is in Google Drive, wait until Drive finishes syncing.")
        summary({"command": args.cmd, "stopped": "permission"})
        return 2
    except OSError as e:
        say(f"Stopped: a file could not be read or written ({e.strerror or e}). Check the folder and try again.")
        summary({"command": args.cmd, "stopped": "os error"})
        return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
