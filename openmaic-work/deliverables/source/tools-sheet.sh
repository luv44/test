#!/bin/bash
# usage: tools-sheet.sh <layout> <out.png> t1 t2 t3 t4   -> 2x2 contact sheet from dev screenshots
layout=$1; out=$2; shift 2
SH=/tmp/claude-0/s/382548157788/scratchpad/shots
node tools-shot.mjs $layout "$(IFS=,; echo "$*")" $SH | grep -v "errors: \[\]"
args=(); for t in "$@"; do args+=(-i $SH/$layout-$t.png); done
if [ "$layout" = landscape ]; then
 ffmpeg -loglevel error -y "${args[@]}" -filter_complex "[0]scale=960:540[a];[1]scale=960:540[b];[2]scale=960:540[c];[3]scale=960:540[d];[a][b]hstack[r1];[c][d]hstack[r2];[r1][r2]vstack" $out
else
 ffmpeg -loglevel error -y "${args[@]}" -filter_complex "[0]scale=540:960[a];[1]scale=540:960[b];[2]scale=540:960[c];[3]scale=540:960[d];[a][b][c][d]hstack=4" $out
fi
