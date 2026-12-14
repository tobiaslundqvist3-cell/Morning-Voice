"""Synthesises the wake-up alarm sound: a warm D-major pad that swells like a sunrise,
with soft bell notes on top. Writes a WAV; the build turns it into the Android/iOS formats.
Usage: python3 scripts/make-alarm-sound.py out.wav seconds"""
import sys, wave, numpy as np
out, secs = sys.argv[1], float(sys.argv[2])
sr = 44100; n = int(sr * secs); t = np.arange(n) / sr
rng = np.random.default_rng(7)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
# swell: quiet start, full after ~24 s (or 80% of a shorter file), gentle hold
rise = min(24.0, secs * .8)
env = np.clip(t / rise, 0, 1); env = .12 + .88 * (env * env * (3 - 2 * env))
pad = np.zeros(n)
for m, a in [(50, .30), (57, .24), (62, .20), (66, .16), (69, .12), (76, .06)]:  # D3 A3 D4 F#4 A4 E5
    f = hz(m); ph = rng.uniform(0, 6.28)
    trem = 1 + .18 * np.sin(2 * np.pi * (.11 + .03 * rng.random()) * t + ph)
    pad += a * trem * (np.sin(2 * np.pi * f * t + ph) + .25 * np.sin(4 * np.pi * f * t + ph) + .08 * np.sin(6 * np.pi * f * t))
pad *= env
bells = np.zeros(n); notes = [74, 78, 81, 86, 81, 78, 76, 81]  # D5 F#5 A5 D6 ...
step = 1.6; k = 0; s0 = 2.0
while s0 < secs - .5:
    m = notes[k % len(notes)]; f = hz(m); i0 = int(s0 * sr); L = min(n - i0, int(4.5 * sr)); tt = np.arange(L) / sr
    b = (np.sin(2 * np.pi * f * tt) * np.exp(-tt * 1.1) + .35 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt * 2.6)
         + .15 * np.sin(2 * np.pi * f * 5.4 * tt) * np.exp(-tt * 4.5)) * (1 - np.exp(-tt * 300))
    bells[i0:i0 + L] += .22 * b * (.35 + .65 * min(1, s0 / rise))
    k += 1; s0 += step if k % 4 else step * 1.8
mix = pad + bells
fade = int(.6 * sr); mix[:fade] *= np.linspace(0, 1, fade); mix[-fade:] *= np.linspace(1, 0, fade)
mix = mix / np.max(np.abs(mix)) * .89
with wave.open(out, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((mix * 32767).astype('<i2').tobytes())
