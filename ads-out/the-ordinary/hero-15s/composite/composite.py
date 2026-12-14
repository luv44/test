#!/usr/bin/env python3
"""composite.py: put the REAL product cutout over a bottle-free Flow plate. FFmpeg reads and writes, Python/numpy composites.

    python3 composite.py --plate scene3-plate.mp4 --config scene3.json --out scene3-final.mp4

The bottle is your photograph's pixels, never generated, so shape, cap, label and text stay exact. The plate carries the
black studio, the serum pool, the floor and the light. The plate must be LOCKED OFF (no camera move): all camera movement
is added here to the finished composite, so the product and the scene cannot slide against each other.

config JSON (all times in seconds, positions as fractions of the frame):
{
  "bottles": [ {"file": "bottle-angled.png", "t_in": 0.6, "t_out": 4.0, "fade_in": 1.2, "fade_out": 0.0} ],
  "height_frac": 0.46,            bottle height as a share of frame height
  "anchor": [0.42, 0.80],         x centre and y of the bottle's base
  "sweep": {"t0": 1.0, "t1": 3.0, "width": 0.14, "strength": 0.5},     light strip crossing the bottle (optional)
  "reflection": {"opacity": 0.30, "fade_frac": 0.55},                  mirror image in the floor (optional)
  "shadow": {"opacity": 0.55, "blur": 22},                             soft contact shadow (optional)
  "tone": {"gamma": 1.0, "gain": 0.95},                                match a bright studio photo to the dark scene (optional)
  "shade": {"edge": 0.35, "centre": 0.45},                             darken toward the sides so a flat photo reads as rounded (optional)
  "rim": {"strength": 0.5, "width": 3.0},                              warm rim on the left edge, cool rim on the right (optional)
  "camera": [ {"t": 0, "scale": 1.10, "dx": 0.0, "dy": -0.05}, {"t": 4, "scale": 1.0, "dx": 0.0, "dy": 0.0} ]   whole-frame move (optional)
}
Two overlapping entries in "bottles" make a short dissolve between two real photographs (front and angled).
A flat cutout cannot truly rotate, so do not fake an orbit: dissolve between the two real photos instead.
"""
import argparse, json, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter


def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate,nb_frames:format=duration",
                          "-of", "json", path], capture_output=True, text=True, check=True).stdout
    j = json.loads(out)
    s = j["streams"][0]
    n, d = s["r_frame_rate"].split("/")
    return int(s["width"]), int(s["height"]), float(n) / float(d), float(j["format"]["duration"])


