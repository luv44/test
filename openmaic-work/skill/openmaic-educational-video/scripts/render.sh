#!/usr/bin/env bash
# usage: render.sh [name]   -> out/<name>-landscape.mp4, out/<name>-vertical.mp4 (1920x1080 / 1080x1920, 30 fps, no audio)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; NAME="${1:-calculus}"; HF="$ROOT/.tools/node_modules/.bin/hyperframes"
[ -x "$HF" ] || HF="$(command -v hyperframes)"
mkdir -p "$ROOT/out"
for L in landscape vertical; do (cd "$ROOT/engine/dist/video-$L" && "$HF" render -o "$ROOT/out/$NAME-$L.mp4" -f 30 -q standard); done
bash "$ROOT/scripts/probe.sh" "$ROOT/out/$NAME-landscape.mp4" "$ROOT/out/$NAME-vertical.mp4"
