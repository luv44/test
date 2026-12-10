#!/usr/bin/env bash
# Run the skill's own tests. Add --e2e for the slow full-pipeline test (scaffold, build, smoke, verify, responsive, zip).
set -euo pipefail
SKILL="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
[ "${1:-}" = "--e2e" ] && export GAME_STUDIO_E2E=1
export NODE_PATH="${NODE_PATH:-/usr/local/lib/node_modules_global}"
node --test "$SKILL"/tests/*.test.mjs
