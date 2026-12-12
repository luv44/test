#!/usr/bin/env python3
"""Step 1 - Hinglish voiceover with IndicF5 (offline). Writes build/premium/narration.wav + timeline.json + voice_report.json.
    .venv/bin/python premium/make_voice.py [--nfe 32] [--ref voices/reference.json]
Refuses to run without a documented, commercially-licensed MALE reference voice."""
import argparse, json, os, sys, time
import numpy as np, soundfile as sf
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, ROOT)
ap = argparse.ArgumentParser(); ap.add_argument("--nfe", type=int, default=32); ap.add_argument("--ref", default="voices/reference.json")
ap.add_argument("--selftest-ref", help="TEST ONLY: bundled voice key (e.g. ritu_hinglish); output goes to build/selftest, not build/premium")
a = ap.parse_args()
nar = json.load(open(os.path.join(ROOT, "premium/article14.narration.json"), encoding="utf-8"))
out = os.path.join(ROOT, "build/selftest" if a.selftest_ref else "build/premium"); os.makedirs(out, exist_ok=True)
from video_utils.tts_indicf5 import IndicF5, SR
tts = IndicF5(nfe_step=a.nfe)
if a.selftest_ref:
    ref_audio, ref_text = tts.model.voice(a.selftest_ref); ref = {"audio": ref_audio, "transcript": ref_text, "license": "UNVERIFIED (self-test only)"}
else:
    p = os.path.join(ROOT, a.ref)
    if not os.path.exists(p): sys.exit("No voices/reference.json. A commercially-licensed Indian MALE reference clip + exact transcript is required: see voices/VOICES.md")
    ref = json.load(open(p, encoding="utf-8"))
    need = ["audio", "transcript", "speaker_gender", "license", "license_url", "source_url", "commercial_synthesis_allowed"]
    miss = [k for k in need if not ref.get(k) and ref.get(k) is not True]
    if miss or ref["speaker_gender"] != "male" or ref["commercial_synthesis_allowed"] is not True: sys.exit(f"reference.json incomplete/not permitted: missing={miss} gender={ref.get('speaker_gender')}")
    ref_audio = os.path.join(ROOT, ref["audio"]); ref_text = ref["transcript"]
    if not os.path.exists(ref_audio): sys.exit("reference audio file missing: " + ref_audio)
GAP = 0.45; parts, S, t = [], [], 0.0; t0 = time.time()
for i, s in enumerate(nar["sentences"]):
    w, _ = tts.say(s["hi"], ref_audio, ref_text)
    w = w.astype(np.float32); nz = np.where(np.abs(w) > 0.01)[0]; w = w[max(0, nz[0] - 240): nz[-1] + 480] if len(nz) else w   # trim silence
    w = w / max(1e-6, np.abs(w).max()) * 0.89                                                                       # peak -1 dBFS
    S.append({"start": round(t, 3), "speech": round(len(w) / SR, 3), "end": round(t + len(w) / SR + GAP, 3), "hi": s["hi"], "en": s["en"]})
    parts += [w, np.zeros(int(GAP * SR), np.float32)]; t += len(w) / SR + GAP
    print(f"  sentence {i+1}/5 {len(w)/SR:.2f}s ({time.time()-t0:.0f}s elapsed)", flush=True)
TARGET = 30.0                                                    # the video is exactly 30 s: closing hold after the last sentence
full = np.concatenate(parts)
if len(full) / SR < TARGET: full = np.concatenate([full, np.zeros(int(TARGET * SR) - len(full), np.float32)])
elif len(full) / SR > TARGET + 1.5: print('WARNING narration is', round(len(full) / SR, 1), 's, longer than 30 s: shorten the script or raise nfe/speed')
sf.write(os.path.join(out, "narration.wav"), full, SR)
json.dump({"estimated": bool(a.selftest_ref), "total": round(len(full) / SR, 3), "sentences": S}, open(os.path.join(out, "timeline.json"), "w"), ensure_ascii=False, indent=1)
rms = float(np.sqrt(np.mean(full ** 2)))
json.dump({"engine": "IndicF5-Hinglish (offline)", "nfe_step": a.nfe, "reference": {k: ref.get(k) for k in ("audio", "license", "license_url", "source_url", "speaker_gender")}, "duration": round(len(full) / SR, 2), "rms": rms}, open(os.path.join(out, "voice_report.json"), "w"), indent=1)
assert rms > 0.01, "narration is silent"
print(f"narration {len(full)/SR:.2f}s rms {rms:.3f} -> {out}")
