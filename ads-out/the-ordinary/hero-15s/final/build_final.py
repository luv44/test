#!/usr/bin/env python3
"""build_final.py: picture (render_ad.py) + soundtrack (make_audio.py) -> ad-15s-1080x1920.mp4 (H.264 + AAC, 24 fps, 15.000 s).
Source files go in work/: flow-scene1-droplet.mp4, flow-scene2-splash.mp4, voiceover.wav, bottle-front-final.png
(bottle-front-final.png = composite/cutout.py output of reference/ref-front.png, outer clipped pixel rows trimmed)."""
import subprocess
sh = lambda *c: subprocess.run(list(map(str, c)), check=True)
sh("python3", "render_ad.py", "--out", "work/video-silent.mp4")
sh("python3", "make_audio.py")
sh("ffmpeg", "-v", "error", "-y", "-i", "work/video-silent.mp4", "-i", "work/audio.wav", "-af", "loudnorm=I=-14:TP=-1.5:LRA=7,apad",
   "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-maxrate", "14M", "-bufsize", "28M", "-pix_fmt", "yuv420p", "-r", "24", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", "15", "-movflags", "+faststart", "ad-15s-1080x1920-v3-direct-response.mp4")
print("done: ad-15s-1080x1920-v3-direct-response.mp4")
