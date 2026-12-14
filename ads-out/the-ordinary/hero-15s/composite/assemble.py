#!/usr/bin/env python3
"""assemble.py: join the four scene clips into the 15 s ad with FFmpeg. Video only: add voice-over, text and sound in your editor.

    python3 assemble.py --timeline timeline.json --out ad-15s.mp4

timeline.json: {"fps": 24, "size": "1080x1920", "clips": [
   {"file": "scene1.mp4", "ss": 0.0, "to": 6.0, "speed": 2.0, "dissolve_out": 0.0},
   {"file": "scene2.mp4", "ss": 0.0, "to": 8.0, "speed": 2.0, "dissolve_out": 0.3}, ...]}
ss/to pick the part of the source, speed retimes it (2.0 = twice as fast), dissolve_out is a cross-dissolve into the next clip
in seconds (0 = hard cut). The output length is printed. Plays no tricks with the picture: no scaling beyond fitting 9:16.
"""
import argparse, json, subprocess, sys


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--timeline", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    tl = json.load(open(a.timeline))
    fps, size = tl.get("fps", 24), tl.get("size", "1080x1920")
    w, h = size.split("x")
    clips = tl["clips"]
    cmd, parts, lens = ["ffmpeg", "-v", "error", "-y"], [], []
    for i, c in enumerate(clips):
        cmd += ["-i", c["file"]]
        sp = c.get("speed", 1.0)
        length = (c["to"] - c["ss"]) / sp
        lens.append(length)
        parts.append(f"[{i}:v]trim=start={c['ss']}:end={c['to']},setpts=(PTS-STARTPTS)/{sp},fps={fps},"
                     f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p,settb=1/{fps}[v{i}]")
    cur, cur_len = "v0", lens[0]
    for i in range(1, len(clips)):
        d = clips[i - 1].get("dissolve_out", 0.0)
        if d > 0:
            parts.append(f"[{cur}][v{i}]xfade=transition=fade:duration={d}:offset={cur_len - d:.3f}[x{i}]")
            cur_len = cur_len + lens[i] - d
        else:
            parts.append(f"[{cur}][v{i}]concat=n=2:v=1:a=0,fps={fps},settb=1/{fps}[x{i}]")
            cur_len += lens[i]
        cur = f"x{i}"
    cmd += ["-filter_complex", ";".join(parts), "-map", f"[{cur}]", "-an", "-c:v", "libx264", "-crf", "14", "-pix_fmt", "yuv420p", "-movflags", "+faststart", a.out]
    r = subprocess.run(cmd)
    if r.returncode:
        sys.exit("ffmpeg failed")
    print(f"Wrote {a.out}: about {cur_len:.2f} s. Target is 15.0 s: change ss/to/speed until it matches.")


if __name__ == "__main__":
    main()
