# Visual IAS Academy pipeline

    .venv/bin/python pipeline/run.py source/article14.pdf pipeline/article14.script.json

PDF -> (verified) Hinglish script -> voiceover -> Manim 1080p30 -> Papermorph lesson (site/article-14) -> English SRT -> FFmpeg MP4 (out/).

## Status (verified by running)
| Tool | Status |
|---|---|
| Manim CE 0.22.1 + Cairo 1.18 + Pango 1.52, Noto Sans Devanagari | installed, renders |
| Kokoro-82M ONNX, Hindi male `hm_omega` (Apache-2.0), weights from GitHub releases into models/ | working voice |
| AI4Bharat Indic Parler-TTS (Apache-2.0) | NOT installed: model is gated on Hugging Face (needs HF token + accepting terms), torch not installed, and the HF CDN hosts us.aws.cdn.hf.co / cas-server.xethub.hf.co are blocked. Backend hook exists in pipeline/tts.py |
| Piper (`piper-tts` package) | package installed, NO Hindi voice: rhasspy hi_IN pratham/priyamvada are CC BY-NC-SA (non-commercial); rohan's IITM licence could not be read (www.iitm.ac.in blocked) so it was not used |
| Whisper (faster-whisper) | package installed, model download blocked (us.aws.cdn.hf.co). Not needed here: subtitle times come from the measured TTS clip times |
| FFmpeg 6.1.1 (libass), Playwright Chromium 1243 | verified, used by export/Papermorph |
| Papermorph | untouched (installed earlier); article-14 lesson passes lint + check.py + export.py |

Script authoring: the Hinglish script is hand-written (no free commercial LLM is available offline); extract.py only verifies the quoted legal wording exists in the PDF.
Use `CHROME=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome` for Papermorph's browser tools.
