#!/usr/bin/env bash
# Usage: playables-workflow/add-lib.sh <game-name> <physics|nav|all> [--demo]
# Opt a game in to the optional 3D libraries. Simple 2D games never get them.
#   physics -> Jolt Physics (jolt-physics, wasm-compat build)     src/optional/physics3d.js
#   nav     -> Recast Navigation (@recast-navigation/*)            src/optional/navmesh.js
# Both are loaded with dynamic import(): they become separate chunks fetched only when you call createPhysics()/createNavigation().
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
GAME="$ROOT/games/${1:?usage: add-lib.sh <game> <physics|nav|all> [--demo]}"; WHAT="${2:?physics|nav|all}"; DEMO="${3:-}"
SRC="$ROOT/templates/phaser-optional-libs"
[ -d "$GAME" ] || { echo "no such game: $GAME"; exit 1; }
export DISABLE_TELEMETRY=1 DO_NOT_TRACK=1 npm_config_audit=false npm_config_fund=false npm_config_update_notifier=false
ver() { node -e "console.log(require('$SRC/package.json').dependencies['$1'])"; }
mkdir -p "$GAME/src/optional"; deps=()
case "$WHAT" in physics|all) cp "$SRC/src/optional/physics3d.js" "$GAME/src/optional/"; deps+=("jolt-physics@$(ver jolt-physics)");; esac
case "$WHAT" in nav|all) cp "$SRC/src/optional/navmesh.js" "$GAME/src/optional/"; deps+=("@recast-navigation/core@$(ver @recast-navigation/core)" "@recast-navigation/generators@$(ver @recast-navigation/generators)");; esac
[ ${#deps[@]} -gt 0 ] || { echo "unknown lib: $WHAT"; exit 1; }
if [ "$DEMO" = "--demo" ]; then
  [ "$WHAT" = all ] || { echo "--demo needs 'all'"; exit 1; }
  mkdir -p "$GAME/src/demos"; cp "$SRC/src/demos/"*.js "$GAME/src/demos/"; cp "$SRC/demo-physics-nav.html" "$GAME/"
fi
(cd "$GAME" && npm install --ignore-scripts --save-exact "${deps[@]}")
echo "Added $WHAT to $(basename "$GAME")."
