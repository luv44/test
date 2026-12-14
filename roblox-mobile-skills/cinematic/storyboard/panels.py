"""Storyboard: 'The Puppy in the Rain' (20 s, 9:16). Uses the roblox-cutscene sketch.py panel toolkit."""
import os, sys
sys.path.insert(0, os.environ.get("SKETCH_DIR", "/mnt/skills/user/roblox-cutscene/scripts/storyboard"))
from sketch import *  # noqa

GROUND = 360
panels = {}
rain = "".join(f'<line x1="{x}" y1="{y}" x2="{x-10}" y2="{y+34}" stroke="#7aa0c8" stroke-width="2" opacity="0.6"/>' for x, y in [(60,20),(150,90),(230,30),(330,120),(420,40),(520,100),(610,20),(700,80),(760,140),(90,200),(300,230),(560,210)])
# 1 wide establishing, rain, lamp, Milo walks in
p = horizon(GROUND) + rain + '<circle cx="640" cy="120" r="60" fill="#ffd9a0" opacity="0.5"/><rect x="636" y="120" width="8" height="240" fill="#444"/>'
p += fig(180, GROUND, 150, face=True) + arrow(230, 280, 380, 280, INK, 3) + label(30, 52, "0-3 s  WIDE · LOW ANGLE · RAIN · LAMP · MILO WALKS IN")
panels[1] = svg(p)
# 2 tracking medium: stops, head turns
p = horizon(GROUND) + rain + fig(400, GROUND + 40, 330, face=True) + arrow(520, 200, 640, 200, INK, 3) + label(660, 190, "HEARS A WHIMPER", INK, 14)
p += label(30, 52, "3-6 s  MEDIUM TRACKING · STOPS · HEAD TURNS")
panels[2] = svg(p)
# 3 CU face: curious -> surprised -> worried (rack focus)
p = '<rect x="150" y="60" width="500" height="330" rx="40" fill="#e9c9a8" stroke="#222" stroke-width="3"/>'
p += '<circle cx="300" cy="210" r="26" fill="#6b3f22"/><circle cx="500" cy="210" r="26" fill="#6b3f22"/>' + push_in()
p += label(30, 40, "6-8 s  CLOSE-UP FACE · CURIOUS > SURPRISED > WORRIED · SHALLOW DOF")
panels[3] = svg(p)
# 4 puppy CU
p = horizon(GROUND) + rain + '<rect x="250" y="250" width="300" height="110" fill="#b08a5a" stroke="#222" stroke-width="3"/><ellipse cx="400" cy="250" rx="70" ry="55" fill="#d9a066" stroke="#222" stroke-width="3"/><circle cx="375" cy="240" r="7" fill="#222"/><circle cx="425" cy="240" r="7" fill="#222"/>'
p += label(30, 52, "8-10 s  CLOSE-UP PUPPY · SHIVERS · LOOKS UP · RACK FOCUS")
panels[4] = svg(p)
# 5 kneel low side orbit
p = horizon(GROUND) + rain + fig(330, GROUND, 190, face=True) + orbit(400, 400, 300, 50, (180, 430), (260, 445)) + cam_icon(110, 405, -30)
p += label(30, 52, "10-14 s  LOW SIDE ORBIT · MILO KNEELS · HAND REACHES")
panels[5] = svg(p)
# 6 pick up, warm pull out
p = horizon(GROUND) + rain + fig(400, GROUND, 250, face=True) + pull_out() + '<circle cx="640" cy="120" r="60" fill="#ffd9a0" opacity="0.5"/>'
p += label(30, 52, "14-20 s  HANDS LIFT PUPPY > CU TENDER SMILE > PULL OUT WARM")
panels[6] = svg(p)
if __name__ == "__main__":
    out = os.path.dirname(os.path.abspath(__file__))
    print(len(write_panels(panels, out)), "panels written")
