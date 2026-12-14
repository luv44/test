#!/usr/bin/env python3
"""make_audio.py: build the 15 s soundtrack: the user's voice-over placed on cues, synthesised sound effects, and a
synthesised ambient score (generated here, so no licensing question). Writes work/audio.wav (48 kHz stereo)."""
import json, wave, sys
import numpy as np
SR, DUR = 48000, 15.0
N = int(SR * DUR)
rng = np.random.default_rng(7)
T = np.arange(N) / SR


def env_exp(t0, length, decay):
    e = np.zeros(N, np.float32); i0 = int(t0 * SR); n = min(int(length * SR), N - i0)
    if n > 0:
        tt = np.arange(n) / SR; e[i0:i0 + n] = np.exp(-tt / decay) * np.minimum(1, tt / 0.002)
    return e


def fft_band(x, lo=None, hi=None):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); m = np.ones_like(f)
    if lo: m *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4)
    if hi: m *= 1 / (1 + (f / hi) ** 4)
    return np.fft.irfft(X * m, len(x)).astype(np.float32)


def noise(): return rng.standard_normal(N).astype(np.float32)


def sine(freq, t0=0, ph=0): return np.sin(2 * np.pi * freq * T + ph).astype(np.float32)


def ramp(t0, t1, a=0.0, b=1.0):
    r = np.clip((T - t0) / max(1e-6, t1 - t0), 0, 1); r = r * r * (3 - 2 * r)
    return (a + (b - a) * r).astype(np.float32)


def window(t0, t1, fi=0.05, fo=0.05):
    return (np.clip((T - t0) / fi, 0, 1) * np.clip((t1 - T) / fo, 0, 1)).astype(np.float32)


def at(t, x, g=1.0):
    return x * g


sfx = np.zeros(N, np.float32)
# scene 1: sub swell, two ticks, riser
sfx += fft_band(sine(46) + 0.5 * sine(92), hi=140) * window(0, 3.2, 0.5, 0.2) * ramp(0, 2.8, 0.15, 0.7) * 0.8
for t in (0.80, 1.80):
    sfx += sine(2400) * env_exp(t, 0.12, 0.018) * 0.35 + fft_band(noise(), lo=3000) * env_exp(t, 0.05, 0.008) * 0.2
sfx += (fft_band(noise(), lo=2500, hi=9000) * 0.5 + sine(1800 + 2600 * ramp(2.5, 3.0)) * 0.12) * window(2.5, 3.0, 0.4, 0.02) * ramp(2.5, 3.0, 0, 1) * 0.55
# scene 2: impact (3.0)
fr = 40 + 70 * np.exp(-(T - 3.0).clip(0) / 0.08); ph = 2 * np.pi * np.cumsum(fr) / SR
sfx += np.sin(ph).astype(np.float32) * env_exp(3.0, 0.9, 0.22) * 1.0
sfx += fft_band(noise(), lo=200, hi=5000) * env_exp(3.0, 0.5, 0.09) * 0.9
sfx += fft_band(noise(), lo=1500, hi=9000) * env_exp(3.02, 0.6, 0.16) * 0.5            # wet splash
for _ in range(26):                                                                       # droplet scatter 3.1-3.6
    t = 3.1 + rng.random() * 0.5; f = 1800 + rng.random() * 4200
    sfx += sine(f, ph=rng.random() * 6) * env_exp(t, 0.12, 0.02) * (0.05 + rng.random() * 0.1)
fr2 = 1500 - 700 * (1 - np.exp(-(T - 3.9).clip(0) / 0.05)); ph2 = 2 * np.pi * np.cumsum(fr2) / SR
sfx += np.sin(ph2).astype(np.float32) * env_exp(3.9, 0.4, 0.09) * 0.28                   # satellite plink
shim = fft_band(noise(), lo=2500, hi=8000) * (0.6 + 0.4 * np.sin(2 * np.pi * 5.5 * T)) * window(4.0, 6.6, 0.4, 1.2)
sfx += shim * ramp(4.0, 6.6, 0.35, 0.0) * 0.5
# whoosh into the reveal 6.5 - 7.4, chime at 7.4
wh = fft_band(noise(), lo=300, hi=6000)
sfx += wh * window(6.4, 7.5, 0.7, 0.25) * ramp(6.4, 7.4, 0.0, 1.0) * 0.55
for f, g, d in ((1318, 0.5, 1.6), (1976, 0.3, 1.3), (2637, 0.18, 1.0), (3520, 0.1, 0.8)):
    sfx += sine(f) * env_exp(7.4, 3.0, d) * g * 0.6
