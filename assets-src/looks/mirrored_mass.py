"""Mirrored mass: pale blocks hanging into a black void, worn and rippled, bars of light running outwards. Exactly symmetric.

blender -b -t 10 -P assets-src/looks/mirrored_mass.py -- <out dir> [scale]
"""
import os
import sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "../../scripts/blender")]
from stage import *
from sdf_kit import fbm, noise

reset()
rng = np.random.default_rng(41)
pale = bump(material("Pale", 0xe4dcf2, .5), 160, .25)
worn = bump(material("Worn", 0xb8b2cc, .42, .3), 220, .35)
black = material("Black", 0x050608, .35, .3)
STEP = .0022 if SCALE > .7 else .004


def cloth(name, x0, x1, z0, z1, y, relief, holes, ripple, seed, mat=pale):
    """Front of one block: crumpled skin with holes; the lower end runs in fine waves"""
    xs, zs = np.arange(x0, x1 + STEP / 2, STEP), np.arange(z0, z1, STEP)
    gx, gz = np.meshgrid(xs, zs)
    p = np.stack([gx, gz, np.full_like(gx, seed * 3.7)], -1).astype(F)
    warp = np.stack([fbm(p, 6, 3, 5), fbm(p, 6, 3, 9), np.zeros_like(gx)], -1).astype(F)
    q = p + warp * F(.09)
    ridge = 1 - np.abs(fbm(q * vec3(1, .55, 1), 13, 4, seed))
    fine = fbm(q, 60, 3, seed + 2)
    low = np.exp(-(gz - z0) / ripple) if ripple else 0 * gx
    # Two sets of rings cross: the waves of a picture taken off a screen.
    r1, r2 = np.hypot(gx + .02, gz - z0 - .20), np.hypot(gx - .30, gz - z0 + .07)
    wave = np.sin(r1 * 330 + 5 * warp[..., 0]) * np.clip(np.sin(r2 * 60) + .5, 0, 1)
    d = relief * (ridge * .9 + fine * .22) * (1 - .75 * low) + .0046 * wave * np.clip(low * 1.6, 0, 1)
    v = np.stack([gx, y - d, gz], -1).reshape(-1, 3)
    hole = (fbm(q, 9, 4, seed + 20) + .55 * fine * 1.2 > holes(gx, gz))
    n, m = gx.shape
    i, j = np.mgrid[0:n - 1, 0:m - 1]
    a = (i * m + j)[~hole[:-1, :-1]]
    f = np.stack([a, a + 1, a + m + 1, a + m], -1)
    return mesh(name, v, f.tolist(), mat, smooth=True)


vec3 = lambda *a: np.array(a, F)
def box(x0, x1, z0, z1, y0, y1, mat):
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    return mesh("Block", v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat)


rise = lambda a, b, lo, hi: lambda x, z: lo + (hi - lo) * np.clip((b - z) / (b - a), 0, 1)
center = lambda x, z: .30 + .9 * np.clip((.62 - z) / .5, 0, 1) - .62 * np.exp(-((z - .90) / .16) ** 2) - .12 * np.exp(-(x / .03) ** 2)
cloth("Core", 0, .103, -.255, .98, -.05, .060, center, .16, 1)
cloth("Second", .100, .205, -.235, .98, -.03, .040, lambda x, z: .62 + .5 * np.clip((.75 - z) / .3, 0, 1) - .5 * np.exp(-((z - .95) / .12) ** 2), .10, 2)
cloth("Third", .200, .308, -.08, .98, .0, .042, rise(.3, .95, .85, .36), .16, 3)
cloth("Fourth", .303, .408, .02, .98, .04, .050, lambda x, z: .55 - .75 * np.exp(-((z - .40) / .09) ** 2), .10, 4)
cloth("Fifth", .400, .66, .18, .98, .08, .075, lambda x, z: .10 + .55 * np.clip((z - .18) / .55, 0, 1), 0, 5, worn)
for x0, x1, z0, z1, y in ((0, .10, -.18, .97, .02), (.10, .205, -.18, .97, .04), (.205, .308, -.02, .97, .06), (.303, .40, .02, .97, .10), (.40, .7, .2, .97, .16)):
    box(x0, x1, z0, z1, y, y + .25, black)
