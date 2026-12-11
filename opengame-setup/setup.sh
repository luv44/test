#!/usr/bin/env bash
# Reusable OpenGame installer: pinned checkout, no install scripts, no telemetry,
# no auto-update, and without the WeChat publishing package (miniprogram-ci).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIR="${OPENGAME_DIR:-$ROOT/opengame}"
REF="${OPENGAME_REF:-f71d0c900b74e1f6ee090cf2ed6f47743e8f6579}"   # pinned commit; set OPENGAME_REF=main to float
export DISABLE_TELEMETRY=1 DO_NOT_TRACK=1 OPENMOTION_AUTO_UPDATE=0
export npm_config_update_notifier=false npm_config_fund=false npm_config_audit=false

node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a==22&&b>=18)?0:1)' \
  || { echo "Node.js 22.18+ required (found $(node -v))"; exit 1; }
command -v git >/dev/null && command -v npm >/dev/null || { echo "git and npm required"; exit 1; }

if [ ! -d "$DIR/.git" ]; then
  git -c filter.lfs.process= -c filter.lfs.smudge= -c filter.lfs.required=false \
    clone --single-branch --branch main https://github.com/nexu-io/opengame.git "$DIR"
fi
cd "$DIR"
git -c filter.lfs.process= -c filter.lfs.smudge= -c filter.lfs.required=false checkout -q "$REF" 2>/dev/null || true
command -v git-lfs >/dev/null && git lfs install --local --skip-smudge >/dev/null

# Drop the WeChat publishing package from the manifest before resolving.
sed -i '/"miniprogram-ci":/d' package.json
npm install --ignore-scripts --include=optional
npm run build:studio
echo "OpenGame ready in $DIR. Start it with: opengame-setup/run.sh"
