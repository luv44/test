# Milo and the Paper Boat (Blender 3D + Three.js captions)
- bstory.py (timeline/acting), benv.py (street, water, drain, weather, rainbow), bcams.py (12 shots), bscene.py (build + render), reuses ../scripts (character rig, faces, IK).
- Build/render: python bscene.py --out OUT --res 720x1280 --samples 4 --frames 0-879   (bpy pip module, Cycles CPU)
- Captions (Three.js 0.170.0, transparent layer): align.py -> data.js; node cap_render.mjs -> caps/c_*.png
- Sound: python3 sfx.py 29.31 ; mix with mix.wav; assemble.sh frames caps mix_sfx.wav out.mp4
