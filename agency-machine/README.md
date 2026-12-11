# Agency Machine

A free, local, approval-gated AI marketing agency for Claude Code: 15 specialist subagents, a persistent Super Brain, a master skill and a client-finder skill.

## Use
```bash
cd agency-machine && claude          # run from this folder so CLAUDE.md, agents and skills load
/agency-machine landing page + 10s video ad for <client, city>
/client-finder Lisbon PT pizza
```
Custom `am-*` subagent types register at session start. In a session that was already open when they were
added, dispatch `general-purpose` agents told to read `.claude/agents/am-<role>.md` (this is how the tests ran).

## Setup (once)
```bash
uv venv .venv && . .venv/bin/activate && uv pip install "scrapling[fetchers]" beautifulsoup4 pytest
cd tools-node && npm install            # hyperframes + playwright
```
Playwright note: if `chromium.launch()` complains about a missing build, pass
`executablePath` of an installed Chromium (here `/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`).
HyperFrames: set `HYPERFRAMES_SKIP_SKILLS=1 HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1`, vendor gsap locally (no CDN), and delete any CLAUDE.md/AGENTS.md its `init` scaffolds.

## Layout
`CLAUDE.md` routing and guardrails · `.claude/agents/` 15 agents · `.claude/skills/` agency-machine, client-finder ·
`brain/` Super Brain · `tools/` research.py, clientfinder.py, build_agents.py · `vendor/` licensed upstream material ·
`docs/TOOLS.md` verified tool registry · `projects/` client work (test clients are fictional) · `tests/`.

## Guardrails
No paid APIs; nothing is sent, posted, published, deployed or paid for without per-item human approval; robots.txt
and platform terms respected; no invented facts. Third-party licences: see `vendor/**/LICENSE`.
