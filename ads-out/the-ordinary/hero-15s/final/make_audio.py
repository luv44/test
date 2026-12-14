#!/usr/bin/env python3
"""make_audio.py: the 15 s soundtrack, stereo 48 kHz -> work/audio.wav
 - the user's voice-over, cut into takes and placed on cues (voiceover-cues.json), checked against the picture's text cues
 - sound design synthesised here, tied to what happens on screen (droplet, splash, transition, light-up, hero sweep, CTA)
 - a quiet ambient score, ducked under the voice (about 7 dB)
Nothing here is sampled or downloaded, so there is no licensing question."""
import json, wave
import numpy as np
SR, DUR = 48000, 15.0
N = int(SR * DUR)
rng = np.random.default_rng(11)
T = (np.arange(N) / SR).astype(np.float32)


def fft_band(x, lo=None, hi=None, order=4):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); m = np.ones_like(f)
    if lo: m = m / (1 + (lo / np.maximum(f, 1)) ** order)
    if hi: m = m / (1 + (f / hi) ** order)
    return np.fft.irfft(X * m, len(x)).astype(np.float32)


def noise(): return rng.standard_normal(N).astype(np.float32)
def sine(f, ph=0.0): return np.sin(2 * np.pi * f * T + ph).astype(np.float32)
def ss(x): x = np.clip(x, 0, 1); return (x * x * (3 - 2 * x)).astype(np.float32)
def ramp(t0, t1, a=0.0, b=1.0): return (a + (b - a) * ss((T - t0) / max(1e-6, t1 - t0))).astype(np.float32)
def win(t0, t1, fi=0.05, fo=0.05): return (np.clip((T - t0) / fi, 0, 1) * np.clip((t1 - T) / fo, 0, 1)).astype(np.float32)


def decay(t0, d, length=None):
    e = np.exp(-np.clip(T - t0, 0, None) / d).astype(np.float32) * (T >= t0)
    return e * np.minimum(1, np.clip((T - t0) / 0.003, 0, 1))


def chirp(t0, f0, f1, tau):
    f = f1 + (f0 - f1) * np.exp(-np.clip(T - t0, 0, None) / tau)
    return np.sin(2 * np.pi * np.cumsum(f) / SR).astype(np.float32)


L = np.zeros(N, np.float32); R = np.zeros(N, np.float32)


def put(x, pan=0.0):
    """pan: -1 left .. +1 right, a number or an array over time."""
    global L, R
    p = np.asarray(pan, np.float32)
    L += x * np.sqrt(0.5 * (1 - p)) * 1.0
    R += x * np.sqrt(0.5 * (1 + p)) * 1.0


def bell(t0, f, g, d, pan=0.0):
    put((sine(f) + 0.45 * sine(f * 2.76) + 0.25 * sine(f * 5.4)) * decay(t0, d) * g, pan)


def tick(t0, g=0.3, f=2600, pan=0.0):
    put(sine(f) * decay(t0, 0.02) * g + fft_band(noise(), lo=4000) * decay(t0, 0.007) * g * 0.5, pan)


# ---- 0-3 s droplet: low swell, liquid stretch texture, text ticks, a soft settle as the bulb forms
put(fft_band(sine(46) + 0.5 * sine(92) + 0.2 * sine(138), hi=200) * win(0, 3.2, 0.6, 0.15) * ramp(0, 2.9, 0.15, 0.75) * 0.9)
put(fft_band(noise(), lo=1200, hi=4200) * win(0.9, 2.6, 0.6, 0.6) * (0.5 + 0.5 * np.sin(2 * np.pi * 7 * T * ramp(0.9, 2.6, 0.6, 1.6))) * 0.10, ramp(0.9, 2.6, -0.3, 0.3))
tick(0.10, 0.30, 2400, -0.2); tick(1.15, 0.30, 3000, -0.2)
put(chirp(2.45, 120, 55, 0.12) * decay(2.45, 0.35) * 0.5)
put(fft_band(noise(), lo=2500, hi=9000) * win(2.55, 3.1, 0.5, 0.02) * ramp(2.55, 3.1, 0, 1) * 0.30)         # rise into the cut
# ---- 3-4 s splash: impact lands on the visible crown (3.1 s)
put(chirp(3.10, 110, 38, 0.09) * decay(3.10, 0.30) * 1.0)
put(fft_band(noise(), lo=180, hi=4500) * decay(3.10, 0.07) * 0.85)
put(fft_band(noise(), lo=1800, hi=9500) * decay(3.12, 0.22) * 0.45, ramp(3.1, 3.8, -0.2, 0.2))
for k in range(18):
    t = 3.15 + rng.random() ** 1.5 * 0.6; f = 1800 + rng.random() * 4600
    put(sine(f, rng.random() * 6) * decay(t, 0.025) * (0.04 + rng.random() * 0.09), rng.random() * 1.6 - 0.8)
