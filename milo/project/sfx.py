"""Synthesized sound effects for the Milo snail short (numpy/scipy only, no samples, no APIs).  python3 sfx.py [total_seconds] -> sfx.wav"""
import sys, wave
import numpy as np
from scipy.signal import lfilter
SR = 44100
total = float(sys.argv[1]) if len(sys.argv) > 1 else 43.49
N = int(total * SR); out = np.zeros((N, 2)); rng = np.random.default_rng(7)
def add(t, x, g=1.0, pan=0.0):
    i = int(t * SR); x = np.asarray(x)[: max(0, N - i)]
    if i < 0 or len(x) == 0: return
    out[i:i + len(x), 0] += x * g * (1 - max(0, pan)); out[i:i + len(x), 1] += x * g * (1 + min(0, pan))
def noise(d): return rng.standard_normal(int(d * SR))
def lp(x, fc): a = np.exp(-2 * np.pi * fc / SR); return lfilter([1 - a], [1, -a], x)
def hp(x, fc): return x - lp(x, fc)
def env(n, a=0.01, r=0.1):
    e = np.ones(n); na, nr = int(a * SR), int(r * SR); e[:na] = np.linspace(0, 1, max(1, na)); e[-nr:] = np.linspace(1, 0, max(1, min(nr, n))) if nr else 1; return e
def curve(ts, vs, n): return np.interp(np.arange(n) / SR, ts, vs)
# --- rain bed (fades out as the sun returns), light wind
t = np.arange(N) / SR
rain = hp(lp(noise(total + 0.1)[:N], 6000), 900) * 2.2 + lp(noise(total + 0.1)[:N], 500) * 0.6
out += (rain * curve([0, 13.4, 15.2, total], [0.22, 0.22, 0.0, 0.0], N))[:, None]
wind = lp(noise(total + 0.1)[:N], 600) * 2.0 * (0.8 + 0.2 * np.sin(2 * np.pi * 0.17 * t))
out += (wind * curve([0, 14, total], [0.05, 0.05, 0.02], N))[:, None]
# --- wet footsteps
def step(tt, g=1.0, pan=0.0):
    d = 0.14; n = int(d * SR); x = hp(lp(noise(d), 3200), 300) * np.exp(-np.arange(n) / SR * 34) * 1.6
    th = np.sin(2 * np.pi * 95 * np.arange(n) / SR) * np.exp(-np.arange(n) / SR * 32) * 0.7
    add(tt, x + th, 0.5 * g, pan)
def steps(t0, t1, period, g=1.0):
    k = 0; tt = t0
    while tt < t1: step(tt, g, 0.12 if k % 2 else -0.12); tt += period; k += 1
steps(0.05, 1.85, 0.5, 0.8); steps(1.9, 2.9, 0.5, 0.6); steps(7.2, 7.7, 0.4, 0.5); steps(9.5, 11.6, 0.5, 0.7)
# --- car: engine rumble swelling, whoosh when it passes (8.55), horn-free
def whoosh(t0, d, g=0.6, f0=500, f1=3000):
    n = int(d * SR); x = noise(d); tt = np.arange(n) / SR; fc = f0 + (f1 - f0) * np.sin(np.pi * tt / d) ** 2; y = np.zeros(n); a = np.exp(-2 * np.pi * fc / SR); z = 0.0
    for i in range(n): z = a[i] * z + (1 - a[i]) * x[i]; y[i] = z
    add(t0, y * np.sin(np.pi * tt / d) * 6, g * 0.3)
d = 4.6; n = int(d * SR); tt = np.arange(n) / SR; f = 55 + 25 * np.clip((tt - 0.3) / 3.4, 0, 1)
eng = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.5 * np.sin(4 * np.pi * np.cumsum(f) / SR)) * 0.3 + lp(noise(d), 300) * 1.6
amp = np.interp(tt, [0, 3.4, 3.6, 4.6], [0.05, 0.9, 0.85, 0.0]); add(5.0, eng * amp, 0.7)
whoosh(8.2, 0.9, 1.0, 400, 3500)
n = int(0.5 * SR); tt = np.arange(n) / SR; add(8.6, hp(noise(0.5), 1500) * np.exp(-tt * 6) * 1.0, 0.5)   # water splash
# --- little squish/pop when the snail is lifted and put down, tiny happy blips
def pop(t0, f0=300, f1=700, g=0.5):
    n = int(0.14 * SR); tt = np.arange(n) / SR; f = f0 + (f1 - f0) * tt / 0.14; add(t0, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 22), g)
pop(8.45); pop(12.9, 700, 350, 0.45); pop(14.85, 600, 1000, 0.5); pop(15.0, 800, 1200, 0.4)
# --- sun chime and a few birds once the rain stops
def bell(t0, f=880, g=0.6):
    d = 2.2; n = int(d * SR); tt = np.arange(n) / SR; x = sum(a * np.sin(2 * np.pi * f * r * tt) * np.exp(-tt * dk) for a, r, dk in ((1, 1, 2.2), (0.6, 2.76, 3.0), (0.4, 5.4, 4.0), (0.3, 8.9, 6.0))); add(t0, x * 0.25, g)
for i, f in enumerate((660, 880, 990, 1320)): bell(15.3 + i * 0.16, f, 0.22)
def chirp(t0, f=3200, g=0.18):
    for j in range(3):
        n = int(0.09 * SR); tt = np.arange(n) / SR; fr = f + 900 * np.sin(2 * np.pi * 14 * tt) + j * 300; add(t0 + j * 0.13, np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-tt * 18), g)
for tb in (16.0, 17.2, 18.7, 19.0, 23.9): chirp(tb)
# --- subscribe click + bell
n = int(0.12 * SR); tt = np.arange(n) / SR; add(21.1, (np.sin(2 * np.pi * 1800 * tt) + hp(noise(0.12), 2000) * 0.5) * np.exp(-tt * 70), 0.5)
bell(22.62, 880, 0.9); bell(22.84, 1175, 0.6); bell(23.07, 880, 0.5)
for i, f in enumerate((784, 988, 1175, 1568)): bell(23.7 + i * 0.12, f, 0.2)
m = np.max(np.abs(out)); out = np.tanh(out / max(m, 1e-6) * 1.4) * 0.9
pcm = (out * 32767).astype(np.int16)
w = wave.open('sfx.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close(); print('sfx.wav', total, 's')
