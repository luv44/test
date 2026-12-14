## Mobile edition rules (these override anything in the original instructions)

**Where things are.** `SK` = the folder this SKILL.md was loaded from (normally `/mnt/skills/user/{name}`; if unsure run
`find / -type d -name {name} -path '*skills*' 2>/dev/null | head -1`). `OUT` = `/mnt/user-data/outputs/roblox` (create it; if it
is not writable use `~/roblox-out`). Put every project, report and deliverable under `OUT`; never write into `SK`. The original
instructions mention `LOCAL.md`, `~/.claude/skills`, `C:\...`, `%LOCALAPPDATA%`, Documents folders and a Studio install: ignore
those, there is no `LOCAL.md` here. Sibling skills live next to `SK` (`/mnt/skills/user/<other-skill>`). Run
`python3 $SK/scripts/mobile_env_check.py` first if you are unsure what the container has.

**What this container is.** A Linux code-execution sandbox with Python. It is **not** Roblox Studio, Blender, Rojo, Lune,
Selene or StyLua. Never say or imply that anything was run, previewed, imported or "verified" in Studio or Blender. A Luau file
that passed `mobile_luau_check.py` is only "no syntax problem found", not "works in Studio". Everything that must run in Studio is
handed to the user as a file or a paste-ready script, with the manual steps, and is labelled **untested in Studio**.

**Disabled on purpose (do not look for a workaround).** No uploading of any asset (images, meshes, audio, animations, models), no
publishing, no Studio MCP or any automatic control of Studio, no Roblox Open Cloud or `apis.roblox.com` calls, no logging in to
anything, no scraping with a session. Never ask the user for an API key, token, password or `.ROBLOSECURITY` cookie, and never
write one into a file. Kaggle is not used. Scripts that did those things were replaced by stubs that exit with code 3 and print
why; if you meet one, tell the user it is disabled and give the manual alternative. Where the original says "upload, then put the
id in", write the placeholder `rbxassetid://0 -- TODO(user): upload this by hand, paste the id` and never invent an id.

**Numbers and sources.** Never invent player counts, visit numbers, quotes or benchmark results. Use only what the user pasted, what
your own web search returned (cite it with the date) or what a script computed from those inputs; otherwise say it is unknown.

**Honesty table.** Use the "What works" table above. If a step needs something marked unsupported, say so up front and offer the
closest working alternative (a spec, a plan, a file the user can open on a computer later).
