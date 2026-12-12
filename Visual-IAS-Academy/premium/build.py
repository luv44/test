#!/usr/bin/env python3
"""Step 2 - render the animation to the REAL narration timeline and deliver MP4 + WAV + SRT + HTML preview into out/.
    .venv/bin/python premium/build.py"""
import json, os, re, shutil, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); TEST = os.environ.get("PREMIUM_TEST_DIR"); OUT = os.path.join(ROOT, "build/plumbing_TESTONLY") if TEST else os.path.join(ROOT, "out"); B = TEST or os.path.join(ROOT, "build/premium")
if TEST: os.environ["PREMIUM_TIMELINE"] = os.path.join(B, "timeline.json")
tl = json.load(open(os.path.join(B, "timeline.json"), encoding="utf-8"))
if tl.get("estimated") and not TEST: sys.exit("timeline.json is an ESTIMATE: run premium/make_voice.py first (real narration required; no silent videos)")
wav = os.path.join(B, "narration.wav"); os.makedirs(OUT, exist_ok=True)
def ts(t): return f"{int(t//3600):02}:{int(t%3600//60):02}:{t%60:06.3f}".replace(".", ",")
srt = os.path.join(OUT, "Article14_English.srt")
open(srt, "w", encoding="utf-8").write("\n".join(f"{i}\n{ts(s['start'])} --> {ts(s['start']+s['speech']+.15)}\n{s['en']}\n" for i, s in enumerate(tl["sentences"], 1)))
subprocess.run([sys.executable, "-m", "manim", "render", "-r", "1920,1080", "--fps", "30", "--disable_caching", "--media_dir", os.path.join(ROOT, "build/manim_prem"), os.path.join(ROOT, "premium/scenes.py"), "Article14Premium"], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, cwd=ROOT)
vid = os.path.join(ROOT, "build/manim_prem/videos/scenes/1080p30/Article14Premium.mp4")
mp4 = os.path.join(OUT, "Article14_Premium_30s.mp4")
vf = f"subtitles={srt}:force_style='FontName=Noto Sans,FontSize=12,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&HC0000000,BackColour=&H90000000,BorderStyle=3,Outline=1,MarginV=22,Alignment=2'"
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", vid, "-i", wav, "-vf", vf, "-af", "apad,loudnorm=I=-16:TP=-1.5:LRA=11", "-t", str(tl["total"]), "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", "-r", "30", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", mp4], check=True)
shutil.copy(wav, os.path.join(OUT, "Article14_Hinglish.wav"))
# verification
pr = lambda *a: subprocess.run(["ffprobe", "-v", "error", *a], capture_output=True, text=True).stdout.strip()
vd = float(pr("-select_streams", "v:0", "-show_entries", "stream=duration", "-of", "csv=p=0", mp4)); ad = float(pr("-select_streams", "a:0", "-show_entries", "stream=duration", "-of", "csv=p=0", mp4))
wh = pr("-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate", "-of", "csv=p=0", mp4)
vol = subprocess.run(["ffmpeg", "-i", mp4, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
mv = float(re.search(r"max_volume: (-?[\d.]+)", vol).group(1))
assert wh == "1920,1080,30/1", wh; assert abs(vd - ad) < .2, (vd, ad); assert mv > -30, f"silent? {mv}"
print(f"OK {mp4}: {wh} video {vd:.2f}s audio {ad:.2f}s max {mv} dB")
# interactive HTML preview (relative links; keep the files together)
rows = "".join(f'<li data-s="{s["start"]}" data-e="{s["start"]+s["speech"]+.3}"><span class="hi" lang="hi">{s["hi"]}</span><span class="en">{s["en"]}</span></li>' for s in tl["sentences"])
html = f'''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Article 14 — Interactive preview</title>
<style>body{{margin:0;background:#070d24;color:#eaf0ff;font:16px/1.5 "Noto Sans",system-ui,sans-serif}}main{{max-width:1100px;margin:auto;padding:24px}}video{{width:100%;border-radius:12px;box-shadow:0 10px 40px #0008}}
h1{{font-size:22px;color:#f2c14e}}ol{{list-style:none;padding:0}}li{{padding:12px 16px;margin:8px 0;border-radius:10px;background:#101e45;cursor:pointer;border:1px solid #1d2f66;transition:.2s}}li.on{{background:#16296b;border-color:#f2c14e}}
.hi{{display:block;font-size:20px}}.en{{display:block;color:#9db8ff;font-size:15px}}.row{{display:flex;gap:12px;flex-wrap:wrap;margin:10px 0}}button{{background:#16296b;color:#eaf0ff;border:1px solid #f2c14e;border-radius:8px;padding:8px 14px;cursor:pointer}}</style>
<main><h1>Article 14 — Equality Before Law (30 s)</h1>
<video id="v" controls preload="metadata" src="Article14_Premium_30s.mp4"><track kind="captions" srclang="en" label="English" src="Article14_English.srt" default></video>
<div class="row"><button onclick="v.playbackRate=.75">0.75×</button><button onclick="v.playbackRate=1">1×</button><button onclick="v.playbackRate=1.25">1.25×</button><a style="color:#9db8ff" href="Article14_Hinglish.wav">Hinglish WAV</a><a style="color:#9db8ff" href="Article14_English.srt">English SRT</a></div>
<p>Click a line to jump to it.</p><ol id="t">{rows}</ol></main>
<script>const v=document.getElementById('v'),L=[...document.querySelectorAll('li')];L.forEach(l=>l.onclick=()=>{{v.currentTime=+l.dataset.s;v.play()}});
v.ontimeupdate=()=>L.forEach(l=>l.classList.toggle('on',v.currentTime>=+l.dataset.s&&v.currentTime<+l.dataset.e));</script></html>'''
open(os.path.join(OUT, "Article14_Interactive_Preview.html"), "w", encoding="utf-8").write(html)
shutil.copy(os.path.join(B, "voice_report.json"), os.path.join(OUT, "voice_report.json")) if os.path.exists(os.path.join(B, "voice_report.json")) else None
print("deliverables in", OUT)
