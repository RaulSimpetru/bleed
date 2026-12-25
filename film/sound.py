"""The sound of the film, all of it made here except the voice (voice.py): ~/.local/share/uv/tools/mlx-audio/bin/python sound.py. Writes sound.wav."""
import re, subprocess, wave
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve
R = 48000
film = open("film.js").read()
LENGTH = int(re.search(r"LENGTH = (\d+)", film)[1])
CUTS = [float(x) for x in re.search(r"CUTS = \[(.*?)\]", film)[1].split(",")]
SAID = {k: float(v) for k, v in re.findall(r"(\w+): ([\d.]+)", re.search(r"SAID = \{(.*?)\}", film)[1])}
rng = np.random.default_rng(3)
music, voice = np.zeros((LENGTH * R, 2)), np.zeros(LENGTH * R)

def put(at, x, gain=1.0, pan=0.0):
    i = int(at * R); n = min(len(x), len(music) - i)
    if n > 0: music[i:i + n] += gain * x[:n, None] * np.array([np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)]) * 1.414
def band(x, lo, hi): return sosfilt(butter(2, [lo, hi], "band", fs=R, output="sos"), x)
def time(s): return np.arange(int(s * R)) / R
def thump(f0=95, f1=42, long=.5):
    t = time(long); f = f1 + (f0 - f1) * np.exp(-t * 28); return np.sin(2 * np.pi * np.cumsum(f) / R) * np.exp(-t * 9) * np.minimum(t * 400, 1)
def hit(long=1.8):
    t = time(long); body = np.zeros_like(t); body[: int(.9 * R)] = thump(150, 36, .9); return body + .35 * band(rng.standard_normal(len(t)), 80, 900) * np.exp(-t * 7) + .06 * band(rng.standard_normal(len(t)), 1500, 6000) * np.exp(-t * 14)
def tick(f=2400, long=.05): t = time(long); return (np.sin(2 * np.pi * f * t) * .5 + rng.standard_normal(len(t)) * .4) * np.exp(-t * 130)
def ping(f, long=1.1): t = time(long); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4.02 * np.pi * f * t)) * np.exp(-t * 5) * np.minimum(t * 300, 1)
def whoosh(long=.7): t = time(long); return band(rng.standard_normal(len(t)), 300, 3500) * np.exp(-((t - .62 * long) / (.17 * long)) ** 2)

# The heart: the same beats as beat() in film.js.
for n in range(int((LENGTH - 2) / 1.2) + 1): put(n * 1.2, thump(), .55); put(n * 1.2 + .28, thump(80, 40, .4), .36)
# A low chord that lies under all of it, D and A, and a higher voice while the numbers run.
t = time(LENGTH); slow = lambda f, p: .6 + .4 * np.sin(2 * np.pi * f * t + p)
drone = sum(a * np.sin(2 * np.pi * f * t + p) * slow(.07 + i * .013, p) for i, (f, a, p) in enumerate([(73.42, .5, 0), (73.9, .4, 1), (110, .32, 2), (146.83, .2, 3), (220.3, .09, 4), (293.7, .06, 5)]))
rise = np.interp(t, [0, 3, 8, 24, 28, 44, 45, LENGTH - 1.5, LENGTH], [.2, .5, .6, .7, 1, 1, .8, .7, 0]); put(0, drone * rise, .17)
pulse = np.zeros(LENGTH * R)
for i, at in enumerate(np.arange(18, 44.1, .15)):
    x = ping([146.83, 220, 174.61, 220, 293.66, 220, 174.61, 220][i % 8], .3) * np.exp(-time(.3) * 9); k = int(at * R); pulse[k:k + len(x)] += x
put(0, pulse, .075)

