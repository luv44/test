#!/usr/bin/env bash
# Usage: new-project.sh <name> [--starter] [--physics] [--nav] [--demo]
# Scaffolds games/<name> with browser + YouTube Playables builds, desktop+touch controls and procedural-graphics helpers.
#   --starter  replace the basketball sample with the original "Orb Dodge" starter (small, procedural, no image assets)
#   --physics  add Jolt Physics (only for real 3D rigid-body needs)
#   --nav      add Recast Navigation (only for 3D/navmesh agents)
#   --demo     with --physics --nav: add the physics+navmesh demo page
set -euo pipefail
SKILL="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ROOT="$(cd "$SKILL/../../.." && pwd)"
NAME="${1:?usage: new-project.sh <name> [--starter] [--physics] [--nav] [--demo]}"; shift
STARTER=0; PHYS=0; NAV=0; DEMO=0
for a in "$@"; do case "$a" in --starter) STARTER=1;; --physics) PHYS=1;; --nav) NAV=1;; --demo) DEMO=1;; *) echo "unknown option $a"; exit 1;; esac; done

"$ROOT/playables-workflow/new-game.sh" "$NAME"
G="$ROOT/games/$NAME"
mkdir -p "$G/src/game-studio"
cp "$SKILL/assets/game-studio/"*.js "$G/src/game-studio/"
if [ "$STARTER" = 1 ]; then
  cp "$SKILL/assets/starter/StarterScene.js" "$G/src/game-studio/"
  cp "$SKILL/assets/starter/main.js" "$G/src/main.js"
  rm -rf "$G/src/scenes" "$G/src/gameobjects" "$G/src/GridSnap.js" "$G/public/assets" "$G/screenshot.png"
fi
if [ "$PHYS" = 1 ] && [ "$NAV" = 1 ]; then LIBS=all; elif [ "$PHYS" = 1 ]; then LIBS=physics; elif [ "$NAV" = 1 ]; then LIBS=nav; else LIBS=""; fi
if [ -n "$LIBS" ]; then
  if [ "$DEMO" = 1 ] && [ "$LIBS" = all ]; then "$ROOT/playables-workflow/add-lib.sh" "$NAME" all --demo; else "$ROOT/playables-workflow/add-lib.sh" "$NAME" "$LIBS"; fi
fi
echo "Project ready: games/$NAME  (next: cd games/$NAME && npm test)"
