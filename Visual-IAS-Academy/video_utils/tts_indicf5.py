"""IndicF5-Hinglish TTS (Apache-2.0 fine-tune of ai4bharat/IndicF5), fully OFFLINE.

Weights:  models/indicf5-hinglish/   (from the user's Hinglish-TTS.zip; never committed)
Vocoder:  models/vocos-mel-24khz/    (config.yaml + pytorch_model.bin of charactr/vocos-mel-24khz, uploaded by the user)
No network access is used; HF offline mode is forced.

    from video_utils.tts_indicf5 import IndicF5, generate_and_save
    tts = IndicF5(); wav, sr = tts.say("आज हम Article 14 समझेंगे।", ref_audio, ref_text)

Reference voice: must be a clip you are licensed to use + its EXACT transcript (see voices/VOICES.md).
Same durations.json format as tts_local.py (sentence timing + cue estimates by character ratio).
"""
import importlib.util, json, os, re, sys, time
from pathlib import Path
os.environ.setdefault("HF_HUB_OFFLINE", "1"); os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")
import numpy as np, soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
MODEL_DIR = ROOT / "models" / "indicf5-hinglish"
VOCOS_DIR = ROOT / "models" / "vocos-mel-24khz"
SR = 24000

def _load_pkg():
    if "indicf5_local" in sys.modules: return sys.modules["indicf5_local"]
    spec = importlib.util.spec_from_file_location("indicf5_local", MODEL_DIR / "__init__.py" if (MODEL_DIR / "__init__.py").exists() else MODEL_DIR / "model.py",
                                                  submodule_search_locations=[str(MODEL_DIR)])
    # model.py uses relative imports (.cfm, .dit, .utils): load it as a submodule of a package rooted at MODEL_DIR
    pkg = importlib.util.module_from_spec(importlib.util.spec_from_loader("indicf5_local", loader=None, is_package=True))
    pkg.__path__ = [str(MODEL_DIR)]; sys.modules["indicf5_local"] = pkg
    return pkg

class IndicF5:
    def __init__(self, device=None, nfe_step=32, cfg_strength=2.0, speed=1.0):
        import torch
        pkg = _load_pkg()
        model_mod = importlib.import_module("indicf5_local.model")
        self.model = model_mod.IndicF5Hinglish.from_pretrained(str(MODEL_DIR), device=device)
        from vocos import Vocos
        voc = Vocos.from_hparams(str(VOCOS_DIR / "config.yaml"))
        voc.load_state_dict(torch.load(VOCOS_DIR / "pytorch_model.bin", map_location="cpu"), strict=False)   # offline: no from_pretrained
        self.model._vocoder = voc.to(self.model.device).eval()
        self.kw = dict(nfe_step=nfe_step, cfg_strength=cfg_strength, speed=speed)

    def say(self, text, ref_audio, ref_text, **kw):
        wav, sr = self.model.generate(text, ref_audio=str(ref_audio), ref_text=ref_text, **{**self.kw, **kw})
        assert sr == SR
        return wav, sr

# ---- durations.json pipeline (same shape as tts_local) -------------------------------------------------------
def _split(text): return [s.strip() for s in re.split(r"(?<=[।!?\.])\s+", text) if s.strip()]

def generate_and_save(scenes, audio_dir, ref_audio, ref_text, gap=0.35, seg_gap=0.5, tts=None, **kw):
    audio_dir = Path(audio_dir); audio_dir.mkdir(parents=True, exist_ok=True)
    tts = tts or IndicF5(); all_t, flat = {}, {}
    for scene, sd in scenes.items():
        sc_audio, sc_t, segs = [], 0.0, {}
        for si, (sk, narr) in enumerate(sd["segments"].items()):
            clean = re.sub(r"\{[A-Z0-9_]+\}\s*", "", narr); sents, parts, t, sdata = _split(clean), [], 0.0, []
            for i, s in enumerate(sents):
                w, _ = tts.say(s, ref_audio, ref_text, **kw)
                if i: parts.append(np.zeros(int(gap * SR), np.float32)); t += gap
                sdata.append({"text": s, "start": round(t, 3), "end": round(t + len(w) / SR, 3), "duration": round(len(w) / SR, 3)})
                parts.append(w); t += len(w) / SR
            seg = np.concatenate(parts); sf.write(audio_dir / f"{sk}.wav", seg, SR)
            segs[sk] = {"duration": round(len(seg) / SR, 3), "sentences": sdata, "cues": {}, "file": str(audio_dir / f"{sk}.wav")}
            flat[sk] = segs[sk]["duration"]
            if si: sc_audio.append(np.zeros(int(seg_gap * SR), np.float32))
            sc_audio.append(seg)
        full = np.concatenate(sc_audio); sf.write(audio_dir / f"{scene}.wav", full, SR)
        all_t[scene] = {"scene_duration": round(len(full) / SR, 3), "scene_file": str(audio_dir / f"{scene}.wav"), "segments": segs}
    all_t["segments"] = flat
    json.dump(all_t, open(audio_dir / "durations.json", "w"), indent=2)
    return all_t
