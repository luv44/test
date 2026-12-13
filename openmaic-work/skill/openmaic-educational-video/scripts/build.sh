#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT/engine"
node build.mjs
[ -n "${OPENMAIC_DSL:-}" ] && node tools-dsl.mjs || echo "(set OPENMAIC_DSL=/path/to/@openmaic/dsl/dist/index.js to also export+validate the OpenMAIC DSL)"
