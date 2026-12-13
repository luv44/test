#!/usr/bin/env bash
for f in "$@"; do echo "== $f"; ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames:format=duration,size -of default=nw=1 "$f"; done
