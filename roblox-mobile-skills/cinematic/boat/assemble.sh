#!/bin/sh
# usage: assemble.sh <frames_dir (f_%04d.png, 720x1280)> <caps_dir (c_%04d.png, 1080x1920 alpha)> <audio.wav> <out.mp4>
ffmpeg -y -loglevel error -framerate 30 -i "$1/f_%04d.png" -framerate 30 -i "$2/c_%04d.png" -i "$3" \
  -filter_complex "[0:v]scale=1080:1920:flags=lanczos,unsharp=5:5:0.6:5:5:0.0,eq=contrast=1.04:saturation=1.06[v];[v][1:v]overlay=0:0:format=auto,format=yuv420p[o]" \
  -map "[o]" -map 2:a -c:v libx264 -crf 18 -preset medium -c:a aac -b:a 192k -shortest -movflags +faststart "$4"
