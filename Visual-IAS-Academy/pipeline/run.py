#!/usr/bin/env python3
"""One command: PDF -> narration script -> voiceover -> Manim -> Papermorph lesson -> subtitles -> MP4.
    .venv/bin/python pipeline/run.py source/article14.pdf pipeline/article14.script.json
Stages fail loudly; a silent output is rejected. The voice backend actually used is printed."""
import json, os, subprocess, sys, shutil
sys.path.insert(0, os.path.dirname(__file__))
import extract, tts, subs, export, papermorph_build
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def main(pdf, script_path, speed=1.1):
    script = json.load(open(script_path, encoding="utf-8"))
    print("1/6 PDF ->", end=" "); extract.verify(extract.extract(pdf), script); print("text extracted, quoted wording verified")
    print("2/6 voiceover"); meta = tts.run(script, os.path.join(ROOT, "build/audio"), speed=speed)
    print("    backend:", meta["backend"], "| skipped:", meta["skipped"], "| total %.1fs" % meta["total"])
    print("3/6 Manim"); subprocess.run([os.path.join(ROOT, "pipeline/render.sh")], check=True, stdout=subprocess.DEVNULL)
    print("4/6 subtitles"); srt = subs.build(script, meta, os.path.join(ROOT, "build/article14.en.srt"))
    print("5/6 Papermorph lesson"); print("   ", papermorph_build.build())
    print("6/6 FFmpeg"); os.makedirs(os.path.join(ROOT, "out"), exist_ok=True)
    mp4 = export.run(os.path.join(ROOT, "build/manim/videos/scenes/1080p30/Article14.mp4"), os.path.join(ROOT, "build/audio/narration.wav"), srt, os.path.join(ROOT, "out/Article14_30s.mp4"))
    shutil.copy(os.path.join(ROOT, "build/audio/narration.wav"), os.path.join(ROOT, "out/Article14_narration.wav"))
    shutil.copy(srt, os.path.join(ROOT, "out/Article14_en.srt")); print("done:", mp4)

if __name__ == "__main__": main(sys.argv[1], sys.argv[2])
