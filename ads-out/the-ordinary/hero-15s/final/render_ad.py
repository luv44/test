#!/usr/bin/env python3
"""render_ad.py: renders the whole 15 s picture (no sound) at 1080x1920, 24 fps.

 0.0-3.1  the kept droplet clip, with animated numerals and words
 2.9-5.2  the kept splash clip (best 2.3 s), zoom-blur transition into the product plate
 4.6-15   a CLEAN procedural studio plate (no sphere, no light bars) with the real bottle photo composited:
          contact shadow, fading floor reflection, rim light, one fixed exposure, camera move applied to the whole composite
 Everything in the product scenes is drawn in one camera space, so the bottle, floor and reflection cannot slide.
 The bottle is the front photograph only. Its pixels and label are never redrawn.

    python3 render_ad.py --out work/video-silent.mp4         full render
    python3 render_ad.py --stills 5.5 8 12 --dir work/stills  just those frames, as PNGs
"""
import argparse, json, math, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS, DUR = 1080, 1920, 24, 15.0
NF = int(round(DUR * FPS))
FONT = "/usr/share/fonts/opentype/inter/Inter-%s.otf"
SRC = {"drop": "work/flow-scene1-droplet.mp4", "splash": "work/flow-scene2-splash.mp4", "bottle": "work/bottle-front-final.png"}


def ss(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3 - 2 * x)


def ease_out(x):
    x = np.clip(x, 0.0, 1.0)
    return 1 - (1 - x) ** 3


# ---------------------------------------------------------------- source clips (decoded once into memory)
def decode(file, start, speed, seconds):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(start), "-i", file, "-vf", f"setpts=PTS/{speed},fps={FPS},scale={W}:{H}",
           "-frames:v", str(int(seconds * FPS)), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)


# ---------------------------------------------------------------- camera: smooth path, one for the whole product composite
def smooth_path(keys, sigma=0.55):
    t = np.arange(0, DUR + 3, 1 / 240)
    y = np.interp(t, [k[0] for k in keys], [k[1] for k in keys])
    k = np.exp(-0.5 * (np.arange(-720, 721) / 240 / sigma) ** 2); k /= k.sum()
    pad = np.concatenate([np.full(720, y[0]), y, np.full(720, y[-1])])
    return t, np.convolve(pad, k, "valid")[: len(t)]


CAM_S = smooth_path([(0, 1.14), (5.0, 1.14), (8.6, 1.01), (11.0, 1.015), (16.4, 1.06)])
CAM_Y = smooth_path([(0, 0.43), (5.0, 0.43), (8.6, 0.47), (16.4, 0.47)])
cam = lambda t: (float(np.interp(t, *CAM_S)), float(np.interp(t, *CAM_Y)) * H)
YC = 0.46 * H                       # screen row the camera aims at
BOTTLE_H, BOTTLE_BASE = 0.48 * H, 0.72 * H       # world size and base row; at camera scale 1.0 the bottle is 48% of the frame
HORIZON = 0.60


