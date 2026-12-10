#!/usr/bin/env bash
# Start OpenGame Studio. Workspace data lives outside the checkout and the repo.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export DISABLE_TELEMETRY=1 DO_NOT_TRACK=1 OPENMOTION_AUTO_UPDATE=0
export MOTION_DATA_DIR="${MOTION_DATA_DIR:-$HOME/.opengame/workspace}"
mkdir -p "$MOTION_DATA_DIR"
cd "${OPENGAME_DIR:-$ROOT/opengame}"
npm run prepare:account
exec npm start   # open the printed previewUrl + /game
