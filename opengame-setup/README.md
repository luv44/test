# OpenGame (nexu-io/opengame) setup

- `setup.sh` – clone pinned commit, `npm install --ignore-scripts`, remove WeChat package (`miniprogram-ci`), build Studio. Idempotent.
- `run.sh` – start Studio with telemetry/auto-update off; data in `~/.opengame/workspace`.
- `mcp.example.json` – stdio MCP config for a local agent (fix absolute node path).
- The `opengame/` checkout is git-ignored. Games you make live in the workspace dir, so they survive re-installs.
- Updating is manual: set `OPENGAME_REF`, rerun `setup.sh`.
- WeChat publishing will report "miniprogram-ci missing" by design.
