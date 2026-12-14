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
t = np.arange(N) / SR
def bell(t0, f=880, g=0.6):
    d = 2.2; n = int(d * SR); tt = np.arange(n) / SR; x = sum(a * np.sin(2 * np.pi * f * r * tt) * np.exp(-tt * dk) for a, r, dk in ((1, 1, 2.2), (0.6, 2.76, 3.0), (0.4, 5.4, 4.0), (0.3, 8.9, 6.0))); add(t0, x * 0.25, g)
def chirp(t0, f=3200, g=0.16):
    for j in range(3):
        n = int(0.09 * SR); tt = np.arange(n) / SR; fr = f + 900 * np.sin(2 * np.pi * 14 * tt) + j * 300; add(t0 + j * 0.13, np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-tt * 18), g)
def pop(t0, f0=300, f1=700, g=0.5):
    n = int(0.14 * SR); tt = np.arange(n) / SR; f = f0 + (f1 - f0) * tt / 0.14; add(t0, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 22), g)
# soft breeze + birds in the sunshine (0-39 and again at the end)
wind = lp(noise(total + 0.1)[:N], 600) * 2.0 * (0.8 + 0.2 * np.sin(2 * np.pi * 0.17 * t))
out += (wind * curve([0, 38.9, 41, 66, 68, total], [0.05, 0.05, 0.12, 0.12, 0.04, 0.03], N))[:, None]
for tb in (1.0, 4.2, 8.0, 12.5, 14.4, 20.5, 26.0, 33.5, 36.5, 67.8, 69.5, 71.0, 75.5, 76.8): chirp(tb)
# rain bed 41.9 - 66 (fades in and out)
rain = hp(lp(noise(total + 0.1)[:N], 6000), 900) * 2.2 + lp(noise(total + 0.1)[:N], 500) * 0.6
out += (rain * curve([0, 41.5, 44.5, 64.8, 67.2, total], [0, 0, 0.24, 0.24, 0, 0], N))[:, None]
for tt in (42.3, 43.2, 44.1): pop(tt, 1200, 600, 0.3)                       # the drips
# footsteps
def step(tt, g=1.0, pan=0.0):
    d = 0.14; n = int(d * SR); x = hp(lp(noise(d), 3200), 300) * np.exp(-np.arange(n) / SR * 34) * 1.6
    th = np.sin(2 * np.pi * 95 * np.arange(n) / SR) * np.exp(-np.arange(n) / SR * 32) * 0.7
    add(tt, x + th, 0.45 * g, pan)
def steps(t0, t1, period, g=1.0):
    k = 0; tt = t0
    while tt < t1: step(tt, g, 0.12 if k % 2 else -0.12); tt += period; k += 1
steps(0.2, 3.2, 0.29, 0.8); steps(21.6, 23.7, 0.3, 0.9); steps(23.8, 25.2, 0.3, 0.9); steps(27.4, 29.3, 0.28, 0.9); steps(31.0, 32.7, 0.28, 0.9); steps(34.7, 36.8, 0.5, 0.6)
steps(45.9, 49.3, 0.16, 1.0); steps(56.35, 57.5, 0.16, 1.0); steps(62.6, 66.7, 0.45, 0.8)
# pigeon coo and flap, umbrella pickup, football thuds, ice cream cart bell
for tt in (16.5, 16.9, 17.3): add(tt, np.sin(2 * np.pi * np.cumsum(260 + 60 * np.sin(np.linspace(0, 6, int(0.18 * SR)))) / SR) * np.exp(-np.arange(int(0.18 * SR)) / SR * 12), 0.25)
n = int(0.8 * SR); add(19.6, hp(noise(0.8), 1500) * (np.sin(2 * np.pi * 14 * np.arange(n) / SR) ** 2) * np.exp(-np.arange(n) / SR * 3) * 0.8, 0.45)
pop(20.6, 250, 500, 0.4)
for tt in np.arange(30.9, 32.6, 0.5): pop(tt, 140, 70, 0.6)
for i, f in enumerate((1568, 1760, 1568, 1976)): bell(23.9 + i * 0.12, f, 0.12)
# umbrella opens: pop + swoosh
n = int(0.35 * SR); add(60.35, hp(noise(0.35), 800) * np.exp(-np.arange(n) / SR * 9) * 0.9, 0.55); pop(60.4, 200, 90, 0.7)
# soft sad hum (3 notes) when he is tired, then chime when it clears
for i, f in enumerate((392, 349, 330)): bell(36.0 + i * 0.5, f * 0.5, 0.14)
for i, f in enumerate((660, 880, 990, 1320)): bell(67.0 + i * 0.16, f, 0.22)
# subscribe click + bell
n = int(0.12 * SR); tt = np.arange(n) / SR; add(72.1, (np.sin(2 * np.pi * 1800 * tt) + hp(noise(0.12), 2000) * 0.5) * np.exp(-tt * 70), 0.5)
bell(74.02, 880, 0.9); bell(74.24, 1175, 0.6); bell(74.47, 880, 0.5)
for i, f in enumerate((784, 988, 1175, 1568)): bell(75.2 + i * 0.12, f, 0.18)
m = np.max(np.abs(out)); out = np.tanh(out / max(m, 1e-6) * 1.4) * 0.9
pcm = (out * 32767).astype(np.int16)
w = wave.open('sfx.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close(); print('sfx.wav', total, 's')
