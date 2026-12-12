#!/usr/bin/env bash
# Rebuild the working environment in a fresh Claude session. Idempotent. Run from the repo root (Visual-IAS-Academy/).
set -e
cd "$(dirname "$0")"
sudo -n true 2>/dev/null && SUDO=sudo || SUDO=
$SUDO apt-get update -qq && $SUDO apt-get install -y --no-install-recommends ffmpeg libcairo2-dev libpango1.0-dev pkg-config python3-dev build-essential fonts-noto-core espeak-ng poppler-utils >/dev/null
[ -d .venv ] || uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r requirements.txt
# make `import video_utils` work from anywhere inside the venv (project root on sys.path)
SP=$(.venv/bin/python -c "import site;print(site.getsitepackages()[0])")
echo "$PWD" > "$SP/visual_ias.pth"
# Chromium for Papermorph's browser tools
export CHROME=${CHROME:-$(ls /opt/pw-browsers/chromium-*/chrome-linux64/chrome 2>/dev/null | head -1)}
echo "CHROME=$CHROME"
.venv/bin/python scripts/verify_env.py
