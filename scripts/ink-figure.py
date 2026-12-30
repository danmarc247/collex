"""Draws the passes of a figure study (assets-src/figures/*.py) as an ink picture: flat steps of value, contour of uneven weight, stencils, dirt.

python3 scripts/ink-figure.py <dir with passes.exr> [Zone, default ferrofluid_forge] ; writes ink.png beside it. Colours come from zonePalettes.ts only.
"""
import os
import re
import sys

import numpy as np
import OpenImageIO as oiio

D = os.path.expanduser(sys.argv[1])
F = np.float32
rng = np.random.default_rng(5)


def load():
    inp, out, i = oiio.ImageInput.open(os.path.join(D, "passes.exr")), {}, 0
    while inp.seek_subimage(i, 0):
        name = inp.spec().channelnames[0].split(".")[1]
        out[name] = np.nan_to_num(np.asarray(inp.read_image(i, 0, 0, inp.spec().nchannels, "float"), F))
        i += 1
    return out


P = load()
H, W = P["Depth"].shape[:2]
K = W / 1500
pos, nrm, z = P["Position"], P["Normal"], P["Depth"][..., 0]
idx = np.rint(P["Object Index"][..., 0]).astype(int)
CLOTH, PLATE, HELM, SINEW, WEB, PIPE, EMBER, WALL, WIRE, NEON = range(1, 11)


def blur(a, s):
    if s < .3:
        return a
    r = int(s * 3) + 1
    k = np.exp(-np.arange(-r, r + 1, dtype=F) ** 2 / (2 * s * s))
    k /= k.sum()
    for ax in (0, 1):
        q = np.moveaxis(a, ax, 0)
        pad = np.concatenate([np.repeat(q[:1], r, 0), q, np.repeat(q[-1:], r, 0)])
        out = np.zeros_like(q)
        for i, w in enumerate(k):
            out += w * pad[i:i + len(q)]
        a = np.moveaxis(out, 0, ax)
    return a


def grid(cell, seed, stretch=(1, 1)):
    """Smooth noise in the picture plane, -1 to 1"""
    r = np.random.default_rng(seed)
    gh, gw = int(H / (cell * K * stretch[1])) + 3, int(W / (cell * K * stretch[0])) + 3
    g = r.uniform(-1, 1, (gh, gw)).astype(F)
    y, x = np.arange(H) / (cell * K * stretch[1]), np.arange(W) / (cell * K * stretch[0])
    yi, xi = y.astype(int), x.astype(int)
    fy, fx = (y - yi)[:, None], (x - xi)[None]
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    a, b, c, d = g[yi][:, xi], g[yi][:, xi + 1], g[yi + 1][:, xi], g[yi + 1][:, xi + 1]
    return ((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy).astype(F)


def shift(a, dy, dx):
    return np.roll(np.roll(a, dy, 0), dx, 1)


def step(x, at, soft):
    t = np.clip((x - at) / soft + .5, 0, 1)
    return t * t * (3 - 2 * t)


def srgb(h):
    v = np.array([(h >> s & 255) / 255 for s in (16, 8, 0)], F)
    return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)


lum = {k: blur(P["Combined_" + k].mean(-1), .8 * K) for k in ("key", "cold", "warm", "wall")}
ao = blur(P["Ambient Occlusion"].mean(-1), 1.2 * K)
wob = grid(46, 1) * .6 + grid(15, 2) * .4
brush = grid(9, 3, (1, 7)) * .5 + grid(5, 4, (1, 9)) * .5

# Shade in three flat steps with a painted rim.
key = lum["key"] * (1 + .16 * wob + .07 * brush)
low, high = step(key, .30, .12), step(key, .80, .10)
deep = step(ao + .06 * wob, .42, .22)
# Value ramps: deep, shade, mid, light. Every step is a palette colour of the Zone, only lighter or darker.
ZONE = sys.argv[2] if len(sys.argv) > 2 else "ferrofluid_forge"
TS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../src/game/view/level/harmony/zonePalettes.ts")).read()
ROW = re.search(r"\b" + ZONE + r": \w+\(([^)]*)\)", TS).group(1)
PAL = dict(zip(("base", "second", "metal", "accent", "light", "ink"), (srgb(int(h, 16)) for h in re.findall(r"0x([0-9a-fA-F]{6})", ROW))))