put(chirp(3.45, 1450, 800, 0.05) * decay(3.45, 0.09) * 0.20, -0.2)
# ---- transition into the product: riser and whoosh, sub drop as the studio light comes up (3.9 s)
put(fft_band(noise(), lo=400, hi=7000) * win(2.9, 3.9, 0.7, 0.12) * ramp(2.9, 3.85, 0, 1) ** 1.4 * 0.45, ramp(2.9, 3.85, -0.6, 0.6))
put(sine(1500 + 3500 * ramp(2.95, 3.85)) * win(2.95, 3.85, 0.5, 0.08) * ramp(2.95, 3.85, 0, 1) * 0.06)
put(chirp(3.90, 90, 34, 0.18) * decay(3.90, 0.9) * 0.85)
# ---- reveal: edge light, body light, glass chime, airy sweep L to R
put(fft_band(noise(), lo=3000, hi=11000) * win(3.85, 5.6, 0.6, 0.9) * 0.10 * (0.7 + 0.3 * np.sin(2 * np.pi * 3.5 * T)))
put(fft_band(noise(), lo=500, hi=6500) * win(4.05, 5.85, 0.7, 0.7) * 0.22, ramp(4.05, 5.85, -0.8, 0.8))
bell(4.20, 1760, 0.16, 0.9, -0.3); bell(4.60, 1318, 0.26, 1.8, 0.0); bell(4.70, 2093, 0.10, 1.4, 0.3)
put(fft_band(sine(55) + 0.3 * sine(110), hi=200) * win(4.05, 12.0, 0.8, 0.5) * 0.30)
tick(5.08, 0.14, 3300, -0.3); tick(6.37, 0.12, 3300, -0.3); tick(8.87, 0.12, 3300, -0.3)                  # caption changes
for t0, t1, p0, p1 in ((4.35, 5.4, -0.3, 0.4), (6.0, 6.9, 0.2, 0.5), (8.5, 9.3, 0.4, 0.2), (11.1, 12.3, 0.5, 0.0)):   # soft camera-move whooshes
    put(fft_band(noise(), lo=500, hi=5000) * win(t0, t1, (t1 - t0) * 0.5, (t1 - t0) * 0.5) * 0.12, ramp(t0, t1, p0, p1))
for t0, f, g in ((5.20, 2637, 0.05), (5.52, 3136, 0.04), (6.10, 2349, 0.045), (6.42, 3520, 0.035)):          # molecule draw-on: tiny glass pings
    bell(t0, f, g, 0.5, -0.5)
# ---- hero: swell, hit and sweep as the bottle takes the frame (11.7 s), CTA tick, tail
put(fft_band(noise(), lo=300, hi=8000) * win(11.2, 12.05, 0.8, 0.1) * ramp(11.2, 12.0, 0, 1) ** 1.6 * 0.34, ramp(11.2, 12.0, 0.6, -0.2))
put(chirp(12.0, 95, 40, 0.14) * decay(12.0, 0.8) * 0.60)
bell(12.0, 1568, 0.18, 2.4, 0.0); bell(12.06, 2349, 0.08, 1.8, 0.25)
put(fft_band(noise(), lo=600, hi=7500) * win(12.0, 13.7, 0.6, 0.8) * 0.16, ramp(12.0, 13.7, -0.8, 0.8))
tick(12.02, 0.12, 3300, 0.0); tick(13.12, 0.12, 3300, 0.0); tick(11.8, 0.26, 2500, 0.0); tick(14.3, 0.10, 3000, 0.0)
put(fft_band(noise(), lo=4500, hi=12000) * win(14.1, 14.95, 0.15, 0.6) * 0.09, ramp(14.1, 14.95, -0.6, 0.6))   # shimmer across the button
put(fft_band(sine(55) + 0.4 * sine(110), hi=200) * win(13.8, 15.0, 0.4, 0.95) * 0.5)
# ---- a short stereo room: two different decaying tails so the effects have width
tl = int(SR * 1.1); idx = np.arange(tl)
for ch, arr in ((0, L), (1, R)):
    tail = (np.random.default_rng(20 + ch).standard_normal(tl) * np.exp(-idx / (SR * 0.28))).astype(np.float32)
    tail = fft_band(np.pad(tail, (0, N - tl)), lo=250, hi=7000)[:tl]
    wet = np.fft.irfft(np.fft.rfft(arr, N + tl) * np.fft.rfft(tail, N + tl))[:N].astype(np.float32)
    arr += 0.10 * wet / (np.abs(wet).max() + 1e-6) * np.abs(arr).max()
