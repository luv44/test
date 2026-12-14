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
F = lambda f: f / 30.0
def bell(t0, f=880, g=0.6):
    d = 2.2; n = int(d * SR); tt = np.arange(n) / SR; x = sum(a * np.sin(2 * np.pi * f * r * tt) * np.exp(-tt * dk) for a, r, dk in ((1, 1, 2.2), (0.6, 2.76, 3.0), (0.4, 5.4, 4.0), (0.3, 8.9, 6.0))); add(t0, x * 0.25, g)
def chirp(t0, f=3200, g=0.15):
    for j in range(3):
        n = int(0.09 * SR); tt = np.arange(n) / SR; fr = f + 900 * np.sin(2 * np.pi * 14 * tt) + j * 300; add(t0 + j * 0.13, np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-tt * 18), g)
def pop(t0, f0=300, f1=700, g=0.5):
    n = int(0.14 * SR); tt = np.arange(n) / SR; f = f0 + (f1 - f0) * tt / 0.14; add(t0, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 22), g)
def whoosh(t0, d, g=0.6, f0=500, f1=3000):
    n = int(d * SR); x = noise(d); tt = np.arange(n) / SR; fc = f0 + (f1 - f0) * np.sin(np.pi * tt / d) ** 2; y = np.zeros(n); a = np.exp(-2 * np.pi * fc / SR); z = 0.0
    for i in range(n): z = a[i] * z + (1 - a[i]) * x[i]; y[i] = z
    add(t0, y * np.sin(np.pi * tt / d) * 6, g * 0.3)
# rain bed until the sun (f650-700), breeze, gutter stream gurgle, birds after the rain
rain = hp(lp(noise(total + 0.1)[:N], 6000), 900) * 2.2 + lp(noise(total + 0.1)[:N], 500) * 0.6
out += (rain * curve([0, F(640), F(690), total], [0.25, 0.25, 0.0, 0.0], N))[:, None]
wind = lp(noise(total + 0.1)[:N], 600) * 2.0 * (0.8 + 0.2 * np.sin(2 * np.pi * 0.17 * t)); out += (wind * 0.04)[:, None]
stream = hp(lp(noise(total + 0.1)[:N], 2500), 500) * (0.7 + 0.3 * np.sin(2 * np.pi * 3.1 * t)) * 1.2
out += (stream * curve([0, F(140), F(160), F(630), F(680), total], [0, 0, 0.07, 0.07, 0.02, 0.01], N))[:, None]
for tb in (24.3, 24.9, 25.8, 26.7, 27.6, 28.5): chirp(tb)
# footsteps (wet)
def step(tt, g=1.0, pan=0.0):
    d = 0.14; n = int(d * SR); x = hp(lp(noise(d), 3200), 300) * np.exp(-np.arange(n) / SR * 34) * 1.6
    th = np.sin(2 * np.pi * 95 * np.arange(n) / SR) * np.exp(-np.arange(n) / SR * 32) * 0.7
    add(tt, x + th, 0.45 * g, pan)
def steps(t0, t1, period, g=1.0):
    k = 0; tt = t0
    while tt < t1: step(tt, g, 0.12 if k % 2 else -0.12); tt += period; k += 1
steps(0.1, 1.85, 0.5, 0.8); steps(F(243), F(372), 0.2, 1.0); steps(F(500), F(672), 0.38, 0.8)
# boat into the puddle: plink and a small splash, wind gust, run whoosh
n = int(0.5 * SR); add(F(152), hp(noise(0.5), 1500) * np.exp(-np.arange(n) / SR * 9) * 0.7, 0.45); pop(F(152), 900, 500, 0.35)
whoosh(F(181), 1.4, 0.9, 300, 2500); whoosh(F(243), 0.8, 0.5, 600, 3000)
pop(F(52), 500, 900, 0.3)                                              # boat appears (folded)
# frog: ribbit, jump boing, landing plop, cheerful ribbit
for tt in (F(445), F(450)): add(tt, np.sin(2 * np.pi * np.cumsum(180 + 120 * np.sin(np.linspace(0, 9, int(0.16 * SR)))) / SR) * np.exp(-np.arange(int(0.16 * SR)) / SR * 14), 0.35)
pop(F(461), 200, 650, 0.45); pop(F(480), 400, 160, 0.5)
for tt in (F(500), F(504)): add(tt, np.sin(2 * np.pi * np.cumsum(220 + 100 * np.sin(np.linspace(0, 9, int(0.16 * SR)))) / SR) * np.exp(-np.arange(int(0.16 * SR)) / SR * 14), 0.3)
# sun comes out
for i, f in enumerate((660, 880, 990, 1320)): bell(F(690) + i * 0.16, f, 0.22)
# subscribe click + bell
n = int(0.12 * SR); tt = np.arange(n) / SR; add(26.55, (np.sin(2 * np.pi * 1800 * tt) + hp(noise(0.12), 2000) * 0.5) * np.exp(-tt * 70), 0.5)
bell(28.4, 880, 0.9); bell(28.62, 1175, 0.6); bell(28.85, 880, 0.5)
m = np.max(np.abs(out)); out = np.tanh(out / max(m, 1e-6) * 1.4) * 0.9
pcm = (out * 32767).astype(np.int16)
w = wave.open('sfx.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close(); print('sfx.wav', total, 's')