def tone(name, k):
    """k below 1 is darker, above 1 lighter without a shift of hue"""
    c = PAL[name] * k
    return c / max(1, c.max())


def ramp(name, *k):
    return [tone(name, i) for i in k]


WHITE = tone("metal", 2.0)
RAMP = {
    CLOTH: ramp("second", .22, .62, 1.35, 2.7),
    PLATE: ramp("base", .16, .55, 1.25, 2.3),
    HELM: ramp("metal", .16, .55, 1.5, 2.2),
    SINEW: ramp("ink", .4, .9, 2.6, 9),
    WEB: ramp("metal", .012, .035, .085, .2),
    PIPE: ramp("metal", .012, .05, .17, .5),
    EMBER: ramp("light", 1.9, 1.9, 2.1, 2.1),
    WALL: ramp("ink", .3, .55, 1.1, 1.9),
    WIRE: ramp("ink", .3, .7, 1.5, 2.6),
    NEON: ramp("light", 1.6, 1.6, 2, 2),
}
img = np.zeros((H, W, 3), F)
img[:] = tone("ink", .4)
for i, c in RAMP.items():
    m = idx == i
    k = lum["wall"] * (1 + .3 * wob) if i in (WALL, WIRE) else None
    a, b = (low, high) if k is None else (step(k, .10, .16), step(k, .34, .2))
    d = deep[..., None]
    shade = c[0] * (1 - d) + c[1] * d
    col = shade + (c[2] - shade) * a[..., None] * (.25 + .75 * d)
    col = col + (c[3] - col) * (b * deep)[..., None]
    img[m] = col[m]

body = (idx >= 1) & (idx <= 7)
# Rust stains, scratches and spatter that stick to the figure.
def world_noise(f, seed):
    q = pos * f + seed * 11.7
    i = np.floor(q).astype(np.int64)
    t = q - i
    t = t * t * (3 - 2 * t)
    def h(a, b, c):
        n = (i[..., 0] + a) * 374761393 + (i[..., 1] + b) * 668265263 + (i[..., 2] + c) * 2147483647 + seed * 1274126177
        n = (n ^ (n >> 13)) * 1274126177
        return ((n ^ (n >> 16)) & 0xffff).astype(F) / 32767.5 - 1
    def l(a, b, u):
        return a + (b - a) * u
    x, y, w = t[..., 0], t[..., 1], t[..., 2]
    return l(l(l(h(0, 0, 0), h(1, 0, 0), x), l(h(0, 1, 0), h(1, 1, 0), x), y), l(l(h(0, 0, 1), h(1, 0, 1), x), l(h(0, 1, 1), h(1, 1, 1), x), y), w)


def tint(mask, colour, amount):
    a = (mask * amount)[..., None]
    img[:] = img * (1 - a) + colour * a


helm, plate, cloth = idx == HELM, idx == PLATE, idx == CLOTH
soil = world_noise(38, 1) * .6 + world_noise(95, 2) * .4
tint(helm * step(soil + np.clip((1.80 - pos[..., 2]) * 5, 0, .7), .66, .14), tone("base", 1.6), .5)
tint(helm * step(world_noise(210, 3), .86, .05), tone("base", .8), .7)
tint(plate * step(soil, .40, .22), tone("base", .4), .5)
tint(plate * step(world_noise(170, 4), .87, .05), tone("metal", 1), .45)
tint(plate * step(world_noise(240, 5), .86, .05), tone("base", .16), .7)
tint((cloth | (idx == WEB)) * step(world_noise(60, 6) + .3 * world_noise(200, 7), .84, .1), tone("base", .7), .35)