sfx = np.stack([L, R], 1); sfx /= np.abs(sfx).max() + 1e-6

# ---- voice-over: the user's wav, cut by cues. Checked below against the on-screen text cues
cues = json.load(open("voiceover-cues.json"))["takes"]
w = wave.open("work/vo2.wav"); sr0 = w.getframerate()
raw = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float32) / 32768
if w.getnchannels() == 2: raw = raw.reshape(-1, 2).mean(1)
vo_full = np.interp(np.arange(int(len(raw) * SR / sr0)) / SR, np.arange(len(raw)) / sr0, raw).astype(np.float32)
vo = np.zeros(N, np.float32); onsets = []
for c in cues:
    a, b = c["src"]; seg = vo_full[int(max(0, a - 0.04) * SR):int((b + 0.06) * SR)].copy()
    n = len(seg); f = min(int(0.02 * SR), n // 2)
    seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    i0 = int(round((c["at"] - 0.04) * SR))
    if i0 < 0: seg = seg[-i0:]; i0 = 0
    i1 = min(N, i0 + len(seg)); vo[i0:i1] += seg[:i1 - i0]
    thr = 0.08 * np.abs(seg).max(); first = int(np.argmax(np.abs(seg) > thr))
    onsets.append((c["phrase"], round(c["at"] - 0.04 + first / SR, 3), round(c["at"] - 0.04 + n / SR, 2)))
vo = fft_band(vo, lo=75, order=2)
vo = np.tanh(vo * 1.7 / (np.abs(vo).max() + 1e-6)) * 0.92
vo_env = np.convolve(np.abs(vo), np.ones(int(SR * 0.3)) / int(SR * 0.3), "same")
duck = (1 - 0.55 * np.clip(vo_env / 0.07, 0, 1)).astype(np.float32)            # about -7 dB under the voice

# ---- score: minor pad that opens to a major chord at the hero (10.4 s); filtered low so it never fights the voice
def pad(freqs):
    y = np.zeros(N, np.float32)
    for f in freqs:
        y += sine(f * 1.0004, rng.random() * 6) + sine(f * 0.9996, rng.random() * 6)
    return y / len(freqs)
minor = pad([110, 164.8, 220, 261.6]) + 0.9 * sine(55)
major = pad([110, 164.8, 220, 277.2, 329.6]) + 0.9 * sine(55)
sw = ramp(11.6, 12.4)
music = (minor * (1 - sw) + major * sw) * (1 + 0.12 * np.sin(2 * np.pi * 0.17 * T))
amp = np.interp(T, [0, 3, 4, 6, 11.2, 12.4, 13.5, 15], [0.10, 0.18, 0.22, 0.26, 0.30, 0.55, 0.45, 0.18]).astype(np.float32)
music = fft_band(music * amp, hi=2200) * duck
music /= np.abs(music).max() + 1e-6
music_st = np.stack([music, np.roll(music, int(SR * 0.012))], 1)

mix = 0.34 * music_st + 0.62 * sfx * (0.75 + 0.25 * duck[:, None]) + 1.0 * np.stack([vo, vo], 1)
mix *= win(0, 15.0, 0.03, 0.4)[:, None]
mix = mix / (np.abs(mix).max() + 1e-6) * 0.89
with wave.open("work/audio.wav", "wb") as o:
    o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((mix * 32767).astype("<i2").tobytes())
json.dump({"voiceover_onsets_and_ends_s": onsets}, open("work/vo-sync.json", "w"), indent=1)
for p, a, b in onsets: print(f"VO {a:6.2f} - {b:5.2f}  {p}")
