#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT/engine"
node tests/test-layout.mjs landscape 1
node tests/test-layout.mjs vertical 1
node tests/test-lesson-html.mjs
[ -f tests/verify-math.mjs ] && node tests/verify-math.mjs
echo "QA complete"
