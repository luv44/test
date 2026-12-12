#!/usr/bin/env bash
# Stage 3 runner: Manim Cairo render at 1080p30
cd "$(dirname "$0")/.." && .venv/bin/manim render -r 1920,1080 --fps 30 --disable_caching --media_dir build/manim pipeline/scenes.py Article14 2>&1 | grep -v -i "SyntaxWarning\|re.match\|elif re" | tail -15
