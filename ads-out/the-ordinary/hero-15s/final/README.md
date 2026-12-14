# Final build

`ad-15s-1080x1920.mp4` is the exported ad (1080x1920, 24 fps, 15.0 s, H.264 + AAC). Speculative creative concept: not an official The Ordinary ad, not a proven winner.

Rebuild: put the source files in `work/` (`flow-scene1-droplet.mp4`, `flow-scene2-splash.mp4`, `plate-scene3-4.mp4`, `voiceover.wav`, `bottle-front.png`, `bottle-angled.png` from `../composite/cutout.py`), then `python3 build_final.py`. `work/` and `../reference/` are not committed (third-party images and Flow output).

- `scene3.json`, `scene4.json`: composite settings (bottle size and position, reflection, shadow, rim light, camera move).
- `voiceover-cues.json`: which part of `voiceover.wav` plays when. The mapping of spoken chunks to phrases is by timing only; the voice-over was not listened to.
- `make_text.py`: typography. `make_audio.py`: sound effects and ambient score (synthesised), voice-over placement and mix.
