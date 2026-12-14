#!/usr/bin/env python3
"""cutout.py: make a transparent PNG of the real product from YOUR photograph. Nothing is redrawn or generated.

    python3 cutout.py --photo ref-front.jpg --out bottle-front.png
    python3 cutout.py --photo ref-angled.jpg --out bottle-angled.png --tolerance 14
    python3 cutout.py --photo ref-front.jpg --alpha mask.png --out bottle-front.png   # use a mask you made elsewhere

Works when the photo has a plain, even white or light-grey background (the reference spec asks for that).
It floods the background from the corners and keeps everything else. CLEAR GLASS is the hard case: glass shows the
background through it, so an automatic cutout can leave a hollow or ragged bottle. If the result looks wrong, cut the
photo out with a proper background remover (Photoshop, Affinity, Canva, remove.bg and similar), save a PNG with
transparency, and pass it to composite.py directly (it needs no further step).
The label, shape and cap come from your pixels. This script never changes them. Needs Python 3 with Pillow and numpy.
"""
import argparse, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--photo", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--alpha", help="optional mask (white = keep) made elsewhere")
    ap.add_argument("--tolerance", type=int, default=18, help="how uneven the background corners may be (default 18)")
    ap.add_argument("--threshold", type=int, default=4, help="how far a pixel must differ from the background to count as product (default 4)")
    ap.add_argument("--close", type=int, default=3, help="pixels of outline gap to bridge (default 3)")
    ap.add_argument("--min-edge", type=int, default=1500, help="smallest long edge accepted (default 1500)")
    ap.add_argument("--erode", type=int, default=1, help="shave this many pixels off the outline to remove a pale fringe (default 1)")
    ap.add_argument("--smooth", type=float, default=2.0, help="outline smoothing in pixels (default 2)")
    ap.add_argument("--decon", type=int, default=3, help="width in pixels of the edge band whose colour is rebuilt from the inside (default 3)")
    ap.add_argument("--feather", type=float, default=1.2, help="edge softening in pixels")
    a = ap.parse_args()
    img = Image.open(a.photo).convert("RGB")
    w, h = img.size
    if max(w, h) < a.min_edge:
        sys.exit(f"{a.photo} is {w}x{h}. Use the original photo (2000 px or more on the long edge), or lower --min-edge if you accept the softer result.")
    if a.alpha:
        mask = Image.open(a.alpha).convert("L").resize(img.size)
    else:
        arr = np.asarray(img).astype(int)
        corners = np.array([arr[:20, :20], arr[:20, -20:], arr[-20:, :20], arr[-20:, -20:]]).reshape(-1, 3)
        bg = np.median(corners, axis=0)
        spread = np.abs(corners - bg).max()
        if spread > a.tolerance * 1.5:
            sys.exit(f"The corners of the photo are not one even colour (spread {spread:.0f}). A plain background is needed for the automatic "
                     "cutout. Re-take the photo on white, or cut it out in an editor and pass that PNG with --alpha.")
        # 1) everything that differs even slightly from the background is "object"; 2) close tiny gaps in the outline;
        # 3) flood the OUTSIDE from the borders and treat all that is not outside as the product. This keeps a white
        #    product (white cap, frosted glass) solid, which a plain colour-tolerance flood-fill would eat into.
        diff = np.abs(arr - bg).max(axis=2)
        obj = Image.fromarray(((diff >= a.threshold) * 255).astype("uint8"), "L")
        pad = 40
        obj = ImageOps.expand(obj, border=pad, fill=0)
        k = a.close * 2 + 1
        obj = obj.filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.MinFilter(k))
        sentinel = 128
        outside = obj.copy()
        for pt in [(0, 0), (outside.width - 1, 0), (0, outside.height - 1), (outside.width - 1, outside.height - 1)]:
            if outside.getpixel(pt) == 0:
                ImageDraw.floodfill(outside, pt, sentinel)
        keep = (np.asarray(outside) != sentinel)[pad:-pad, pad:-pad]
        mask = Image.fromarray((keep * 255).astype("uint8"), "L")
        mask = mask.filter(ImageFilter.MedianFilter(5))
    # Edge refinement: smooth the stair-stepped outline, shave the pale fringe, then soften by about one pixel.
    m = np.asarray(mask.filter(ImageFilter.GaussianBlur(a.smooth))).astype(np.float32) / 255
    mask = Image.fromarray((np.clip((m - 0.5) * 6 + 0.5, 0, 1) * 255).astype("uint8"), "L")     # re-sharpen the blurred outline
    if a.erode > 0:
        mask = mask.filter(ImageFilter.MinFilter(a.erode * 2 + 1))
    if a.feather > 0:
        mask = mask.filter(ImageFilter.GaussianBlur(a.feather))
    # Decontaminate: pixels along the edge still carry some of the white studio background. Replace their colour with the
    # colour of the product just inside the outline (normalised blur of the interior). Only edge colour changes; the label
    # and the body keep their original pixels.
    rgb = np.asarray(img).astype(np.float32)
    al = np.asarray(mask).astype(np.float32) / 255
    inner = np.asarray(mask.filter(ImageFilter.MinFilter(2 * a.decon + 1))).astype(np.float32) / 255
    blur_r = max(2.0, a.decon * 1.5)
    num = np.stack([np.asarray(Image.fromarray(((rgb[..., c] * inner).clip(0, 255)).astype("uint8")).filter(ImageFilter.GaussianBlur(blur_r))) for c in range(3)], -1).astype(np.float32)
    den = np.asarray(Image.fromarray((inner * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(blur_r))).astype(np.float32)[..., None] / 255
    fill = num / np.maximum(den, 1e-3)
    band = np.clip(1 - inner, 0, 1)[..., None]
    rgb = rgb * (1 - band) + fill * band
    out = Image.fromarray(rgb.clip(0, 255).astype("uint8"), "RGB").convert("RGBA")
    out.putalpha(mask)
    bbox = mask.point(lambda v: 255 if v > 20 else 0).getbbox()
    if not bbox:
        sys.exit("Nothing was kept. Check the tolerance or supply --alpha.")
    pad = 6
    bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(w, bbox[2] + pad), min(h, bbox[3] + pad))
    out = out.crop(bbox)
    kept = np.asarray(out.split()[3]).astype(float).mean() / 255
    out.save(a.out)
    print(f"Saved {a.out} ({out.width}x{out.height}). Opaque share of the box: {kept:.0%}.")
    if kept < 0.55:
        print("WARNING: much of the box is transparent. With a glass bottle that can mean the inside was cut away. "
              "Open the PNG on a dark background and look closely; if it is hollow or ragged, use a proper background remover.")


if __name__ == "__main__":
    main()
