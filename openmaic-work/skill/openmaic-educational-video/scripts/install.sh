#!/usr/bin/env bash
# Installs / checks everything the skill needs. Run from anywhere.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
need() { command -v "$1" >/dev/null 2>&1 || { echo "MISSING: $1 -> $2"; MISSING=1; }; }
MISSING=0
need node "install Node.js >= 22 (https://nodejs.org)"; need ffmpeg "apt-get install ffmpeg  |  brew install ffmpeg"; need ffprobe "(comes with ffmpeg)"
node -e 'process.exit(+process.versions.node.split(".")[0] >= 22 ? 0 : 1)' || { echo "Node >= 22 required"; MISSING=1; }
[ "$MISSING" = 1 ] && exit 1
mkdir -p "$ROOT/.tools" && cd "$ROOT/.tools"
[ -f package.json ] || echo '{"name":"tools","private":true}' > package.json
# hyperframes: the exact version OpenMAIC pins (renders HTML compositions with headless Chromium + FFmpeg)
npm ls hyperframes >/dev/null 2>&1 || npm install --no-audit --no-fund hyperframes@0.7.107
# playwright for tests/screenshots (reuse a global one if present)
if ! node -e 'require("playwright")' 2>/dev/null; then npm install --no-audit --no-fund playwright; npx playwright install chromium; fi
ln -sfn "$(node -e 'console.log(require.resolve("playwright/package.json").replace(/package.json$/,""))' 2>/dev/null || echo "$ROOT/.tools/node_modules/playwright")" "$ROOT/engine/node_modules_playwright" 2>/dev/null || true
mkdir -p "$ROOT/engine/node_modules"; [ -e "$ROOT/engine/node_modules/playwright" ] || ln -s "$ROOT/.tools/node_modules/playwright" "$ROOT/engine/node_modules/playwright" 2>/dev/null || true
"$ROOT/.tools/node_modules/.bin/hyperframes" doctor || true
echo "install OK"