# Two rims, cold from behind the head and ember from the tube.
rim = step(lum["cold"] * (1 + .25 * brush), .42, .16) * body
tint(rim * (1 - low * .7), tone("metal", 1.15), .62)
warm = step(lum["warm"] * (1 + .25 * brush), .30, .16) * body
tint(warm * (1 - low), tone("light", 1.5), .75)
# Hard highlight on shell and plate.
cam = np.array((-1.42, -2.75, 1.22), F)
v = cam - pos
v /= np.linalg.norm(v, axis=-1, keepdims=True) + 1e-6
l = np.array((1.0, -1.9, 3.3), F) - pos
l /= np.linalg.norm(l, axis=-1, keepdims=True) + 1e-6
h = v + l
h /= np.linalg.norm(h, axis=-1, keepdims=True) + 1e-6
spec = np.clip((nrm * h).sum(-1), 0, 1)
tint(plate * high * step(spec + .02 * brush, .965, .012), tone("base", 4.2), .8)
tint(((idx == PIPE) | (idx == SINEW) | (idx == WEB)) * low * step(spec + .02 * brush, .955, .02), tone("metal", 1.4), .65)

# Hatching in the half shade: short strokes that follow one direction per material.
yy, xx = np.mgrid[0:H, 0:W].astype(F)
for m, ang, gap in ((helm, 1.1, 9), (cloth, .95, 10), (plate, 2.2, 9)):
    u = (xx * np.cos(ang) + yy * np.sin(ang)) / (gap * K) + grid(60, 9) * .8
    along = grid(30, 12)
    band = step(key, .27, .1) * (1 - step(key, .46, .12))
    stroke = step(np.abs((u % 1) - .5), .42, .1) * (along > -.1)
    tint(m * stroke * band * deep, tone("ink", .5), .55)

# Ink. Edges are read with a trembling sample point, so the line is drawn and not ruled.
def edges(r):
    dy, dx = max(1, round(r)), max(1, round(r))
    e_id, e_z, e_n = np.zeros((H, W), F), np.zeros((H, W), F), np.zeros((H, W), F)
    lap = np.abs(shift(z, 0, dx) + shift(z, 0, -dx) - 2 * z) + np.abs(shift(z, dy, 0) + shift(z, -dy, 0) - 2 * z)
    e_z = lap / (z * .0016 * r / K + 1e-6)
    for a, b in ((0, dx), (dy, 0), (dy, dx), (dy, -dx)):
        e_id = np.maximum(e_id, (idx != shift(idx, a, b)).astype(F))
        e_n = np.maximum(e_n, 1 - (nrm * shift(nrm, a, b)).sum(-1))
    return e_id, e_z, e_n


thin, bold = edges(1.0 * K), edges(2.6 * K)
line = np.maximum(step(thin[1], 7, 5), step(thin[2], .42, .3))
line = np.maximum(line, thin[0])
heavy = np.maximum(bold[0], step(bold[1], 11, 6))
weight = step(grid(80, 14) + .8 * (1 - low), .35, .5)
ink = np.maximum(line * .92, heavy * weight)
jy, jx = (grid(38, 15) * 1.6 * K), (grid(38, 16) * 1.6 * K)
yi, xi = np.clip(np.rint(yy + jy), 0, H - 1).astype(int), np.clip(np.rint(xx + jx), 0, W - 1).astype(int)
ink = blur(ink[yi, xi], .55 * K)
back = (idx >= WALL) | (idx == 0)
tint(np.clip(ink, 0, 1) * ~back, tone("ink", .3), .96)
tint(np.clip(ink, 0, 1) * back, tone("ink", .1), .8)

