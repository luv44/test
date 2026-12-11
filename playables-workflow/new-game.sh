#!/usr/bin/env bash
# Usage: playables-workflow/new-game.sh <game-name>
# Creates games/<game-name> from the pristine Phaser YouTube Playables template + the dual-target overlay,
# so one codebase builds a normal browser version (dist/web) and a YouTube Playables version (dist/youtube).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NAME="${1:?usage: new-game.sh <game-name>}"
[[ "$NAME" =~ ^[a-z0-9][a-z0-9-]*$ ]] || { echo "name must be lowercase letters, digits, dashes"; exit 1; }
DEST="$ROOT/games/$NAME"
[ ! -e "$DEST" ] || { echo "$DEST already exists"; exit 1; }
export DISABLE_TELEMETRY=1 DO_NOT_TRACK=1 npm_config_audit=false npm_config_fund=false npm_config_update_notifier=false

mkdir -p "$DEST"
tar -C "$ROOT/templates/phaser-youtube-playables" --exclude=node_modules --exclude=dist --exclude=UPSTREAM.md --exclude=screenshot.png -cf - . | tar -C "$DEST" -xf -
cp -r "$ROOT/templates/phaser-dual-target-overlay/vite/." "$DEST/vite/"
rm -f "$DEST/vite/config.dev.mjs" "$DEST/vite/config.prod.mjs"
mkdir -p "$DEST/tests" && cp "$ROOT/templates/phaser-dual-target-overlay/tests/smoke.mjs" "$DEST/tests/"
node -e '
const fs=require("fs"),[,dest,name,ov]=process.argv;
const p=JSON.parse(fs.readFileSync(dest+"/package.json"));
p.name=name; p.description="Phaser game: browser + YouTube Playables builds"; delete p.repository; delete p.bugs; delete p.homepage;
p.scripts=JSON.parse(fs.readFileSync(ov));
fs.writeFileSync(dest+"/package.json",JSON.stringify(p,null,4)+"\n");' "$DEST" "$NAME" "$ROOT/templates/phaser-dual-target-overlay/package.scripts.json"
sed -i "s#<title>.*</title>#<title>$NAME</title>#" "$DEST/index.html"
cp "$ROOT/templates/phaser-youtube-playables/package-lock.json" "$DEST/"
(cd "$DEST" && npm install --ignore-scripts)
echo "Created games/$NAME. Next: cd games/$NAME && npm run dev:web | dev:youtube | test"