def ease(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


def ramp(t, a, b):
    return 0.0 if b <= a else ease((t - a) / (b - a))


def prepare(path, frame_h, height_frac):
    im = Image.open(path).convert("RGBA")
    th = int(frame_h * height_frac)
    return im.resize((max(1, round(im.width * th / im.height)), th), Image.LANCZOS)


def cam_at(keys, t):
    if not keys:
        return 1.0, 0.0, 0.0
    keys = sorted(keys, key=lambda k: k["t"])
    if t <= keys[0]["t"]:
        k = keys[0]; return k.get("scale", 1), k.get("dx", 0), k.get("dy", 0)
    for a, b in zip(keys, keys[1:]):
        if t <= b["t"]:
            u = ease((t - a["t"]) / max(1e-6, b["t"] - a["t"]))
            return tuple(a.get(k, d) + (b.get(k, d) - a.get(k, d)) * u for k, d in (("scale", 1), ("dx", 0), ("dy", 0)))
    k = keys[-1]; return k.get("scale", 1), k.get("dx", 0), k.get("dy", 0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--plate", required=True)
    ap.add_argument("--config", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--ss", type=float, default=0.0, help="start this many seconds into the plate")
    ap.add_argument("--dur", type=float, help="use only this many seconds of the plate")
    ap.add_argument("--crf", type=int, default=14)
    a = ap.parse_args()
    cfg = json.load(open(a.config))
    W, H, fps, dur = probe(a.plate)
    tone = cfg.get("tone", {})
    bottles = []
    for b in cfg["bottles"]:
        im = prepare(b["file"], H, cfg.get("height_frac", 0.46))
        arr = np.asarray(im).astype(np.float32) / 255.0
        rgb = np.clip((arr[..., :3] ** (1.0 / tone.get("gamma", 1.0))) * tone.get("gain", 1.0), 0, 1)
        bh_, bw_ = rgb.shape[:2]
        xs_ = np.linspace(0, 1, bw_, dtype=np.float32)
        if cfg.get("shade"):
            sd = cfg["shade"]
            prof = 1.0 - sd.get("edge", 0.35) * np.clip(np.abs(xs_ - sd.get("centre", 0.45)) / 0.55, 0, 1) ** 2
            rgb = rgb * prof[None, :, None]
        if cfg.get("rim"):
            rm = cfg["rim"]
            a_img = Image.fromarray((arr[..., 3] * 255).astype(np.uint8))
            inner = np.asarray(a_img.filter(ImageFilter.GaussianBlur(rm.get("width", 3.0)))).astype(np.float32) / 255
            edge = np.clip(arr[..., 3] - inner, 0, 1) * 2.2
            warm = np.array([1.0, 0.84, 0.62], np.float32); cool = np.array([0.82, 0.92, 1.0], np.float32)
            mix = np.clip((xs_ - 0.25) / 0.5, 0, 1)[None, :, None]
            rgb = np.clip(rgb + edge[..., None] * (warm * (1 - mix) + cool * mix) * rm.get("strength", 0.5), 0, 1)
        bottles.append((b, rgb, arr[..., 3]))
    ax, ay = cfg.get("anchor", [0.5, 0.8])
    seek = (["-ss", str(a.ss)] if a.ss else []) + (["-t", str(a.dur)] if a.dur else [])
    rd = subprocess.Popen(["ffmpeg", "-v", "error", *seek, "-i", a.plate, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    wr = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-",
                           "-an", "-c:v", "libx264", "-crf", str(a.crf), "-pix_fmt", "yuv420p", "-movflags", "+faststart", a.out], stdin=subprocess.PIPE)
    size, i = W * H * 3, 0
    sw, refl, sh = cfg.get("sweep"), cfg.get("reflection"), cfg.get("shadow")
    while True:
        buf = rd.stdout.read(size)
        if len(buf) < size:
            break
        t = i / fps
        frame = np.frombuffer(buf, np.uint8).reshape(H, W, 3).astype(np.float32) / 255.0
        for b, rgb, al in bottles:
            env = ramp(t, b["t_in"], b["t_in"] + b.get("fade_in", 0.8))
            if b.get("t_out") is not None:
                env *= 1.0 - ramp(t, b["t_out"] - b.get("fade_out", 0.0), b["t_out"]) if b.get("fade_out", 0) > 0 else (1.0 if t < b["t_out"] else 0.0)
            if env <= 0.001:
                continue
            bh, bw = rgb.shape[:2]
            x0, y0 = int(ax * W - bw / 2), int(ay * H - bh)
            def paste(layer_rgb, layer_a, y, opacity):
                nonlocal frame
                ys, xs = max(0, y), max(0, x0)
                ye, xe = min(H, y + layer_rgb.shape[0]), min(W, x0 + bw)
                if ye <= ys or xe <= xs:
                    return
                sub = layer_rgb[ys - y:ye - y, xs - x0:xe - x0]
                aa = (layer_a[ys - y:ye - y, xs - x0:xe - x0] * opacity)[..., None]
                frame[ys:ye, xs:xe] = frame[ys:ye, xs:xe] * (1 - aa) + sub * aa
            if sh:   # contact shadow: a soft dark ellipse at the base
                m = Image.new("L", (bw + 160, 120), 0)
                from PIL import ImageDraw
                ImageDraw.Draw(m).ellipse((60, 40, bw + 100, 80), fill=255)
                m = np.asarray(m.filter(ImageFilter.GaussianBlur(sh.get("blur", 22)))).astype(np.float32) / 255
                sy, sx = int(ay * H) - 60, x0 - 80
                ys, xs, ye, xe = max(0, sy), max(0, sx), min(H, sy + m.shape[0]), min(W, sx + m.shape[1])
                if ye > ys and xe > xs:
                    mm = m[ys - sy:ye - sy, xs - sx:xe - sx][..., None] * sh.get("opacity", 0.55) * env
                    frame[ys:ye, xs:xe] *= (1 - mm)
            if refl:  # mirror image below the base, fading out
                fr = int(bh * refl.get("fade_frac", 0.55))
                flip, fa = rgb[::-1][:fr], al[::-1][:fr] * np.linspace(1, 0, fr, dtype=np.float32)[:, None]
                paste(flip, fa, y0 + bh + 4, refl.get("opacity", 0.3) * env)
            lit = rgb
            if sw and sw["t0"] <= t <= sw["t1"]:
                u = (t - sw["t0"]) / (sw["t1"] - sw["t0"])
                cx = -sw["width"] + u * (1 + 2 * sw["width"])
                xsn = (np.arange(bw, dtype=np.float32) / bw)
                band = np.exp(-(((xsn - cx) / sw["width"]) ** 2))[None, :, None] * sw.get("strength", 0.5)
                lit = np.clip(rgb + band * (0.35 + 0.65 * rgb.mean(axis=2, keepdims=True)), 0, 1)
            paste(lit, al, y0, env)
        s, dx, dy = cam_at(cfg.get("camera"), t)
        if abs(s - 1) > 1e-4 or dx or dy:
            im = Image.fromarray((frame * 255).astype(np.uint8))
            cw, ch = W / s, H / s
            left = (W - cw) / 2 - dx * W
            top = (H - ch) / 2 - dy * H
            left, top = min(max(left, 0), W - cw), min(max(top, 0), H - ch)
            im = im.resize((W, H), Image.LANCZOS, box=(left, top, left + cw, top + ch))
            out = np.asarray(im)
        else:
            out = (frame * 255).astype(np.uint8)
        wr.stdin.write(out.tobytes())
        i += 1
    wr.stdin.close(); rd.stdout.close(); wr.wait(); rd.wait()
    print(f"Wrote {a.out}: {i} frames, {i / fps:.2f} s, {W}x{H} at {fps:g} fps")


if __name__ == "__main__":
    main()
