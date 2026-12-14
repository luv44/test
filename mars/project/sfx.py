"""Synthesized sound effects for the Mars tornado short (numpy/scipy only, no samples, no APIs).  python3 sfx.py [total_seconds] -> sfx.wav"""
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
# --- Martian wind bed (slowly breathing filtered noise), louder in the storm, softer afterwards
t = np.arange(N) / SR
wind = lp(noise(total + 0.1)[:N], 700) * 3.0
wind += 0.5 * lp(noise(total + 0.1)[:N], 2200) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.13 * t))
lvl = curve([0, 18, 19.5, 22, 27.5, 29.5, 31, total], [0.09, 0.1, 0.18, 0.5, 0.5, 0.12, 0.08, 0.06], N) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.21 * t + 1))
out += (wind * lvl)[:, None] * np.array([1.0, 0.92])
# --- storm rumble + thunder
rum = lp(noise(total + 0.1)[:N], 120) * 9
out += (rum * curve([0, 19.4, 21.5, 27.4, 29, total], [0, 0, 0.35, 0.35, 0, 0], N))[:, None]
for tt in (21.9, 24.0, 25.6):
    d = 1.8; x = lp(noise(d), 260) * 8 * np.exp(-np.arange(int(d * SR)) / SR * 2.2); add(tt, x, 0.55)
# --- footsteps (soft dusty crunch)
def step(tt, g=1.0, pan=0.0):
    d = 0.13; n = int(d * SR); x = hp(lp(noise(d), 2800), 250) * np.exp(-np.arange(n) / SR * 38) * 1.8
    th = np.sin(2 * np.pi * 85 * np.arange(n) / SR) * np.exp(-np.arange(n) / SR * 30) * 0.8
    add(tt, x + th, 0.5 * g, pan)
def steps(t0, t1, period, g=1.0):
    k = 0; tt = t0
    while tt < t1: step(tt, g, 0.15 if k % 2 else -0.15); tt += period; k += 1
steps(0.1, 1.45, 0.21, 1.1); steps(1.5, 3.0, 0.35, 0.6); steps(4.31, 7.5, 0.35, 0.9); steps(8.98, 10.18, 0.24, 1.1)
steps(23.23, 26.3, 0.21, 1.1); steps(41.63, 43.3, 0.39, 0.6)
# --- tornado whistles / hums (sine with vibrato + glide), cute and light
def whistle(t0, d, f0, f1, g=0.5, vib=7.0):
    n = int(d * SR); tt = np.arange(n) / SR; f = f0 + (f1 - f0) * tt / d + 25 * np.sin(2 * np.pi * vib * tt)
    ph = 2 * np.pi * np.cumsum(f) / SR; x = np.sin(ph) + 0.25 * np.sin(2 * ph); x *= env(n, 0.06, 0.25) * (0.7 + 0.3 * np.sin(2 * np.pi * 3 * tt)); add(t0, x, g * 0.35)
whistle(8.0, 1.2, 600, 900, 0.3); whistle(10.2, 1.3, 700, 1100, 0.45)
whistle(18.25, 0.5, 1500, 1800, 0.9, 5); whistle(18.85, 0.5, 1800, 1400, 0.9, 6)    # the little whistle
whistle(32.4, 1.6, 400, 700, 0.35); whistle(34.0, 1.5, 600, 900, 0.35); whistle(35.6, 1.9, 880, 700, 0.3)
# whooshes: spinning tornado passes
def whoosh(t0, d, g=0.6, f0=500, f1=3000):
    n = int(d * SR); x = noise(d); tt = np.arange(n) / SR; fc = f0 + (f1 - f0) * np.sin(np.pi * tt / d) ** 2; y = np.zeros(n); a = np.exp(-2 * np.pi * fc / SR); z = 0.0
    for i in range(n): z = a[i] * z + (1 - a[i]) * x[i]; y[i] = z
    add(t0, y * np.sin(np.pi * tt / d) * 6, g * 0.3)
whoosh(0.0, 1.2, 1.1); whoosh(10.2, 1.2, 0.8); whoosh(16.6, 1.6, 0.7); whoosh(23.5, 1.4, 1.0); whoosh(24.8, 1.4, 1.0)
# --- rocket door: hiss, servo and a heavy clunk
n = int(0.9 * SR); hiss = hp(noise(0.9), 3000) * np.exp(-np.arange(n) / SR * 3) * 0.7; add(26.35, hiss, 0.6)
servo = np.sin(2 * np.pi * np.cumsum(180 + 120 * np.linspace(0, 1, int(0.55 * SR))) / SR) * env(int(0.55 * SR), 0.05, 0.1) * 0.2; add(26.4, servo, 0.6)
n = int(0.5 * SR); tt = np.arange(n) / SR; clunk = (np.sin(2 * np.pi * 70 * tt) * np.exp(-tt * 14) + lp(noise(0.5), 900) * np.exp(-tt * 25) * 0.8); add(26.98, clunk, 1.0)
# --- subscribe click + bell (inharmonic partials with decay)
n = int(0.12 * SR); tt = np.arange(n) / SR; add(39.18, (np.sin(2 * np.pi * 1800 * tt) + hp(noise(0.12), 2000) * 0.5) * np.exp(-tt * 70), 0.5)
def bell(t0, f=880, g=0.6):
    d = 2.2; n = int(d * SR); tt = np.arange(n) / SR; x = sum(a * np.sin(2 * np.pi * f * r * tt) * np.exp(-tt * dk) for a, r, dk in ((1, 1, 2.2), (0.6, 2.76, 3.0), (0.4, 5.4, 4.0), (0.3, 8.9, 6.0))); add(t0, x * 0.25, g)
bell(40.80, 880, 0.9); bell(41.02, 1175, 0.6); bell(41.25, 880, 0.5)
# tender chime for the goodbye + closing sparkle
for i, f in enumerate((660, 880, 990, 1320)): bell(36.4 + i * 0.16, f, 0.22)
for i, f in enumerate((784, 988, 1175, 1568)): bell(41.7 + i * 0.12, f, 0.2)
m = np.max(np.abs(out)); out = np.tanh(out / max(m, 1e-6) * 1.4) * 0.9
pcm = (out * 32767).astype(np.int16)
w = wave.open('sfx.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close(); print('sfx.wav', total, 's')
