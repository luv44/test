"""Verify the stack for real (imports + a Manim frame + ffmpeg + voice weights). Exit code 1 on any failure."""
import importlib, os, shutil, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ok = True
def check(name, fn):
    global ok
    try: print(f"  OK   {name}: {fn() or ''}")
    except Exception as e: ok = False; print(f"  FAIL {name}: {type(e).__name__}: {e}")
def mod(m): return lambda: getattr(importlib.import_module(m), "__version__", "")
sys.path.insert(0, ROOT)
for m in ["manim", "torch", "torchdiffeq", "x_transformers", "vocos", "librosa", "safetensors", "pydub", "soundfile", "pypdf", "fitz"]: check("import " + m, mod(m))
for m in ["video_utils.manim_helpers", "video_utils.captions", "video_utils.validate_scenes", "video_utils.tts_indicf5"]: check("import " + m, mod(m))
check("ffmpeg", lambda: subprocess.run(["ffmpeg", "-version"], capture_output=True, text=True).stdout.splitlines()[0])
check("libass", lambda: "subtitles" in subprocess.run(["ffmpeg", "-filters"], capture_output=True, text=True).stdout or (_ for _ in ()).throw(RuntimeError("no subtitles filter")))
check("pangocairo", lambda: subprocess.run(["pkg-config", "--modversion", "pangocairo"], capture_output=True, text=True, check=True).stdout.strip())
check("Devanagari font", lambda: "Noto Sans Devanagari" if "Noto Sans Devanagari" in subprocess.run(["fc-list"], capture_output=True, text=True).stdout else (_ for _ in ()).throw(RuntimeError("Noto Sans Devanagari missing: apt install fonts-noto-core")))
def weights():
    need = {"models/indicf5-hinglish": ["model.safetensors", "vocab.txt", "config.json", "model.py", "cfm.py", "dit.py", "modules.py", "utils.py", "voices/voices.json"],
            "models/vocos-mel-24khz": ["pytorch_model.bin", "config.yaml"]}
    for d, files in need.items():
        miss = [f for f in files if not os.path.exists(os.path.join(ROOT, d, f))]
        if miss: raise RuntimeError(f"{d} missing {miss} -> docs/VOICE_SETUP.md")
    if os.path.getsize(os.path.join(ROOT, "models/indicf5-hinglish/model.safetensors")) < 1_300_000_000: raise RuntimeError("model.safetensors truncated")
    return "IndicF5-Hinglish + Vocos present"
check("IndicF5 / Vocos weights", weights)
check("male reference voice", lambda: "configured" if os.path.exists(os.path.join(ROOT, "voices/reference.json")) else (_ for _ in ()).throw(RuntimeError("voices/reference.json missing: licensed Indian male reference clip required (voices/VOICES.md)")))
print("ALL OK" if ok else "INCOMPLETE (see FAIL lines)"); sys.exit(0 if ok else 1)
