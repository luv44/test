# The Agency: What It Is And How It Installs

Checked against the library's own pages and Claude Code's documentation on 2026-12-07. Counts change as the library grows; `install` prints today's numbers, so quote those, not these.

## The Library

- Where it lives: https://github.com/msitarzewski/agency-agents , a public GitHub project. Free to use under the MIT licence; the `LICENSE` file in the download says so, and `install` prints its first line.
- What it holds on 2026-12-07: 283 agents in 18 divisions, among them marketing, paid media, sales, finance, support, design, product, project management, testing and a specialized division. Its own front page says 230 and more.
- Who saved it: 173,417 people had starred it on GitHub and 28,369 had made their own copy (a fork) on 2026-12-07, from https://api.github.com/repos/msitarzewski/agency-agents . A star is a bookmark, not a review and not a count of users.
- Each agent is one markdown file: a short header with its name and description, then its role, its process and the work it hands back.
- Agents a business owner will meet first, by their names in the library: Ad Creative Strategist, PPC Campaign Strategist, Paid Social Strategist, SEO Specialist, Content Creator, Social Media Strategist, Email Marketing Strategist, Offer & Lead Gen Strategist, Outbound Strategist, Deal Strategist, Pricing Analyst, Bookkeeper & Controller, Support Responder, Brand Guardian, Project Shepherd, Reality Checker and the Agents Orchestrator.
- The Agents Orchestrator runs a job in phases, hands each specialist the context it needs, and holds each step until it passes a check. Its file is written for software builds; this skill uses the same method for a business job, with Claude in the chat as the coordinator so every part comes back where the owner can see it.

Sources: https://github.com/msitarzewski/agency-agents , its README and `divisions.json`, and https://api.github.com/repos/msitarzewski/agency-agents .

## How It Installs Into Claude Code

The library's own way, from inside a copy of it:

```
./scripts/install.sh --tool claude-code
```

That needs bash. It reads the division folders named in `divisions.json`, plus `strategy`, takes every `.md` file whose first line is `---` (subfolders too), and copies each one under its own file name into `~/.claude/agents/`, or into the `agents` folder inside `$CLAUDE_CONFIG_DIR` when that is set.

`agency.py install` does exactly that in Python, so it also works on Windows without Git Bash and on a Mac. On 2026-12-07 both put the same 283 files, byte for byte, into the agents folder (measured on a Windows computer; the library's script took several minutes there under Git Bash, the Python one about a second). It also keeps a list of what it installed, so `remove` takes out only those files, and it copies aside any agent file of the person's own that has the same name before replacing it.

Sources: https://raw.githubusercontent.com/msitarzewski/agency-agents/main/scripts/install.sh , `scripts/lib.sh` beside it, and https://raw.githubusercontent.com/msitarzewski/agency-agents/main/integrations/claude-code/README.md .

## What Claude Code Does With Them

- Agents in `~/.claude/agents/` work in every project on that computer. Claude Code notices new or changed files within a few seconds, with no restart.
- An agent's identity is the `name` in its header. Claude Code skips a file whose name is missing, starts with `-` or holds a colon, or that has no description; `install` lists any such file. On 2026-12-07 every agent in the library loaded.
- Type `@` in the chat box to pick an agent by name, or ask Claude to use one. Claude starts each one with its Agent tool.
- By default at least 20 agents can run at once in one session.
- When all agent descriptions together pass 15,000 tokens, Claude Code shows a one line note at startup. The whole library came to about 15,900 on 2026-12-07, so a full install shows that note. It is a note, not an error. Installing only the business divisions keeps well under it.
- Every agent's work uses the person's Claude plan.

Source: https://code.claude.com/docs/en/sub-agents .

## Claude Code On Windows

Git for Windows is optional for Claude Code. Without it, Claude Code runs commands through PowerShell and there is no bash, which is why this skill installs with Python. With it, Claude Code uses Git Bash for its Bash tool.

Source: https://code.claude.com/docs/en/setup .

## The Desktop App

The library's author also makes a free desktop app, Agency Agents, for macOS, Windows and Linux, MIT licensed. It browses the whole team, installs agents into Claude Code and other tools with clicks, and updates itself. Download: https://github.com/msitarzewski/agency-agents-app/releases/latest , or on a Mac `brew install --cask msitarzewski/agency-agents/agency-agents`. It is optional: this skill does not need it.

Source: https://agencyagents.app .

## Claude Plans

Pro is $20 a month, or $17 a month billed yearly. Max is $100 a month, with five times the use of Pro every five hours and every week. Read https://claude.com/pricing again before quoting a price.