# ---------------------------------------------------------------- the real bottle, lit once, never re-exposed
def load_bottle():
    im = Image.open(SRC["bottle"]).convert("RGBA")
    arr = np.asarray(im).astype(np.float32) / 255
    rgb, a = arr[..., :3], arr[..., 3]
    h, w = a.shape
    xn = np.linspace(0, 1, w, dtype=np.float32)[None, :, None]
    yn = np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
    rgb = rgb * 0.97                                                        # one exposure for every shot
    rgb = rgb * (1 - 0.30 * np.clip(np.abs(xn - 0.46) / 0.54, 0, 1) ** 2.2)   # cylinder roll-off, key from upper left
    rgb = rgb * (1 - 0.20 * np.clip((yn - 0.86) / 0.14, 0, 1))              # the base picks up the dark floor
    a_img = Image.fromarray((a * 255).astype(np.uint8))
    edge = np.clip(a - np.asarray(a_img.filter(ImageFilter.GaussianBlur(2.6))).astype(np.float32) / 255, 0, 1) * 2.6
    edge = edge[..., None]
    cool = np.array([0.80, 0.90, 1.0], np.float32)
    rim_l = np.clip(1 - xn / 0.35, 0, 1); rim_r = np.clip((xn - 0.65) / 0.35, 0, 1)
    rim = edge * (0.8 + 1.1 * np.maximum(rim_l, rim_r))                  # stronger toward the two outer edges
    warm = np.array([1.0, 0.82, 0.58], np.float32)
    rgb_body = np.clip(rgb, 0, 1)
    rgb_rim = cool * rim * 0.38 + warm * (edge * np.clip(1 - xn / 0.2, 0, 1) * np.clip(1 - np.abs(yn - 0.33) / 0.1, 0, 1)) * 0.35
    return rgb_body, rgb_rim, a, w / h


BODY, RIM, ALPHA, ASPECT = load_bottle()


def bottle_sprite(hb, expo_body, expo_rim):
    """Resize the premultiplied bottle to hb pixels tall in ONE resample from the full-size photo."""
    rgb = np.clip(BODY * expo_body + RIM * expo_rim, 0, 1)
    rgba = np.dstack([rgb, ALPHA])
    im = Image.fromarray((rgba * 255).astype(np.uint8), "RGBA").convert("RGBa")
    wb = max(2, int(round(hb * ASPECT)))
    im = im.resize((wb, int(round(hb))), Image.LANCZOS)
    pm = np.asarray(im).astype(np.float32) / 255            # premultiplied
    return pm[..., :3], pm[..., 3]


# ---------------------------------------------------------------- the clean plate, built per frame at half resolution
HW, HH = W // 2, H // 2
GX, GY = np.meshgrid(np.arange(HW, dtype=np.float32) * 2 + 1, np.arange(HH, dtype=np.float32) * 2 + 1)


def plate(t, s, cy, f_light):
    wx = (GX - W / 2) / s + W / 2
    wy = (GY - YC) / s + cy
    u, v = wx / W, wy / H
    cool = np.array([0.78, 0.88, 1.0], np.float32)
    # wall: near-black, one big soft cool backlight behind the product
    glow = np.exp(-(((u - 0.5) / 0.45) ** 2 + ((v - 0.40) / 0.34) ** 2))
    gboost = 1 + 0.40 * float(ss((t - 12.6) / 1.6))          # backlight swells for the hero shot
    wall = 0.010 + 0.022 * np.clip(1 - np.abs(v - 0.30) / 0.6, 0, 1) + 0.16 * gboost * glow
    vm = 2 * HORIZON - v                                              # mirror image of the wall in the floor
    fglow = np.exp(-(((u - 0.5) / 0.40) ** 2 + ((vm - 0.40) / 0.34) ** 2))
    fresnel = np.clip(0.5 - 0.35 * (v - HORIZON) / 0.4, 0.18, 0.5)
    floor = 0.006 + 0.17 * gboost * fglow * fresnel
    floor = floor + 0.075 * np.exp(-(((u - 0.5) / 0.26) ** 2 + ((v - 0.725) / 0.045) ** 2))  # pool of light the bottle stands in
    haze = 0.05 * np.exp(-((v - HORIZON) / 0.010) ** 2)
    lum = np.where(v < HORIZON, wall, floor) + haze
    img = lum[..., None] * cool
    # two very soft, dim edge glows (warm left, cool right). Wide, blurred and kept to the outer 12% of the frame
    drift = 0.85 + 0.15 * math.sin(0.5 * t)
    for ux, col, k in ((0.03, np.array([1.0, 0.80, 0.55], np.float32), 0.15), (0.97, cool, 0.11)):
        streak = np.exp(-(((u - ux) / 0.035) ** 2)) * np.clip((v - 0.40) / 0.12, 0, 1) * np.clip((1.0 - v) / 0.15, 0, 1)
        img = img + streak[..., None] * col * k * drift
    # soft light sweeps across wall and floor while the bottle is revealed, and again for the hero shot
    for t0 in (5.5, 13.05):
        p = (t - t0) / 1.7
        if 0 <= p <= 1:
            d = (u - 0.22 * (v - 0.5)) - (-0.25 + 1.5 * ss(p))
            img = img + (np.exp(-(d / 0.075) ** 2) * 0.09 * np.sin(math.pi * p) ** 0.7)[..., None] * cool
    return img * f_light