# Stencils lie on the surface: planar pictures on a point, normal and up vector.
def stamp(target, at, normal, up, size, text, colour, amount=.75):
    n = np.array(normal, F) / np.linalg.norm(normal)
    r = np.cross(np.array(up, F), n)
    r /= np.linalg.norm(r)
    u = np.cross(n, r)
    d = pos - np.array(at, F)
    a, b = (d @ r) / size, (d @ u) / size
    m = target & (np.abs(d @ n) < .05) & ((nrm @ n) > .25)
    worn = world_noise(260, 8) > -.45
    for i, ch in enumerate(text):
        rows = {"0": "111101101101111", "1": "010110010010111", "2": "111001111100111", "3": "111001111001111", "4": "101101111001001", "5": "111100111001111", "6": "111100111101111", "7": "111001001010010", "8": "111101111101111", "9": "111101111001111", "K": "101101110101101", "V": "101101101101010", "-": "000000111000000", "|": "010010010010010", "/": "001001010100100", "=": "111111111111111", "<": "001010100010001"}.get(ch, "0" * 15)
        cx, cy = np.floor((a - i * .8) / .2).astype(int), np.floor((.5 - b) / .2).astype(int)
        ok = (cx >= 0) & (cx < 3) & (cy >= 0) & (cy < 5)
        hit = np.zeros((H, W), bool)
        bits = np.array([c == "1" for c in rows]).reshape(5, 3)
        hit[ok] = bits[cy[ok], cx[ok]]
        tint((m & hit & worn).astype(F), colour, amount)


white, black = WHITE, tone("ink", 1)
stamp(plate, (-.365, -.035, 1.475), (-1, -.4, .1), (0, 0, 1), .017, "K-37", white)
stamp(plate, (-.15, -.17, 1.435), (-.5, -1, .2), (0, 0, 1), .011, "0447", white, .6)
stamp(helm, (-.085, -.17, 1.815), (-1, -.5, .4), (0, 0, 1), .012, "|||=", black, .7)
stamp(helm, (-.085, -.17, 1.80), (-1, -.5, .4), (0, 0, 1), .009, "0037", black, .7)
stamp(idx == WEB, (-.08, -.19, 1.075), (-.2, -1, 0), (0, 0, 1), .012, "=|/", white, .5)
stamp(cloth, (-.40, .02, 1.33), (-1, -.4, 0), (0, 0, 1), .010, "37/02", white, .4)

# Lamps bleed, the ground dissolves into haze, ash in the air.
glow = np.zeros((H, W), F)
glow[idx == NEON] = 1
hot = (idx == EMBER).astype(F)
haze = blur(glow, 26 * K) * 5 + blur(glow, 90 * K) * 11
img += haze[..., None] * tone("light", 1) * .55
img += (blur(hot, 6 * K) * 1.6 + blur(hot, 22 * K) * 3.4)[..., None] * tone("light", 1.4)
fog = np.clip((yy / H - .80) / .24, 0, 1) ** 1.5 * (.85 + .2 * grid(170, 20, (2.4, 1)))
img = img * (1 - fog[..., None]) + tone("second", .3) * fog[..., None]
veil = np.exp(-(((xx / W - .56) / .34) ** 2 + ((yy / H - .46) / .30) ** 2)) * back
img += veil[..., None] * tone("second", .55) * .9
for i in range(int(150)):
    x, y, s = rng.integers(0, W), rng.integers(0, H), rng.uniform(.6, 2.2) * K
    y0, x0 = max(0, int(y - 4 * K)), max(0, int(x - 4 * K))
    sy, sx = np.mgrid[y0:min(H, y0 + int(9 * K) + 1), x0:min(W, x0 + int(9 * K) + 1)]
    a = np.exp(-(((sx - x) * .9 + (sy - y) * .4) ** 2 + ((sy - y) * 1.4) ** 2) / (s * s))[..., None]
    c = tone("light", 1.5) * 1.2 if i % 9 == 0 else tone("metal", .7) * .5
    img[y0:y0 + sy.shape[0], x0:x0 + sy.shape[1]] += a * c
r = np.hypot((xx / W - .5) * 1.1, yy / H - .47)
img *= (1 - np.clip((r - .33) * 1.25, 0, .82))[..., None]
img *= (1 + rng.normal(0, .03, (H, W, 1))).astype(F)
img = np.clip(img, 0, 1)
out = np.where(img <= .0031308, img * 12.92, 1.055 * img ** (1 / 2.4) - .055)
spec_ = oiio.ImageSpec(W, H, 3, "uint8")
o = oiio.ImageOutput.create(os.path.join(D, "ink.png"))
o.open(os.path.join(D, "ink.png"), spec_)
o.write_image((out * 255 + .5).astype(np.uint8))
o.close()
print("ink.png", W, H)
