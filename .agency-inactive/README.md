# Agency (inactive)

The Agency library (283 specialist agents, MIT licence, source: github.com/msitarzewski/agency-agents) and the `agency`
skill are parked here so Claude Code does not discover them and their descriptions are not loaded into context
(about 19k tokens per session). Nothing was deleted; git history keeps every file.

- `agents/`: the 283 agents (with `LICENSE-agency-agents.txt`, `SOURCE.md.txt`, `README-PERSISTENT.md.txt`)
- `skills/agency/`: the `agency` skill (depends on the agents)
- `agency-config.json`: its limits

Restore (then start a NEW session; agents and skills load at session start):
`node .claude/helpers/agency-toggle.mjs on`   |   park again: `... off`   |   `... status`

The `team` skill and all other skills are independent of these agents and stay active.
