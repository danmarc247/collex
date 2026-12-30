"""Breaks a picture like a failing transmission (MOOD.md, references section 7): slices jump, rows drag out, two palette colours part.

python3 scripts/signal-tear.py <in.png> <out.png> [Zone] [strength 0..1] [seed] [side: right|left]
"""
import os
import re
import sys

import numpy as np
import OpenImageIO as oiio

F = np.float32
src, dst = sys.argv[1:3]
zone = sys.argv[3] if len(sys.argv) > 3 else "ferrofluid_forge"
power = float(sys.argv[4]) if len(sys.argv) > 4 else .7
rng = np.random.default_rng(int(sys.argv[5]) if len(sys.argv) > 5 else 3)
flip = len(sys.argv) > 6 and sys.argv[6] == "left"
ts = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../src/game/view/level/harmony/zonePalettes.ts")).read()
hexes = re.findall(r"0x([0-9a-fA-F]{6})", re.search(r"\b" + zone + r": \w+\(([^)]*)\)", ts).group(1))


def lin(v):
    return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4).astype(F)


base, second, metal, accent, light, ink = (lin(np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], F)) for h in hexes)
img = np.asarray(oiio.ImageInput.open(src).read_image(0, 0, 0, 3, "float"), F)
img = lin(img)
if flip:
    img = img[:, ::-1]
H, W = img.shape[:2]
K = W / 1500
y, x = np.mgrid[0:H, 0:W]


def bands(lo, hi, amount):
    """One number per row, constant within bands of uneven height"""
    out, i = np.zeros(H, F), 0
    while i < H:
        n = max(1, int(rng.uniform(lo, hi) * K))
        out[i:i + n] = rng.normal() if rng.random() < amount else 0
        i += n
    return out


def smooth(a, n):
    n = max(3, int(n * K) | 1)
    return np.convolve(np.pad(a, n // 2, mode="edge"), np.ones(n) / n, "valid").astype(F)


lum = img @ np.array([.2126, .7152, .0722], F)
# Where the signal is weak: a few zones along the height.
weak = np.zeros(H, F)
for c, w, a in ((rng.uniform(.10, .2), .05, .9), (rng.uniform(.30, .40), .035, .7), (rng.uniform(.52, .62), .05, 1), (rng.uniform(.78, .88), .07, 1)):
    weak += a * np.exp(-((np.arange(H) / H - c) / w) ** 2)
weak = np.clip(weak, 0, 1) * power

# 1. Slices jump. Large bands little, fine bands far.
jump = bands(26, 120, .35) * 16 + bands(3, 16, .55) * 46 * weak + bands(1, 4, .3) * 90 * weak ** 2
jump = np.rint(jump * K * power).astype(int)
sx = np.clip(x - jump[:, None], 0, W - 1)
torn = img[y, sx]
tl = lum[y, sx]

# 2. Two colours part at the edges: light to one side, cold metal to the other.
gap = np.rint((4 + 26 * weak + 10 * np.abs(bands(8, 40, .5))) * K * power).astype(int)
a = tl[y, np.clip(x - gap[:, None], 0, W - 1)]
b = tl[y, np.clip(x + gap[:, None], 0, W - 1)]
part = .35 + .65 * weak[:, None]
torn = torn + (np.clip(a - tl, 0, None) * part * 1.5)[..., None] * light / light.max() + (np.clip(b - tl, 0, None) * part * 1.3)[..., None] * metal / metal.max()

# 3. Rows drag out: from the last bright edge of a row its colour is held and fades.
start = np.full(H, W, int)
bright = tl > .10
last = W - 1 - np.argmax(bright[:, ::-1], 1)
row = np.abs(bands(1, 5, .75)) * (weak * .8 + .12 * power) + np.abs(bands(6, 22, .3)) * weak * .5
for i in range(H):
    if row[i] <= .02 or not bright[i].any():
        continue
    hits = np.flatnonzero(bright[i])
    s = int(np.quantile(hits, np.clip(.86 - .25 * rng.random(), 0, 1)))
    l = max(6, row[i] * 420 * K)
    t = (np.arange(W) - s) / l
    k = np.where(t >= 0, np.exp(-t * 1.6), 0) * min(1, row[i] * 1.4)
    c = torn[i, max(0, s - int(4 * K)):s + 1].mean(0)
    hot = c * .8 + (light if rng.random() < .62 else metal) * lum[i].max() * rng.uniform(.3, 1.1)
    torn[i] = np.maximum(torn[i], hot * k[:, None])

# 4. Upright slices melt where the damage is worst.
top = int(np.argmax(weak[: H // 2]))
hh = int(.05 * H)
seg = slice(max(0, top - hh), min(H, top + hh))
cols = np.repeat(rng.normal(size=W // max(1, int(34 * K)) + 2), max(1, int(34 * K)))[:W]
wave = (np.sin(np.arange(W) / (19 * K)) * 5 + cols * 13) * K * power * weak[top]
yy = np.clip(y[seg] + (wave[None] * np.hanning(seg.stop - seg.start)[:, None]).astype(int), 0, H - 1)
torn[seg] = torn[yy, x[seg]]

# 5. Panels fall back to one-bit dither.
bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], F) / 16
cell = max(1, round(2.2 * K))
grid = np.tile(np.kron(bayer, np.ones((cell, cell), F)), (H // (4 * cell) + 1, W // (4 * cell) + 1))[:H, :W]
for _ in range(int(3 + 7 * power)):
    w, h = int(rng.uniform(.05, .30) * W), int(rng.uniform(.008, .045) * H)
    cy = int(np.clip(rng.choice(H, p=(weak + .03) / (weak + .03).sum()), 0, H - h - 1))
    cx = int(rng.uniform(.25, .9) * W)
    p = (slice(cy, cy + h), slice(cx, min(W, cx + w)))
    v = np.sqrt(np.clip(torn[p] @ np.array([.3, .6, .1], F), 0, 1)) * 1.25
    torn[p] = np.where((v > grid[p] * .9 + .06)[..., None], metal * 1.1, ink * .4)

# 6. Dead rows, small bright dropouts, screen weave.
for _ in range(int(10 * power)):
    r = rng.integers(0, H)
    torn[r:r + max(1, int(rng.uniform(1, 3) * K))] *= .12
for _ in range(int(9 * power)):
    r, n = rng.integers(0, H), max(1, round(2 * K))
    on = np.repeat(rng.random(W // (5 * n) + 1) > .72, 5 * n)[:W]
    torn[r:r + n, on] = np.maximum(torn[r:r + n, on], (metal if rng.random() < .6 else light) * rng.uniform(.5, 1.2))
line = 1 - .17 * ((y // max(1, round(1.5 * K))) % 2)
torn *= line[..., None]
torn = np.clip(torn, 0, 1)
if flip:
    torn = torn[:, ::-1]
out = np.where(torn <= .0031308, torn * 12.92, 1.055 * torn ** (1 / 2.4) - .055)
o = oiio.ImageOutput.create(dst)
o.open(dst, oiio.ImageSpec(W, H, 3, "uint8"))
o.write_image(np.ascontiguousarray(out * 255 + .5).astype(np.uint8))
o.close()
print(dst, W, H)
