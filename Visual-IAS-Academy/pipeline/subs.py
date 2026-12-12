"""Stage 4: English subtitles (SRT/ASS) synchronised to the voiceover timeline. Timing = the measured TTS clip times
(exact for synthetic speech; Whisper is only needed to time an external recording)."""
import json, sys, os, textwrap
def ts(t): h=int(t//3600); m=int(t%3600//60); s=t%60; return f"{h:02}:{m:02}:{s:06.3f}".replace(".", ",")
def build(script, tl, out):
    en = {s["id"]: s["en"] for s in script["scenes"]}; srt = []
    for i, sc in enumerate(tl["scenes"], 1):
        a, b = sc["start"] + 0.05, sc["start"] + sc["speech"] + 0.15
        srt.append(f"{i}\n{ts(a)} --> {ts(b)}\n" + "\n".join(textwrap.wrap(en[sc["id"]], 62)) + "\n")
    open(out, "w", encoding="utf-8").write("\n".join(srt)); return out
if __name__ == "__main__":
    print(build(json.load(open(sys.argv[1])), json.load(open(sys.argv[2])), sys.argv[3]))