sfx += fft_band(noise(), lo=4000, hi=11000) * (0.7 + 0.3 * np.sin(2 * np.pi * 3 * T)) * window(8.0, 9.6, 0.6, 0.8) * 0.12
# scene 4
sfx += sine(2200) * env_exp(11.2, 0.5, 0.09) * 0.22 + sine(3300) * env_exp(11.2, 0.4, 0.06) * 0.1
sfx += sine(2400) * env_exp(13.4, 0.12, 0.018) * 0.3 + fft_band(noise(), lo=3000) * env_exp(13.4, 0.05, 0.008) * 0.15
sfx += fft_band(sine(55) + 0.4 * sine(110), hi=200) * window(14.0, 15.0, 0.3, 0.9) * 0.5
# small room: convolve with a decaying noise tail
tail = (rng.standard_normal(int(SR * 0.9)) * np.exp(-np.arange(int(SR * 0.9)) / (SR * 0.22))).astype(np.float32)
wet = np.fft.irfft(np.fft.rfft(sfx, N + len(tail)) * np.fft.rfft(tail, N + len(tail)))[:N].astype(np.float32)
sfx = sfx + 0.07 * wet / (np.abs(wet).max() + 1e-6) * np.abs(sfx).max()
sfx /= np.abs(sfx).max() + 1e-6

# voice-over
cues = json.load(open("voiceover-cues.json"))["takes"]
w = wave.open("work/voiceover.wav"); sr0 = w.getframerate()
raw = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float32) / 32768
if w.getnchannels() == 2: raw = raw.reshape(-1, 2).mean(1)
x_new = np.arange(int(len(raw) * SR / sr0)) / SR; x_old = np.arange(len(raw)) / sr0
vo_full = np.interp(x_new, x_old, raw).astype(np.float32)
vo = np.zeros(N, np.float32)
for c in cues:
    a, b = c["src"]; seg = vo_full[int(max(0, a - 0.04) * SR):int((b + 0.06) * SR)].copy()
    n = len(seg); f = min(int(0.02 * SR), n // 2)
    seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    i0 = int(c["at"] * SR); i1 = min(N, i0 + n); vo[i0:i1] += seg[:i1 - i0]
vo = fft_band(vo, lo=70)
vo = np.tanh(vo * 1.6 / (np.abs(vo).max() + 1e-6)) * 0.9          # gentle limiter so takes sit evenly
vo_env = np.convolve(np.abs(vo), np.ones(int(SR * 0.25)) / int(SR * 0.25), "same"); duck = 1 - 0.5 * np.clip(vo_env / 0.08, 0, 1)

# ambient score: minor pad, swell at the reveal, resolves to a major chord at 11.0
def pad(freqs, detune=0.4):
    y = np.zeros(N, np.float32)
    for f in freqs:
        y += sine(f * (1 + detune / 1000), ph=rng.random() * 6) + sine(f * (1 - detune / 1000), ph=rng.random() * 6)
    return y / len(freqs)
minor = pad([110, 164.8, 220, 261.6]) + 0.8 * sine(55); major = pad([110, 164.8, 220, 277.2, 329.6]) + 0.8 * sine(55)
sw = ramp(11.0, 11.4)
music = (minor * (1 - sw) + major * sw) * (1 + 0.15 * np.sin(2 * np.pi * 0.2 * T))
amp = ramp(0, 3, 0.12, 0.18) * (1 - ramp(3, 3.01)) + ramp(3.0, 7.4, 0.18, 0.28) * ramp(3, 3.01) * (1 - ramp(7.4, 7.41))
amp = np.where(T < 7.4, np.interp(T, [0, 3, 7.4], [0.10, 0.16, 0.30]), np.interp(T, [7.4, 9.6, 11.0, 12.5, 15.0], [0.30, 0.9, 0.9, 0.55, 0.2])).astype(np.float32) * 0.5
music = fft_band(music * amp * duck, hi=2500)
music /= np.abs(music).max() + 1e-6

mix = 0.55 * music + 0.62 * sfx * (0.7 + 0.3 * duck) + 0.95 * vo
mix *= window(0, 15.0, 0.02, 0.35)
peak = np.abs(mix).max(); mix = mix / peak * 0.89
L = mix; R = np.roll(mix, int(SR * 0.0004)) * 0.98                      # tiny width
st = (np.stack([L, R], 1) * 32767).astype("<i2")
with wave.open("work/audio.wav", "wb") as o:
    o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes(st.tobytes())
print("audio.wav written", DUR, "s")
