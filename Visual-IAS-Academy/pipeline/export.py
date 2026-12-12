"""Stage 6: FFmpeg - mux Manim video + narration, burn English subtitles, write MP4; fail if the audio is silent."""
import subprocess, sys, re
def run(video, wav, srt, out):
    vf = f"subtitles={srt}:force_style='FontName=Noto Sans,FontSize=11,PrimaryColour=&H00FFFFFF,OutlineColour=&H80000000,BorderStyle=3,Outline=1,Shadow=0,MarginV=14,Alignment=2'"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", video, "-i", wav, "-vf", vf, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
                    "-c:v", "libx264", "-crf", "17", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                    "-shortest", "-movflags", "+faststart", out], check=True)
    r = subprocess.run(["ffmpeg", "-i", out, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
    mv = float(re.search(r"max_volume: (-?[\d.]+) dB", r).group(1))
    if mv < -40: raise SystemExit(f"output audio is silent (max {mv} dB)")
    return out
if __name__ == "__main__": print(run(*sys.argv[1:5]))
