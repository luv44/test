"""Stage 5: Papermorph interactive lesson. Starts the book with Papermorph's own new_book.py, writes beat MP3s + timings.js
(English caption cues synced to the voiceover) and a chapter page with animated beats and a graded quick check."""
import json, os, subprocess, sys, shutil
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SK = os.path.join(ROOT, ".claude/skills/papermorph/scripts")
BOOK = "article-14"

def build():
    site = os.path.join(ROOT, "site", BOOK)
    if not os.path.isdir(site):
        subprocess.run([sys.executable, os.path.join(SK, "new_book.py"), "lesson", BOOK], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
    script = json.load(open(os.path.join(ROOT, "pipeline/article14.script.json")))
    tl = json.load(open(os.path.join(ROOT, "build/audio/timeline.json")))
    ad = os.path.join(site, "ch01/audio/en"); os.makedirs(ad, exist_ok=True)
    en = {s["id"]: s["en"] for s in script["scenes"]}; T = {}
    for sc in tl["scenes"]:
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", os.path.join(ROOT, "build/audio", sc["id"] + ".wav"), "-ar", "24000", "-b:a", "64k", os.path.join(ad, sc["id"] + ".mp3")], check=True)
        T[sc["id"]] = {"dur": round(sc["speech"] + 0.1, 2), "marks": {}, "cues": [[0, en[sc["id"]]]]}
    open(os.path.join(ad, "timings.js"), "w").write("window.TIMINGS = " + json.dumps(T, indent=1) + ";\n")
    page = open(os.path.join(ROOT, "pipeline/chapter.template.html"), encoding="utf-8").read()
    open(os.path.join(site, "ch01/index.html"), "w", encoding="utf-8").write(page)
    # the book's contents page
    idx = os.path.join(site, "index.html"); s = open(idx, encoding="utf-8").read()
    return site

if __name__ == "__main__": print(build())
