# Voice setup (IndicF5-Hinglish, offline)

Engine: `video_utils/tts_indicf5.py` (Apache-2.0 fine-tune of ai4bharat/IndicF5 on OpenSLR-104; base MIT). No network use, no paid API.

Needed files (NOT in git; ~1.4 GB) — they come from the user's `Hinglish-TTS.zip` (4 parts: join `.part001..004` in order, `unzip`) and Vocos files:
- `models/indicf5-hinglish/`  ← zip contents (model.safetensors 1.35 GB, vocab.txt, config.json, model.py, cfm.py, dit.py, modules.py, utils.py, voices/). The zip stores Windows backslash paths; `unzip -x '.cache/*'` handles it.
- `models/vocos-mel-24khz/`   ← `pytorch_model.bin` (51.8 MB) + `config.yaml` from charactr/vocos-mel-24khz.
Sources if lost: https://huggingface.co/Tharshan/indicf5_hindi-english_code_switch · https://huggingface.co/charactr/vocos-mel-24khz

Verified in session: loads 364/364 tensors on CPU, offline Vocos decode works (self-test with a bundled *female* clip, test only).
CPU speed: ~20 s per second of speech at nfe=16 (nfe=32 is ~2x slower); a 30 s video needs ~10-20 min.

Reference voice: see voices/VOICES.md (licensed Indian male clip + exact transcript required; none bundled).
Run: `python premium/make_voice.py` then `python premium/build.py`.
