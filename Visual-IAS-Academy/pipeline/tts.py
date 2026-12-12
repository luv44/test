"""Stage 2: voiceover. Backends in order of preference; the first usable one is used and is NAMED in the output.
  parler : AI4Bharat Indic Parler-TTS (Apache-2.0) - needs torch + parler-tts + gated weights (HF token)
  kokoro : Kokoro-82M ONNX (Apache-2.0), Hindi male voice hm_omega, local
  piper  : only with a Hindi voice whose licence permits commercial use (none verified; see README)
"""
import json, os, sys, subprocess
import numpy as np, soundfile as sf
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 24000

def parler_available():
    try:
        import torch, parler_tts  # noqa
    except Exception as e:
        return False, f"parler-tts/torch not installed ({type(e).__name__})"
    if not os.path.isdir(os.path.join(ROOT, "models", "indic-parler-tts")):
        return False, "weights models/indic-parler-tts missing (gated model; needs HF token + allowed CDN hosts)"
    return True, ""

def kokoro_synth(texts, speed):
    from kokoro_onnx import Kokoro
    k = Kokoro(os.path.join(ROOT, "models/kokoro-v1.0.onnx"), os.path.join(ROOT, "models/voices-v1.0.bin"))
    out = []
    for t in texts:
        s, sr = k.create(t, voice="hm_omega", speed=speed, lang="hi"); assert sr == SR; out.append(s)
    return out

def run(script, outdir, speed=1.0, gap=0.25, backend="auto"):
    os.makedirs(outdir, exist_ok=True)
    texts = [s["hi"] for s in script["scenes"]]
    why = {}
    if backend in ("auto", "parler"):
        ok, msg = parler_available(); why["parler"] = msg
        if ok: raise NotImplementedError("parler path: wire generate() here once weights are present")
        if backend == "parler": raise SystemExit("Parler unavailable: " + msg)
    used = "kokoro-onnx hm_omega (Apache-2.0)"
    clips = kokoro_synth(texts, speed)
    pad = np.zeros(int(gap * SR), dtype=np.float32)
    timeline, parts, t = [], [], 0.0
    for sc, c in zip(script["scenes"], clips):
        c = np.asarray(c, dtype=np.float32)
        dur = len(c) / SR + gap
        sf.write(os.path.join(outdir, sc["id"] + ".wav"), c, SR)
        timeline.append({"id": sc["id"], "start": round(t, 3), "speech": round(len(c) / SR, 3), "dur": round(dur, 3)})
        parts += [c, pad]; t += dur
    full = np.concatenate(parts)
    sf.write(os.path.join(outdir, "narration.wav"), full, SR)
    meta = {"backend": used, "skipped": why, "total": round(t, 3), "scenes": timeline}
    json.dump(meta, open(os.path.join(outdir, "timeline.json"), "w"), indent=1)
    return meta

if __name__ == "__main__":
    sc = json.load(open(sys.argv[1])); print(json.dumps(run(sc, sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 1.0), indent=1))
