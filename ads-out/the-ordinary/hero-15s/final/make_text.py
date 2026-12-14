#!/usr/bin/env python3
"""make_text.py: draw each on-screen text as a transparent 1080x1920 PNG (Inter, installed on this machine) into work/text-*.png
and write work/text-timing.json. Text is inside the central safe area. The brand's own typeface is NOT imitated: the real
label is on the bottle photo. The retailer line is left out: it needs the retailers' permission."""
import json
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W, H = 1080, 1920
F = "/usr/share/fonts/opentype/inter/Inter-%s.otf"


def render(name, text, size, cy, weight="SemiBold", spacing=0, box=False, upper=False):
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    font = ImageFont.truetype(F % weight, size)
    t = text.upper() if upper else text
    widths = [font.getlength(c) + spacing for c in t]
    tw = sum(widths) - spacing
    x0 = (W - tw) / 2
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(layer)
    if box:
        pad_x, pad_y = 70, 38
        d.rounded_rectangle((x0 - pad_x, cy - size / 2 - pad_y, x0 + tw + pad_x, cy + size / 2 + pad_y), radius=int(size), outline=(255, 255, 255, 235), width=4)
    x = x0
    for c, wd in zip(t, widths):
        d.text((x, cy), c, font=font, fill=(255, 255, 255, 255), anchor="lm"); x += wd
    # dark halo behind the letters so they stay readable over the bright softbox
    shadow = layer.filter(ImageFilter.GaussianBlur(26)); sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sh.putalpha(shadow.split()[3].point(lambda v: min(255, int(v * 3.2))))
    img = Image.alpha_composite(img, sh); img = Image.alpha_composite(img, layer)
    img.save(f"work/text-{name}.png")


items = [
    ("ten", "10%", 300, 470, "Bold", -6, False, False, 0.80, 3.00),
    ("one", "+ 1%", 130, 690, "SemiBold", 0, False, False, 1.80, 3.00),
    ("mystery", "No mystery.", 58, 1330, "Medium", 10, False, True, 3.50, 5.80),
    ("nia", "Niacinamide 10% + Zinc 1%", 64, 400, "SemiBold", 0, False, False, 7.50, 10.60),
    ("clinical", "Clinical Formulations with Integrity", 56, 400, "Medium", 0, False, False, 10.80, 13.90),
    ("shop", "SHOP NOW", 66, 470, "SemiBold", 12, True, False, 14.00, 15.00),
]
timing = []
for name, text, size, cy, wt, sp, box, up, t0, t1 in items:
    render(name, text, size, cy, wt, sp, box, up)
    timing.append({"name": name, "text": text, "t0": t0, "t1": t1})
json.dump(timing, open("work/text-timing.json", "w"), indent=1)
print("rendered", len(items), "text layers")
