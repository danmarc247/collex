"""Contour bust: a head read by a failing line scanner. Every line is a real curve, one upright cut through the body.

blender -b -t 10 -P assets-src/looks/contour_bust.py -- <out dir> [scale]
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *
from mathutils.bvhtree import BVHTree

reset()
body = human(.55)
co = crown(body)
top = co[:, 2].max()
bvh = BVHTree.FromPolygons([tuple(v) for v in co.astype(float)], [tuple(p.vertices) for p in body.data.polygons])
D.objects.remove(body)
rng = np.random.default_rng(12)
red, dim = emit("Line", 0xff0806, 6), emit("Dust", 0xff0806, 3.4)
T = .47
X, Z = np.concatenate([np.arange(-.235, -.09, .0125), np.arange(-.088, .089, .0056), np.arange(.0925, .236, .0125)]), np.linspace(top - .52, top + .01, 640)
front = np.full((len(X), len(Z)), np.nan)
for i, x in enumerate(X):
    for j, z in enumerate(Z):
        hit = bvh.ray_cast(Vector((float(x), -2, float(z))), Vector((0, 1, 0)))
        if hit[0] is not None and hit[0].y < .05:
            front[i, j] = -hit[0].y
# The reading slips in steps: the same height slips on every line.
n = len(Z)
jag = np.interp(np.arange(n), np.arange(0, n, 5), rng.normal(size=len(range(0, n, 5)))) * .0021
j = 0
while j < n:
    m = int(rng.uniform(12, 60))
    jag[j:j + m] += rng.normal() * (.0075 if rng.random() < .3 else .0012)
    j += m
jag = np.convolve(np.pad(jag, 2, mode="edge"), np.ones(5) / 5, "valid")
solid, dust = [], []
for i, x in enumerate(X):
    run = []
    def close():
        if len(run) < 6:
            return
        weak = x < -.03 and rng.random() < .4
        if weak:
            dust.extend((q[0] + rng.normal() * .0012, q[2]) for q in run[::3])
        else:
            solid.append(list(run))
    for j, z in enumerate(Z):
        d = front[i, j]
        # A band of slices has no data, and the reading loses the crown on the weak side.
        void = -.034 + .010 * np.sin(z * 23) < x < -.004 + .012 * np.sin(z * 19 + 1)
        # The body gets every third line of the head.
        lost = x < -.02 and z > top - .022 or abs(x) < .09 and i % 3 and z < top - .262 + .03 * np.sin(i)
        if np.isnan(d) or void or lost or run and abs(d - last) > .07:
            close()
            run = []
        if not (np.isnan(d) or void or lost):
            run.append((x * np.cos(T) + d * np.sin(T) + jag[j], 0, z))
            last = d
    close()
walk = np.cumsum(rng.normal(size=n)) * .0021
walk -= np.linspace(0, walk[-1], n)
line = [((.335 + walk[j] * .7 + jag[j] * .8, 0, z), 1.35) for j, z in enumerate(Z)]
curves("Scan", solid + [line], .00086, red, 1)
mid = top - .195
for _ in range(900):
    x = rng.beta(1, 1.6) * .42 - .43
    dust.append((x, rng.uniform(mid - .25, mid + .25)))
for z, a in ((mid - .045, .05), (mid + .24, .06), (mid - .16, -.05)):
    dust += [(x, z + a * (x + .4)) for x in np.arange(-.44, rng.uniform(-.16, -.02), .0042) if rng.random() < .86]
v, f = [], []
for x, z in dust:
    r, m = rng.uniform(.0007, .0013), len(v)
    v += [(x + r * np.cos(a), .001, z + r * np.sin(a)) for a in np.arange(6) * np.pi / 3]
    f.append(tuple(range(m, m + 6)))
mesh("Points", v, f, dim)
cam = camera((.045, -3, mid), (.045, 0, mid), 98)
cam.data.type, cam.data.ortho_scale = "ORTHO", .76
img = shoot("contour_bust", 1920, 1080, 48, 0)
s = Signal(img, 8)
s.i = np.minimum(s.i, 1.6)
s.bloom(.30, (4, 16, 60), .15)
s.roll(s.bands(2, 10, .05) * 5)
s.i[..., 1:] *= .4
s.vignette(.35)
s.grain(.03)
save(s.i, "contour_bust")
