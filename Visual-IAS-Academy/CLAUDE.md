# Visual IAS Academy — project instructions for Claude sessions

Hindi/Hinglish (Devanagari + English technical terms) educational videos on Indian Polity. Free, commercially permitted tools only; no paid APIs; no new GitHub repos; never ship a silent video or claim an install worked without verifying.

- **Rebuild env in a fresh session:** `./setup_env.sh` then `.venv/bin/python scripts/verify_env.py` (must print ALL OK).
- **Skills:** `.claude/skills/notes-to-video` (PDF/notes → Manim video, see its "Project overrides"), `.claude/skills/papermorph` (interactive lessons). `video_utils/` is at the repo root; `import video_utils...` works via `.venv` `.pth` or the skill's sys.path boilerplate.
- **Voice:** IndicF5-Hinglish, fully offline (`video_utils/tts_indicf5.py`, docs/VOICE_SETUP.md). Needs `models/indicf5-hinglish/`, `models/vocos-mel-24khz/` (not in git) and a licensed Indian MALE reference clip described in `voices/reference.json` (voices/VOICES.md). Do NOT use Kokoro or Chatterbox (user rejected both). The bundled Sarvam voices are female/unlicensed: self-test only.
- **Older working pipeline (Kokoro-based, 30 s Article 14 demo):** `pipeline/run.py`; reuse its Manim scene style (`pipeline/scenes.py`) and Papermorph builder (`pipeline/papermorph_build.py`).
- Chromium for Papermorph tools: `export CHROME=$(ls /opt/pw-browsers/chromium-*/chrome-linux64/chrome | head -1)`.
- Network in cloud sessions blocks `us.aws.cdn.hf.co`, `cas-server.xethub.hf.co`, `speech.platform.bing.com`; GitHub release assets work.
- Large/regenerable dirs are git-ignored: `.venv/ build/ models/`.
- **Premium Article 14 demo:** `premium/` (art.py = illustration kit, scenes.py = Manim, make_voice.py -> build.py). `.venv/bin/python premium/make_voice.py && .venv/bin/python premium/build.py` writes out/Article14_Premium_30s.mp4, Article14_Hinglish.wav, Article14_English.srt, Article14_Interactive_Preview.html. build.py refuses an estimated timeline / silent audio.
