#!/usr/bin/env bash
# Idempotent: installs a skill ONLY if missing; always verifies. Pins are read from skills.lock (full commit SHAs).
# Usage: bash hcs/tools/ensure_skills.sh [--check]   (--check = verify only, install nothing)
# Note: the cram-coach is installed from its PINNED commit (same files `npx skills add` would copy), not via the
# unpinned npm package, to keep the supply chain pinned.
set -uo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); LOCK=$HERE/skills.lock
S=$HOME/.claude/skills; V=$HOME/.local/share/exam-intelligence-venv; CHECK=${1:-}; rc=0
W=$(mktemp -d "${TMPDIR:-/tmp}/gojo-skills.XXXXXX") || exit 1; trap 'rm -rf "$W"' EXIT
pin() { awk -F'|' -v n="$1" '$1==n{print $2" "$3}' "$LOCK"; }
fetch() { # name -> clones pinned commit to $W/name, verifies HEAD == pin
  read -r repo sha < <(pin "$1"); [ -n "${sha:-}" ] || { echo "NO PIN for $1"; return 1; }
  GIT_LFS_SKIP_SMUDGE=1 git clone -q "$repo" "$W/$1" && git -C "$W/$1" checkout -q "$sha" && [ "$(git -C "$W/$1" rev-parse HEAD)" = "$sha" ] || { echo "FAIL fetch $1@$sha"; return 1; }; }
have() { [ -f "$1" ]; }
mkdir -p "$S"
if ! have "$S/exam-paper-predictor/SKILL.md" && [ "$CHECK" != --check ]; then fetch exam-paper-predictor && rm -rf "${S:?}/exam-paper-predictor" && cp -r "$W/exam-paper-predictor" "$S/exam-paper-predictor" && rm -rf "$S/exam-paper-predictor/.git"; fi
if ! have "$S/universal-exam-cram-coach/SKILL.md" && [ "$CHECK" != --check ]; then fetch universal-exam-cram-coach && rm -rf "${S:?}/universal-exam-cram-coach" && cp -r "$W/universal-exam-cram-coach/skills/universal-exam-cram-coach" "$S/"; fi
if { ! have "$S/exam-intelligence/SKILL.md" || [ ! -x "$V/bin/exam-intelligence" ]; } && [ "$CHECK" != --check ]; then
  fetch exam-intelligence && mkdir -p "$S/exam-intelligence" && cp "$W/exam-intelligence/SKILL.md" "$S/exam-intelligence/" && cp -r "$W/exam-intelligence/references" "$S/exam-intelligence/" &&
  { [ -x "$V/bin/python" ] || python3 -m venv "$V"; } && "$V/bin/pip" install -q "$W/exam-intelligence" || echo "pip install failed"; fi
for k in exam-paper-predictor universal-exam-cram-coach exam-intelligence; do have "$S/$k/SKILL.md" && echo "OK      $k" || { echo "MISSING $k"; rc=1; }; done
"$V/bin/exam-intelligence" --help >/dev/null 2>&1 && echo "OK      exam-intelligence CLI" || { echo "MISSING exam-intelligence CLI"; rc=1; }
[ $rc = 0 ] && echo "ALL SKILLS PRESENT" || echo "SOME SKILLS MISSING (re-run without --check)"; exit $rc
