# Workflow 07: sound cue sheet (was agent `roblox-asset-sfx`) - BRIEF ONLY

The original searched the Creator Store by endpoint and proved each candidate inside Studio (`IsLoaded` plus a measured length). Neither is possible, so this workflow writes the **cue sheet** the user auditions from.

Steps
1. One role per thing the game needs a sound FOR: id, trigger, kind (SoundEffect or Music), length band (min_len / max_len), looped, volume tier, ducking group.
2. For each role give 2 to 3 search phrases the user can type into the Creator Store audio tab; do not list asset ids you did not get from the user.
3. Write `$G/work/sfx/sfx.json` (same fields the original spec used) and `manifest.json`; `untested`: "no id was resolved or measured".
Not available: `find_sfx.py` (network), `emit_probe.py`/`pick.py`/`emit_bank.py` (they need Studio's measurements). Never invent ids or durations.
