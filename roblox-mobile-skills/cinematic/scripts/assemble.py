"""FFmpeg final assembly: PNG frames -> graded 1080x1920 30 fps H.264 MP4 with synthesized rain ambience + soft pad (no external audio assets).
usage: python assemble.py FRAMES_DIR OUT.mp4 [--w 1080 --h 1920 --fps 30 --frames 600]"""
import argparse
import subprocess
import sys

ap = argparse.ArgumentParser()
ap.add_argument("frames")
ap.add_argument("out")
ap.add_argument("--w", type=int, default=1080)
ap.add_argument("--h", type=int, default=1920)
ap.add_argument("--fps", type=int, default=30)
ap.add_argument("--frames-count", type=int, default=600)
ap.add_argument("--ffmpeg", default="ffmpeg")
a = ap.parse_args()
dur = a.frames_count / a.fps
fade_out = 1.0
vf = (f"scale={a.w}:{a.h}:flags=lanczos,"
      "eq=contrast=1.06:saturation=1.08:gamma=0.98,"
      "colorbalance=rs=-0.03:bs=0.05:rh=0.05:bh=-0.04,"        # cool shadows / warm highlights
      "unsharp=5:5:0.45:3:3:0.0,"
      "vignette=PI/5.2,"
      "noise=alls=5:allf=t,"                                   # subtle film grain
      f"fade=t=in:st=0:d=0.5,fade=t=out:st={dur - fade_out:.2f}:d={fade_out:.2f},format=yuv420p")
# audio: pink-ish rain bed (filtered noise with slow swells) + a soft minor pad that opens up when the puppy is held
af = (f"anoisesrc=d={dur}:c=pink:r=44100:a=0.5,highpass=f=500,lowpass=f=9000,volume=0.22[rain];"
      f"sine=f=110:d={dur},volume=0.05[p1];sine=f=164.8:d={dur},volume=0.035[p2];sine=f=207.7:d={dur},volume=0.03,"
      f"tremolo=f=0.15:d=0.4[p3];[p1][p2][p3]amix=inputs=3:normalize=0,lowpass=f=900,"
      f"volume='if(lt(t,14),0.5,0.5+0.9*min(1,(t-14)/4))':eval=frame[pad];"
      f"[rain][pad]amix=inputs=2:normalize=0,afade=t=in:st=0:d=0.8,afade=t=out:st={dur - 1.5:.2f}:d=1.5,aformat=sample_fmts=fltp:channel_layouts=stereo[aout]")
cmd = [a.ffmpeg, "-y", "-framerate", str(a.fps), "-start_number", "0", "-i", f"{a.frames}/f_%04d.png",
       "-filter_complex", f"[0:v]{vf}[v];{af}", "-map", "[v]", "-map", "[aout]",
       "-frames:v", str(a.frames_count), "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-pix_fmt", "yuv420p",
       "-profile:v", "high", "-movflags", "+faststart", "-c:a", "aac", "-b:a", "160k", "-shortest", a.out]
print(" ".join(cmd))
sys.exit(subprocess.call(cmd))
