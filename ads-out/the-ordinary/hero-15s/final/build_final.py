#!/usr/bin/env python3
"""build_final.py: composite scenes 3 and 4, join the four scenes, add the text, mix the sound, export ad-15s-1080x1920.mp4.
Run from this folder after putting the source files in work/ (see README in ../composite). Needs FFmpeg, Pillow, numpy."""
import json, subprocess, sys, os
sh = lambda *c: subprocess.run(list(map(str, c)), check=True)
C = "../composite/"
# 1. composites: scene 3 = plate 0-4 s, scene 4 = plate 4-8 s (one plate video was supplied, so two sections of it are used)
sh("python3", C + "composite.py", "--plate", "work/plate-scene3-4.mp4", "--ss", 0, "--dur", 4, "--config", "scene3.json", "--out", "work/scene3-final.mp4")
sh("python3", C + "composite.py", "--plate", "work/plate-scene3-4.mp4", "--ss", 4, "--dur", 4, "--config", "scene4.json", "--out", "work/scene4-final.mp4")
# 2. scenes 1 and 2 are the kept Flow clips, retimed; 3 and 4 are the composites. 0.3 s dissolve between scenes 2 and 3
json.dump({"fps": 24, "size": "1080x1920", "clips": [
    {"file": "work/flow-scene1-droplet.mp4", "ss": 0.0, "to": 6.0, "speed": 2.0, "dissolve_out": 0.0},
    {"file": "work/flow-scene2-splash.mp4", "ss": 0.0, "to": 8.0, "speed": 8 / 4.3, "dissolve_out": 0.3},
    {"file": "work/scene3-final.mp4", "ss": 0.0, "to": 4.0, "speed": 1.0, "dissolve_out": 0.0},
    {"file": "work/scene4-final.mp4", "ss": 0.0, "to": 4.0, "speed": 1.0, "dissolve_out": 0.0}]}, open("timeline.json", "w"), indent=1)
sh("python3", C + "assemble.py", "--timeline", "timeline.json", "--out", "work/video-base.mp4")
# 3. typography
sh("python3", "make_text.py")
tt = json.load(open("work/text-timing.json"))
cmd = ["ffmpeg", "-v", "error", "-y", "-i", "work/video-base.mp4"]
parts, last = [], "0:v"
for i, t in enumerate(tt):
    cmd += ["-loop", "1", "-t", "15", "-i", f"work/text-{t['name']}.png"]
    d_in, d_out = 0.30, 0.25
    parts.append(f"[{i+1}:v]format=rgba,fade=t=in:st={t['t0']}:d={d_in}:alpha=1,fade=t=out:st={t['t1']-d_out}:d={d_out}:alpha=1[t{i}]")
    parts.append(f"[{last}][t{i}]overlay=0:0:shortest=0[o{i}]"); last = f"o{i}"
cmd += ["-filter_complex", ";".join(parts), "-map", f"[{last}]", "-t", "15", "-an", "-c:v", "libx264", "-crf", "14", "-pix_fmt", "yuv420p", "work/video-text.mp4"]
sh(*cmd)
# 4. sound, then mux
sh("python3", "make_audio.py")
sh("ffmpeg", "-v", "error", "-y", "-i", "work/video-text.mp4", "-i", "work/audio.wav", "-af", "loudnorm=I=-14:TP=-1.5:LRA=7",
   "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", "15", "-movflags", "+faststart", "ad-15s-1080x1920.mp4")
print("done: ad-15s-1080x1920.mp4")
