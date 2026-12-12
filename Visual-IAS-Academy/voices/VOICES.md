# Reference voice (required, not bundled)

IndicF5 clones the voice of a short reference clip (10-20 s, clean, one male Hindi/Hinglish speaker) + its EXACT transcript.
Rules for this project: the clip must be licensed for commercial voice synthesis (CC0 / CC-BY / written consent), never a
copyrighted or unlicensed voice. The ten voices inside Hinglish-TTS.zip are all female Sarvam bulbul:v3 outputs with no stated
reuse terms, so they are used for engine self-tests only (never delivered).

Put the clip at `voices/indian_male_ref.wav`, then write `voices/reference.json` (see reference.example.json) including the licence URL.
Best-fit sources (must be downloaded by the user or the host allowed in the sandbox network settings):
- Mozilla Common Voice, Hindi — CC0-1.0, every clip has its exact sentence text, speaker gender is in the metadata.
- Any clip the user records with consent (not required by the user; optional).
`premium/make_voice.py` checks all fields, generates the narration, and records which reference voice + licence was used in build/premium/voice_report.json.