def vignette():
    xx = (np.arange(W, dtype=np.float32) - W / 2) / (W / 2); yy = (np.arange(H, dtype=np.float32) - H / 2) / (H / 2)
    r = np.sqrt(xx[None, :] ** 2 * 0.8 + yy[:, None] ** 2 * 0.55)
    return (1 - 0.42 * np.clip(r - 0.35, 0, 1) ** 1.6)[..., None].astype(np.float32)


VIG = vignette()


def product_frame(t):
    s, cy = cam(t)
    f_light = 0.25 + 0.75 * ss((t - 4.8) / 1.2)           # the studio light comes up as the plate arrives
    amb = plate(t, s, cy, f_light)
    # bottle geometry on screen
    hb = BOTTLE_H * s
    bx = W / 2
    by = (BOTTLE_BASE - cy) * s + YC
    wb = hb * ASPECT
    # contact shadow, drawn into the half-res plate: wide soft ellipse + tight dark line under the base
    X, Y = GX - bx, GY - by
    sh1 = np.exp(-((X / (0.70 * wb)) ** 2 + (Y / (0.030 * H * s)) ** 2) ** 1.15)
    sh2 = np.exp(-((X / (0.52 * wb)) ** 2 + ((Y - 2) / (0.008 * H * s)) ** 2) ** 1.4)
    expo_rim = ss((t - 5.0) / 0.7)
    expo_body = ss((t - 5.2) / 1.0)
    vis = max(expo_rim, expo_body)
    amb = amb * (1 - (0.55 * sh1 + 0.40 * sh2) * vis)[..., None]
    img = np.asarray(Image.fromarray(np.clip(amb * 255, 0, 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255
    if vis > 0.001:
        rgb, a = bottle_sprite(hb, expo_body, expo_rim)
        bh, bw = a.shape
        x0, y0 = int(round(bx - bw / 2)), int(round(by - bh))
        # reflection: the bottle mirrored in the floor, dimmer, softer, fading with distance
        n = int(bh * 0.30)
        rrgb, ra = rgb[::-1][:n], a[::-1][:n]
        fade = (np.linspace(1, 0, n, dtype=np.float32) ** 2.2)[:, None]
        soft = np.asarray(Image.fromarray(np.dstack([rrgb, ra]).astype(np.float32).clip(0, 1).__mul__(255).astype(np.uint8), "RGBA").filter(ImageFilter.GaussianBlur(3.2))).astype(np.float32) / 255
        mixd = np.linspace(0.15, 1.0, n, dtype=np.float32)[:, None, None]       # sharper near the base, softer farther away
        rr = (np.dstack([rrgb, ra]) * (1 - mixd) + soft * mixd)
        rr_a = rr[..., 3] * fade * 0.34
        ry0 = y0 + bh + 2
        paste_over(img, rr[..., :3] / np.maximum(rr[..., 3:4], 1e-3), rr_a, x0, ry0)
        # a moving highlight on the glass during the two light sweeps (inside the bottle outline only)
        hl = np.zeros_like(a)
        for t0 in (5.5, 13.05):
            p = (t - t0) / 1.7
            if 0 <= p <= 1:
                xs = np.linspace(0, 1, bw, dtype=np.float32)[None, :]
                ys = np.linspace(0, 1, bh, dtype=np.float32)[:, None]
                d = (xs - 0.22 * (ys - 0.5)) - (-0.25 + 1.5 * ss(p))
                hl += np.exp(-(d / 0.11) ** 2) * 0.20 * np.sin(math.pi * p) ** 0.7
        paste_pm(img, np.clip(rgb + hl[..., None] * a[..., None] * np.array([0.9, 0.95, 1.0], np.float32), 0, 1), a, x0, y0)
    if t >= 5.4:
        small = Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8)).resize((W // 4, H // 4), Image.BILINEAR)
        b = np.asarray(small).astype(np.float32) / 255
        b = np.clip(b - 0.80, 0, 1)
        b = np.asarray(Image.fromarray((b * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255
        img = img + b * (0.22 + 0.18 * float(ss((t - 12.6) / 1.5)))
    return img


def paste_over(dst, rgb, alpha, x0, y0):
    h, w = alpha.shape
    ys, xs, ye, xe = max(0, y0), max(0, x0), min(H, y0 + h), min(W, x0 + w)
    if ye <= ys or xe <= xs:
        return
    a = alpha[ys - y0:ye - y0, xs - x0:xe - x0, None]
    dst[ys:ye, xs:xe] = dst[ys:ye, xs:xe] * (1 - a) + rgb[ys - y0:ye - y0, xs - x0:xe - x0] * a


def paste_pm(dst, pm_rgb, alpha, x0, y0):
    h, w = alpha.shape
    ys, xs, ye, xe = max(0, y0), max(0, x0), min(H, y0 + h), min(W, x0 + w)
    if ye <= ys or xe <= xs:
        return
    dst[ys:ye, xs:xe] = dst[ys:ye, xs:xe] * (1 - alpha[ys - y0:ye - y0, xs - x0:xe - x0, None]) + pm_rgb[ys - y0:ye - y0, xs - x0:xe - x0]


# ---------------------------------------------------------------- typography
class Text:
    """Per-letter staggered fade and rise, rendered from sprites made once. Premium = small, light, wide-tracked, plenty of air."""
    def __init__(self, text, weight, size, cy, x=None, align="center", tracking=0, t_in=0, t_out=99, stagger=0.035, fade=0.45, rise=18, fade_out=0.3, halo=0.75):
        font = ImageFont.truetype(FONT % weight, size)
        self.font, self.t_in, self.t_out, self.stagger, self.fade, self.rise, self.fade_out, self.halo = font, t_in, t_out, stagger, fade, rise, fade_out, halo
        adv = [font.getlength(c) + tracking for c in text]
        total = sum(adv) - tracking
        x0 = (W - total) / 2 if align == "center" else x
        self.sprites, xx = [], x0
        asc, desc = font.getmetrics()
        pad = 6
        for c, a in zip(text, adv):
            sp = Image.new("L", (int(a) + 2 * pad + 4, asc + desc + 2 * pad), 0)
            ImageDraw.Draw(sp).text((pad, pad + asc), c, font=font, fill=255, anchor="ls")
            self.sprites.append((np.asarray(sp).astype(np.float32) / 255, int(round(xx)) - pad, int(round(cy - (asc + desc) / 2 + 0)) - pad))
            xx += a
        # one soft halo for the whole line so it stays readable over bright parts of the footage
        bx0, by0 = int(x0) - 60, int(cy - size) - 40
        bw, bh = int(total) + 120, int(size * 2) + 80
        hl = Image.new("L", (bw, bh), 0); d = ImageDraw.Draw(hl); xx = x0
        for c, a in zip(text, adv):
            d.text((xx - bx0, cy - by0), c, font=font, fill=255, anchor="lm"); xx += a
        hl = np.asarray(hl.filter(ImageFilter.GaussianBlur(size * 0.45))).astype(np.float32) / 255
        self.halo_arr, self.halo_pos = np.clip(hl * 2.4, 0, 1), (bx0, by0)

    def draw(self, img, t):
        if t < self.t_in or t > self.t_out + 0.05:
            return
        out = 1 - ss((t - (self.t_out - self.fade_out)) / self.fade_out)
        env = 0.0
        for i, (sp, x0, y0) in enumerate(self.sprites):
            a_in = float(ss((t - (self.t_in + i * self.stagger)) / self.fade))
            if a_in <= 0:
                continue
            env = max(env, a_in)
            dy = int(round(self.rise * (1 - float(ease_out((t - (self.t_in + i * self.stagger)) / (self.fade * 1.3))))))
            self._blend(img, sp, x0, y0 + dy, a_in * out)
        if env > 0:
            hx, hy = self.halo_pos
            h, w = self.halo_arr.shape
            ys, xs, ye, xe = max(0, hy), max(0, hx), min(H, hy + h), min(W, hx + w)
            if ye > ys and xe > xs:
                m = self.halo_arr[ys - hy:ye - hy, xs - hx:xe - hx, None] * self.halo * env * out
                img[ys:ye, xs:xe] *= (1 - m * 0.0)  # placeholder, halo is applied before letters (see draw_all)

    def halo_pass(self, img, t):
        if t < self.t_in or t > self.t_out + 0.05:
            return
        out = 1 - ss((t - (self.t_out - self.fade_out)) / self.fade_out)
        env = float(ss((t - self.t_in) / self.fade))
        if env <= 0:
            return
        hx, hy = self.halo_pos; h, w = self.halo_arr.shape
        ys, xs, ye, xe = max(0, hy), max(0, hx), min(H, hy + h), min(W, hx + w)
        if ye > ys and xe > xs:
            m = self.halo_arr[ys - hy:ye - hy, xs - hx:xe - hx, None] * self.halo * env * out
            img[ys:ye, xs:xe] *= (1 - m * 0.55)

    @staticmethod
    def _blend(img, sp, x0, y0, a):
        h, w = sp.shape
        ys, xs, ye, xe = max(0, y0), max(0, x0), min(H, y0 + h), min(W, x0 + w)
        if ye <= ys or xe <= xs or a <= 0:
            return
        m = sp[ys - y0:ye - y0, xs - x0:xe - x0, None] * a
        img[ys:ye, xs:xe] = img[ys:ye, xs:xe] * (1 - m) + 0.97 * m


def make_cta():
    w, h = 470, 108
    sc = 3
    pill = Image.new("L", (w * sc, h * sc), 0); d = ImageDraw.Draw(pill)
    d.rounded_rectangle((0, 0, w * sc - 1, h * sc - 1), radius=h * sc // 2, fill=255)
    ring = Image.new("L", (w * sc, h * sc), 0); dr = ImageDraw.Draw(ring)
    dr.rounded_rectangle((0, 0, w * sc - 1, h * sc - 1), radius=h * sc // 2, outline=255, width=2 * sc)
    pill = np.asarray(pill.resize((w, h), Image.LANCZOS)).astype(np.float32) / 255
    ring = np.asarray(ring.resize((w, h), Image.LANCZOS)).astype(np.float32) / 255
    font = ImageFont.truetype(FONT % "Medium", 36)
    label = Image.new("L", (w, h), 0); dl = ImageDraw.Draw(label)
    tr, txt = 13, "SHOP NOW"
    total = sum(font.getlength(c) + tr for c in txt) - tr
    xx = (w - total) / 2
    for c in txt:
        dl.text((xx, h / 2 + 1), c, font=font, fill=255, anchor="lm"); xx += font.getlength(c) + tr
    return pill, ring, np.asarray(label).astype(np.float32) / 255


CTA_PILL, CTA_RING, CTA_LABEL = make_cta()


def draw_cta(img, t, t_in=13.95, cy=1468):
    p = float(ease_out((t - t_in) / 0.7))
    if p <= 0:
        return
    sc = 0.94 + 0.06 * p
    h, w = CTA_PILL.shape
    nw, nh = int(w * sc), int(h * sc)
    f = lambda a: np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((nw, nh), Image.LANCZOS)).astype(np.float32) / 255
    pill, ring, label = f(CTA_PILL), f(CTA_RING), f(CTA_LABEL)
    x0, y0 = W // 2 - nw // 2, cy - nh // 2
    # soft shadow behind, translucent glass fill, a thin white ring, and one slow shimmer crossing the button
    pad = 60
    sh = np.zeros((nh + 2 * pad, nw + 2 * pad), np.float32); sh[pad:pad + nh, pad:pad + nw] = pill
    sh = np.asarray(Image.fromarray((sh * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(24))).astype(np.float32) / 255
    ys, xs = y0 - pad, x0 - pad
    img[ys:ys + sh.shape[0], xs:xs + sh.shape[1]] *= (1 - 0.55 * sh * p)[..., None]
    reg = img[y0:y0 + nh, x0:x0 + nw]
    xsn = np.linspace(0, 1, nw, dtype=np.float32)[None, :]
    shimmer = np.exp(-(((xsn - (-0.3 + 1.6 * ss((t - 14.1) / 0.9))) / 0.12) ** 2)) * 0.28 * (t > 14.1)
    reg[:] = reg * (1 - 0.65 * pill[..., None] * p)      # dark glass behind the label so the floor reflection never shows through
    fill = pill * (0.10 + shimmer)
    reg[:] = reg * (1 - fill[..., None]) + fill[..., None] * 1.0
    a = np.clip(ring * 0.95 + label * 0.98, 0, 1) * p
    reg[:] = reg * (1 - a[..., None]) + a[..., None] * 0.97


def hairline(img, t, cx, y, length, t_in, t_out, a=0.7):
    p = float(ease_out((t - t_in) / 0.6)) * (1 - float(ss((t - (t_out - 0.3)) / 0.3)))
    if p <= 0:
        return
    L = int(length * float(ease_out((t - t_in) / 0.6)))
    x0 = cx - L // 2
    img[y:y + 2, x0:x0 + L] = img[y:y + 2, x0:x0 + L] * (1 - a * p) + a * p


SH = 1.35          # product scenes run on their own clock: tp = t + SH (the reveal arrives 1.35 s earlier than in v2)
TEXTS = [
    # problem (0-3 s)
    Text("Excess", "Light", 104, 380, x=92, align="left", tracking=-2, t_in=0.05, t_out=2.65, stagger=0.05, fade=0.5, rise=24),
    Text("oil?", "Light", 104, 498, x=92, align="left", tracking=-2, t_in=0.30, t_out=2.65, stagger=0.05, fade=0.5, rise=24),
    Text("Uneven", "Light", 104, 700, x=92, align="left", tracking=-2, t_in=1.13, t_out=2.65, stagger=0.04, fade=0.5, rise=24),
    Text("skin", "Light", 104, 818, x=92, align="left", tracking=-2, t_in=1.30, t_out=2.65, stagger=0.04, fade=0.5, rise=24),
    Text("texture?", "Light", 104, 936, x=92, align="left", tracking=-2, t_in=1.50, t_out=2.65, stagger=0.04, fade=0.5, rise=24),
    # product + ingredients
    Text("NIACINAMIDE 10% + ZINC 1%", "Medium", 34, 318, tracking=11, t_in=4.30, t_out=7.25, stagger=0.02, fade=0.55, rise=14),
    # benefits
    Text("HELPS CONTROL EXCESS OIL", "Medium", 34, 318, tracking=11, t_in=7.55, t_out=9.50, stagger=0.02, fade=0.55, rise=14),
    Text("IMPROVES THE APPEARANCE", "Medium", 34, 300, tracking=11, t_in=9.35, t_out=11.55, stagger=0.02, fade=0.55, rise=14),
    Text("OF SKIN TEXTURE", "Medium", 34, 352, tracking=11, t_in=9.75, t_out=11.55, stagger=0.03, fade=0.55, rise=14),
    # close
    Text("TARGETED SKINCARE.", "Medium", 34, 300, tracking=11, t_in=11.75, t_out=99, stagger=0.028, fade=0.55, rise=14),
    Text("SIMPLE SCIENCE.", "Medium", 34, 352, tracking=11, t_in=13.05, t_out=99, stagger=0.04, fade=0.55, rise=14),
]


# ---------------------------------------------------------------- transitions
def zoom_blur(img, amount, n=7):
    if amount <= 0.001:
        return img
    im = Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))
    acc = np.zeros_like(img)
    for k in range(n):
        s = 1 + amount * k / (n - 1)
        cw, ch = W / s, H / s
        acc += np.asarray(im.resize((W, H), Image.BILINEAR, box=((W - cw) / 2, (H - ch) / 2, (W + cw) / 2, (H + ch) / 2))).astype(np.float32) / 255
    return acc / n


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="work/video-silent.mp4")
    ap.add_argument("--stills", type=float, nargs="*")
    ap.add_argument("--dir", default="work/stills")
    a = ap.parse_args()
    drop = decode(SRC["drop"], 0, 2.0, 3.2)
    splash = decode(SRC["splash"], 1.15, 1.0, 2.4)
    rng = np.random.default_rng(3)

    def frame(i):
        t = i / FPS
        T1, T2 = 3.2, 3.85          # transition into the product plate
        if t < 2.9:
            img = drop[min(i, len(drop) - 1)].astype(np.float32) / 255
        elif t < 3.1:
            p = float(ss((t - 2.9) / 0.2))
            img = drop[min(i, len(drop) - 1)].astype(np.float32) / 255 * (1 - p) + splash[min(int(round((t - 2.9) * FPS)), len(splash) - 1)].astype(np.float32) / 255 * p
        else:
            sp = splash[min(int(round((t - 2.9) * FPS)), len(splash) - 1)].astype(np.float32) / 255
            if t < T1:
                img = sp
            else:
                p = float(ss((t - T1) / (T2 - T1)))
                img = zoom_blur(sp, 0.16 * p ** 1.3) * (1 - 0.55 * p)
                img = img * (1 - p) + product_frame(t + SH) * p if p < 1 else product_frame(t + SH)
        if t >= T2:
            img = img * VIG
        elif t >= T1:
            img = img * (VIG * float(ss((t - T1) / (T2 - T1))) + (1 - float(ss((t - T1) / (T2 - T1)))))
        # text: halos first, then letters, so letters are never darkened
        for tx in TEXTS:
            tx.halo_pass(img, t)
        for tx in TEXTS:
            tx.draw(img, t)
        hairline(img, t, W // 2, 372, 120, 4.5, 7.25)
        hairline(img, t, W // 2, 404, 120, 7.7, 11.5)
        draw_cta(img, t)
        img = img + (rng.standard_normal((H, W, 1)).astype(np.float32) * 0.008)       # fine film grain over everything
        return np.clip(img * 255 + 0.5, 0, 255).astype(np.uint8)

    if a.stills:
        import os
        os.makedirs(a.dir, exist_ok=True)
        for t in a.stills:
            Image.fromarray(frame(int(round(t * FPS)))).save(f"{a.dir}/f_{t:05.2f}.png")
        return
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                            "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-pix_fmt", "yuv420p", a.out], stdin=subprocess.PIPE)
    for i in range(NF):
        enc.stdin.write(frame(i).tobytes())
        if i % 48 == 0:
            print("frame", i, flush=True)
    enc.stdin.close(); enc.wait()
    print("wrote", a.out, NF, "frames")


if __name__ == "__main__":
    main()
