"""Original royalty-free background bed: soft tech/lofi, 96 BPM, Am-F-C-G."""
import numpy as np, wave, sys

SR = 44100
BPM = 96
BEAT = 60 / BPM
BAR = BEAT * 4
dur = float(sys.argv[2]) if len(sys.argv) > 2 else 64
out = sys.argv[1]
n = int(SR * dur)
mix = np.zeros((n, 2))
rng = np.random.default_rng(7)

def note(m): return 440 * 2 ** ((m - 69) / 12)

def lowpass(x, cut):
    a = np.exp(-2 * np.pi * cut / SR)
    y = np.empty_like(x); s = 0.0
    for i in range(len(x)):
        s = (1 - a) * x[i] + a * s; y[i] = s
    return y

def add(sig, start, pan=0.0, gain=1.0):
    i0 = int(start * SR)
    if i0 >= n: return
    sig = sig[: n - i0] * gain
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    mix[i0:i0 + len(sig), 0] += sig * l
    mix[i0:i0 + len(sig), 1] += sig * r

# chords (midi): Am, F, C, G
CH = [[57, 60, 64], [53, 57, 60], [48, 55, 64], [55, 59, 62]]
BASS = [45, 41, 48, 43]

# pad: detuned saws, slow attack, lowpassed (rendered per bar)
def pad(freqs, L):
    t = np.arange(int(L * SR)) / SR
    s = np.zeros_like(t)
    for f in freqs:
        for d in (-0.12, 0.0, 0.11):
            ph = (f * (1 + d / 100) * t) % 1
            s += 2 * ph - 1
    s /= len(freqs) * 3
    env = np.minimum(1, t / 0.6) * np.minimum(1, (L - t) / 0.5)
    return lowpass(s * env, 900)

def pluck(f, L=0.45):
    t = np.arange(int(L * SR)) / SR
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)
    return s * np.exp(-t * 7) * np.minimum(1, t / 0.005)

def kick():
    t = np.arange(int(0.35 * SR)) / SR
    f = 50 + 70 * np.exp(-t * 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 9)

def hat():
    t = np.arange(int(0.06 * SR)) / SR
    s = rng.standard_normal(len(t))
    s = s - lowpass(s, 6000)
    return s * np.exp(-t * 70)

def bass(f, L):
    t = np.arange(int(L * SR)) / SR
    s = np.sin(2 * np.pi * f * t) + 0.2 * np.sin(4 * np.pi * f * t)
    return s * np.minimum(1, t / 0.01) * np.exp(-t * 1.2)

K, Hh = kick(), hat()
nbars = int(np.ceil(dur / BAR))
arp_pat = [0, 1, 2, 1, 2, 0, 1, 2]
for b in range(nbars):
    t0 = b * BAR
    c = CH[b % 4]
    add(pad([note(m) for m in c], BAR + 0.4), t0, 0, 0.32)
    add(bass(note(BASS[b % 4]), BAR * 0.95), t0, 0, 0.30)
    intro = b < 1
    for s8 in range(8):
        tt = t0 + s8 * BEAT / 2
        m = c[arp_pat[s8]] + 12
        add(pluck(note(m)), tt, (-0.4 if s8 % 2 else 0.4), 0.10)
        if not intro and s8 % 2 == 1:
            add(Hh, tt, 0.2, 0.05)
    if not intro:
        for k in (0, 2):
            add(K, t0 + k * BEAT, 0, 0.35)

# fade in/out, normalize
fi = int(1.5 * SR); fo = int(2.0 * SR)
mix[:fi] *= np.linspace(0, 1, fi)[:, None]
mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
mix /= np.max(np.abs(mix)) * 1.12
pcm = (mix * 32767).astype(np.int16)
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('ok', dur)