# Dark cubes at the steps, their edges caught by light.
for x0, x1, z0, z1, y in ((.303, .400, -.075, .025, -.02), (.100, .204, -.245, -.165, -.085), (.303, .398, .44, .535, -.01), (.0, .040, -.225, -.150, -.12)):
    o = box(x0, x1, z0, z1, y, y + .1, material("Cube", 0x15151c, .3, .6))
    b = o.modifiers.new("Edge", "BEVEL")
    b.width, b.segments = .016, 3
edge = emit("Needle", 0xeee6ff, 1.6)
curves("Needle", [[((0, -.14, -.145), .1), ((0, -.14, -.19), 1.), ((0, -.14, -.215), .3)], [((0, -.10, -.27), .2), ((0, -.10, -.33), 1.1), ((0, -.10, -.36), .2)]], .0028, edge)
cloth("Fang", .045, .104, -.385, -.262, -.05, .03, lambda x, z: .9 - 2.4 * np.clip(-(z + .30) - (x - .045) * 1.1, 0, 1) * 9, .05, 8, worn)
# Small works on the outer blocks (plug-in), half hidden under the skin.
base = [box(x, x + .05, z, z + .08, .02, .06, worn) for x, z in ((.42, .30), (.46, .46), (.41, .62), (.48, .80), (.44, .20))]
for o in base:
    works(o, (.004, .02))
# Bars along the line of sight: they run outwards from one point behind the mass.
VP = .30
v, f, vb, fb = [], [], [], []
for _ in range(5200):
    a = np.radians(rng.uniform(19, 96))
    # Nearly empty in the lower middle, dense at the sides.
    if rng.random() > np.clip((np.degrees(a) - 19) / 26, .05, 1):
        continue
    r = rng.uniform(.50, 1.5)
    x, z = r * np.sin(a), VP - r * np.cos(a)
    y0 = rng.uniform(-1.55, 1.4)
    n = rng.choice((.05, .14, .4), p=(.45, .4, .15)) * rng.uniform(.6, 1.4)
    t, h = rng.uniform(.0015, .008), rng.uniform(.0015, .006)
    bag, faces = (vb, fb) if rng.random() < .22 else (v, f)
    m = len(bag)
    bag += [(x + i * t, y0 + j * n, z + k * h) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    faces += [tuple(m + q for q in s) for s in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
mesh("Bars", v, f, worn)
mesh("Bright bars", vb, fb, emit("Bar", 0xdcd4f0, .55))
for x in (-1.6, .5, 1.9):
    lamp((x, -1.6, 1.1), (.15, 0, .3), 0xf0e6ff, 9, .35)
lamp((.9, -.7, -.5), (.1, 0, -.1), 0xd8d0ff, 2.4, .10)
lamp((1.6, -1.2, -.2), (.8, .2, -.6), 0xe8e0ff, 22, .5)
c = camera((0, -2, VP), (0, 0, VP), 50, (0, 0))
c.data.sensor_fit, c.data.sensor_height = "VERTICAL", 24
c.data.lens = 24 * 2 / 1.92
c.data.shift_y = -VP / 1.92
img = shoot("mirrored_mass", 1080, 1920, 72, 4)
s = Signal(img, 23, 1080)
l = s.lum()
half = s.w // 2
l = np.concatenate([l[:, half:][:, ::-1], l[:, half:]], 1)
X, Y = np.abs(s.x / s.w - .5), s.y / s.h
# Hard tones and speckle, the same on both sides.
r = s.r.random((s.h, half)).astype(F)
r = np.concatenate([r[:, ::-1], r], 1)[:, :s.w]
soft = s.blur(l, 10)
t = l / (l + .42) * 1.42
t = t + (r - .5) * (.55 * np.clip(t * 3, 0, 1) * np.clip(1.5 - t, 0, 1))
grid = .035 * np.sin(np.pi * s.y / max(2, s.px(2.4)))
t = np.clip(t + grid * (t > .1), 0, 1.12)
t = np.where(t < .16, t * .25, t)
k = np.array((0, .22, .45, .72, 1.0, 1.12))
stops = np.stack([lin(q) for q in (0x010506, 0x23242f, 0x64637c, 0xb0aeca, 0xe8dcf6, 0xf6eeff)])
s.i = np.stack([np.interp(t, k, stops[:, q]) for q in range(3)], -1).astype(F)
save(s.i, "mirrored_mass")
