---
name: ruflo-delegate
description: Default for delegated development work (subagents, parallel or multi-part coding tasks). Ruflo scores each task, picks direct/haiku/sonnet/opus, batches related tasks into few agents, reuses agents, escalates on failure and learns from outcomes. Runs on the user's Claude Code subscription; no API keys.
---
# Ruflo-routed delegation (v3, minimum-usage)
Ruflo decides and learns; Claude Code executes. Helper: `node .claude/helpers/ruflo-delegate.mjs` (needs `npx` + npm registry; pinned `ruflo@3.88.0`). Never choose a model yourself; never use Opus unless Ruflo says so. Ruflo MCP is NOT needed and stays off.

1. **Skip Ruflo for one trivial task** (one-line edit, a single read): just do it.
2. **Plan (one call for all tasks).** Prefer batching related tasks into one agent over spawning more agents (each agent re-reads about 68k tokens of fixed context). Write `[{"id","task","type"?,"claudeType"?}]` to a temp file; run `plan --tasks FILE`. Output `batches[{tier, claudeType, reuseClaudeAgent, tasks[]}]`. Plans are cached 24h (repeat = zero Ruflo calls).
3. **Execute**
   - `tier: direct` (score < 0.20): do it yourself in this session. No subagent.
   - `haiku` (<0.25), `sonnet` (0.25 to <0.60), `opus` (>=0.60, learning may shift a tier): ONE agent per batch, Agent tool with `model: <tier>`, `effort: <batch.effort>` (low/medium/high from the policy, adaptive thinking effort), `subagent_type: <claudeType>` (general-purpose if it edits files; native types only). If `reuseClaudeAgent` is set and still alive, SendMessage it instead of spawning. Prompt = paths + the batch's tasks + "reply max N lines". Never paste files or history.
   - Do not run edit agents in parallel on the same files; run them one after another.
4. **Verify** yourself (run tests / read the result). Then record all batches in ONE call: `end --file results.json` with `[{"tier","outcome":"success|insufficient|failure","task":"<summary>","claudeAgent":"<id>","claudeType":"<type>"}]` (or single `end --tier ... --outcome ...`). `direct` items are recorded as no-ops.
   - `insufficient` (wrong/shallow answer) returns `next`: re-run once at that tier, then `end` again. Opus has no next.
   - `failure` (tool/environment problem): fix and retry at the same tier; no escalation.
5. **Memory (sparingly)**: `recall --query Q` before re-researching; `remember --key K --value V` only for durable findings, never secrets. Successful runs are not written to memory.
6. **Learning**: stored locally in `.swarm/` (gitignored). At the end of a work session run `export-learning`; it rewrites `.claude-flow/router/learning-seed.json` (numbers only) so learning follows the repo to other sessions. Tell the user it changed. Never commit or push without the user's approval.

Policy: `.claude-flow/router/delegate-policy.json`. Executed model can be checked in `~/.claude/projects/*/<session>/subagents/*.jsonl` (`message.model`).

## Optional: lean Ruflo MCP (off by default)
Full Ruflo MCP = 400 tools, about 79k tokens of schema. Only if asked, add the lean 6-tool profile (about 2k tokens) for the current session/user, not committed:
`claude mcp add ruflo-lean -- npx -y ruflo@3.88.0 mcp start --tools hooks_model-route,hooks_model-outcome,memory_store,memory_search,memory_retrieve`
Remove with `claude mcp remove ruflo-lean`. Never run `ruflo init`: it edits global `~/.claude/CLAUDE.md` and adds permissive permissions.

## Agency agents (parked, inactive)
The 283 Agency agents and the `agency` skill are parked in `.agency-inactive/` so they are not loaded into context (about 19k tokens per session). Nothing was deleted. Restore with `node .claude/helpers/agency-toggle.mjs on` and start a new session; park again with `off`; `status` shows the state. Use only native subagent types (`general-purpose`, `Explore`, `Plan`) for Ruflo routing.

## Opus Advisor: not used
The official Advisor is session-wide and not controllable per task, so Ruflo has no Advisor logic. Opus is reached only through score >= 0.60 routing or escalation, as one Opus agent. Do not enable `/advisor` for delegated work.
