"""Synthesised transition whooshes (own sounds, no samples). usage: sfx.py out.wav dur1 dur2 ...
A soft whoosh lands on every scene change; a light 'tick' at the very start."""
import sys, wave
import numpy as np

SR = 44100


def whoosh(L=0.55, seed=0):
    rng = np.random.default_rng(seed)
    n = int(L * SR)
    x = rng.standard_normal(n)
    # sweeping one-pole low-pass: cutoff rises then falls
    t = np.linspace(0, 1, n)
    cut = 300 + 5200 * np.sin(np.pi * t) ** 1.5
    a = np.exp(-2 * np.pi * cut / SR)
    y = np.empty(n); acc = 0.0
    for i in range(n):
        acc = a[i] * acc + (1 - a[i]) * x[i]
        y[i] = acc
    env = np.sin(np.pi * t) ** 2.2
    y = y * env
    return y / (np.abs(y).max() + 1e-9)


def tick(L=0.12):
    n = int(L * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 45)


def main():
    out = sys.argv[1]
    durs = [float(d) for d in sys.argv[2:]]
    total = sum(durs) + 1.0
    mix = np.zeros(int(total * SR))
    pos = 0.0
    for i, d in enumerate(durs):
        if i == 0:
            s = tick() * 0.5
            st = 0
        else:
            s = whoosh(seed=i) * 0.55
            st = int(max(0, pos - 0.28) * SR)  # centre the whoosh on the cut
        mix[st:st + len(s)] += s[:len(mix) - st]
        pos += d
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
    st = np.stack([pcm, pcm], axis=1)
    with wave.open(out, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes())


if __name__ == '__main__':
    main()