for c in CUTS: put(c - .43, whoosh(), .3); put(c + .03, hit(), .32)
for i in range(5): put(1.22 + i * .05, thump(170, 60, .3), .3, (i - 2) * .25)
put(1.2, hit(), .55)
for at in (4.15, 4.28): t2 = time(.8); put(at, np.sin(2 * np.pi * np.cumsum(420 * np.exp(-t2 * 2.2)) / R) * np.exp(-t2 * 3) , .13, .4)
put(4.98, hit(), .6); put(5.14, hit(), .6)
for at in (6.1, 6.6, 7.0, 46.3, 46.9, 47.6): t2 = time(.16); put(at, np.sin(2 * np.pi * np.cumsum(500 + 5200 * t2) / R) * np.exp(-t2 * 32), .16, rng.uniform(-.5, .5))
for at, s in re.findall(r"\[([\d.]+), '((?:let|b\.|    \||while).*?)'\]", film):
    for i in range(0, len(s), 4): put(float(at) + i / 95, tick(rng.uniform(1800, 3000)), .05, -.5)
put(9.35, whoosh(.95), .16); put(10.0, ping(587.33), .13, .3); put(10.25, ping(880), .13, .3); put(12.85, ping(440), .12, .3); put(12.9, thump(), .4)
for i in range(17): put(14.85 + i * .16 + .62, ping(1174.66 if i % 4 else 1760, .2), .035, .4)
for i, at in enumerate((21, 21.42, 21.95, 22.35)): put(at + .1, tick(900, .08), .4, -.2); put(at + .1, thump(200, 70, .3), .5); put(at + .3, ping([293.66, 349.23, 440, 587.33][i], .9), .09)
put(24.6, hit(), .4); put(25.35, hit(), .4)
def run(at, long, gain=.05, pan=.4):
    for x in np.arange(0, long, .045): put(at + x, tick(1200 + 1400 * x / 2), gain, pan)
run(28.0, 1.9); put(28.0 + 1.9 * 429 / 912, ping(880), .1, .3); put(29.9, ping(440), .08, .3); put(29.3, hit(), .5)
run(33.5, 2.1 * 53 / 60, .04); put(33.5 + 2.1 * 25 / 60, ping(880), .1, .3); put(33.5 + 2.1 * 53 / 60, ping(440), .08, .3); put(34.4, hit(), .5)
for at in (38.9, 39.4, 39.9, 41.8): put(at + .1, thump(170, 55, .4), .5); run(at + .15, .5, .03, 0)
for i in range(5): put(44.78 + i * .07, hit(), .3, (i - 2) * .25)

room = np.exp(-time(1.6) * 4.5)[:, None] * rng.standard_normal((int(1.6 * R), 2)); room = np.stack([band(room[:, i], 200, 5000) for i in (0, 1)], 1); room /= np.sqrt((room ** 2).sum(0))
music += .16 * np.stack([fftconvolve(music[:, i], room[:, i])[: len(music)] for i in (0, 1)], 1)

end = {}
for name, at in SAID.items():
    with wave.open(f"voice/{name}.wav") as w: x = np.frombuffer(w.readframes(w.getnframes()), "<i2") / 32768
    x = resample_poly(x, 2, 1); x = x / np.sqrt((x[np.abs(x) > .02] ** 2).mean()) * .16; i = int(at * R); voice[i:i + len(x)] += x; end[name] = at + len(x) / R
names = list(SAID)
for a, b in zip(names, names[1:]): assert end[a] <= SAID[b], f"{a} runs into {b}: {end[a]:.2f} > {SAID[b]}"
loud = sosfilt(butter(1, 5, fs=R, output="sos"), np.abs(voice)); duck = 1 - .55 * np.clip(loud / .05, 0, 1)
mix = music * .62 * duck[:, None] + voice[:, None]
mix = np.tanh(mix * 1.1) / 1.1; mix[-int(.8 * R):] *= np.linspace(1, 0, int(.8 * R))[:, None]
raw = (mix.clip(-1, 1) * 32767).astype("<i2").tobytes()
f = "loudnorm=I=-14:TP=-2:LRA=11"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(R), "-ac", "2", "-i", "-", "-af", f, "-ar", str(R), "sound.wav"], input=raw, check=True)
print({k: round(v, 2) for k, v in end.items()})
