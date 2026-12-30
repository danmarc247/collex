"""Panel sphere: black plates over a hot red core, cold edges, discharge into a slab of light, slices of the picture shifted.

blender -b -t 10 -P assets-src/looks/panel_sphere.py -- <out dir> [scale]
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *

reset()
rng = np.random.default_rng(33)
core = material("Core", 0x552420, .30, .45, Coat_Weight=.4, Coat_Roughness=.2)
bump(core, 9, .9, 8, (1, 1, 2.2), distance=.05)
bump(core, 60, .9, 5, (1, 1, 3), distance=.01)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.90, segments=160, ring_count=90)
hot = bpy.context.object
hot.data.materials.append(core)
hot.data.shade_smooth()
plain = bump(material("Plate", 0x1c1e23, .36, .8), 70, .05)
woven = bump(material("Woven plate", 0x241c1c, .42, .7), 34, .9, 0, (1, 1, 1.7), "ShaderNodeTexVoronoi", .02)
cold = emit("Edge", 0x4ff0f0, 3.2)
at = lambda la, lo, r: np.array((np.cos(la) * np.sin(lo), -np.cos(la) * np.cos(lo), np.sin(la))) * r


def tile(la, lb, oa, ob, lo, hi, bag):
    """Curved plate between two radii"""
    v, f = bag
    n, k = len(v), 5
    for r in (hi, lo):
        for i in range(k):
            for j in range(k):
                v.append(at(la + (lb - la) * i / (k - 1), oa + (ob - oa) * j / (k - 1), r))
    g = lambda s, i, j: n + s * k * k + i * k + j
    for i in range(k - 1):
        for j in range(k - 1):
            f.append((g(0, i, j), g(0, i, j + 1), g(0, i + 1, j + 1), g(0, i + 1, j)))
    for m in range(k - 1):
        f += [(g(0, 0, m), g(1, 0, m), g(1, 0, m + 1), g(0, 0, m + 1)), (g(0, k - 1, m + 1), g(1, k - 1, m + 1), g(1, k - 1, m), g(0, k - 1, m)),
              (g(0, m + 1, 0), g(1, m + 1, 0), g(1, m, 0), g(0, m, 0)), (g(0, m, k - 1), g(1, m, k - 1), g(1, m + 1, k - 1), g(0, m + 1, k - 1))]


bags = {k: ([], []) for k in ("plain", "woven", "edge", "busy")}
rows = np.linspace(-1.42, 1.42, 10)
for la, lb in zip(rows, rows[1:]):
    n = max(4, int(round(19 * np.cos((la + lb) / 2))))
    off = rng.random() * .3
    for i in range(n):
        oa, ob = (off + i) * 2 * np.pi / n, (off + i + 1) * 2 * np.pi / n
        mid = at((la + lb) / 2, (oa + ob) / 2, 1)
        near = np.hypot(mid[0] - .06, mid[2] + .06) if mid[1] < 0 else 9
        if rng.random() < (.96 if near < .34 else .50 if near < .56 else .08):
            continue
        cut = [(la, lb, oa, ob)]
        if rng.random() < .45:
            m = oa + (ob - oa) * rng.uniform(.3, .7)
            cut = [(la, lb, oa, m), (la, lb, m, ob)]
        elif rng.random() < .35:
            m = la + (lb - la) * rng.uniform(.3, .7)
            cut = [(la, m, oa, ob), (m, lb, oa, ob)]
        for a, b, c, d in cut:
            g, h = .010, .012 / max(.2, np.cos((a + b) / 2))
            hi = rng.choice((.985, 1.0, 1.02, 1.05))
            kind = rng.choice(("plain", "woven", "busy"), p=(.42, .33, .25))
            tile(a + g, b - g, c + h, d - h, .925, hi, bags[kind])
            if mid[1] < .1 and rng.random() < .26:
                if rng.random() < .6:
                    e = c + h if rng.random() < .5 else d - h
                    tile(a + g * 2, b - g * 2, e - .0065 / np.cos((a + b) / 2), e + .0065 / np.cos((a + b) / 2), hi - .02, hi + .008, bags["edge"])
                else:
                    e = a + g if rng.random() < .6 else b - g
                    tile(e - .006, e + .006, c + h * 2, d - h * 2, hi - .02, hi + .008, bags["edge"])
parts = [hot]
for k, m in (("plain", plain), ("woven", woven), ("edge", cold), ("busy", plain)):
    o = mesh(k, *bags[k], m)
    if k == "edge":
        continue
    parts.append(o)
    if k == "busy":
        parts += works(o, (.004, .022))
for o in D.objects:
    o.select_set(o in parts)
bpy.context.view_layer.objects.active = hot
bpy.ops.object.join()
ball = bpy.context.object
ball.name = "Sphere"
for x, y, z, k in ((-4.75, 12, -.25, .86), (3.15, 12, -.25, .84), (4.35, 12, 1.92, .42)):
    twin = D.objects.new("Twin", ball.data)
    twin.location, twin.scale, twin.rotation_euler = (x, y, z), (k, k, k), (0, 0, rng.uniform(-.2, .2))
    bpy.context.scene.collection.objects.link(twin)
    lamp((x + .15 * k, y - 1.7 * k, z - .05), (x, y, z), 0xff5a48, 55 * k * k, .25)
    lamp((x - 1, y - 2, z + 3), (x, y, z), 0x8890a0, 60, 2)
# Slab of light.
v, u = np.mgrid[0:200, 0:1600].astype(F)
u, v = np.abs(u / 800 - 1) * 5, v / 199
heat = 3.2 * np.exp(-(u / .80) ** 2) + .30 * np.exp(-u / 1.3)
band = np.exp(-((v - .52) / .13) ** 2) * np.clip((u - .5) * 1.2, 0, 1)
slab = heat[..., None] * (lin(0xf4f0ff) * (1 - band[..., None]) + lin(0xff1020) * band[..., None] * 1.7)
slab *= np.clip(np.minimum(v * 9, (1 - v) * 14), .0, 1)[..., None]
quad("Slab", [(-5, -1.62, -1.02), (5, -1.62, -1.02), (5, .12, -1.02), (-5, .12, -1.02)], picture("Slab light", slab))


def bolt(a, b, thick, rough=.20, depth=0):
    """Discharge: a path halved again and again, with branches"""
    p = [np.array(a, float), np.array(b, float)]
    amp = np.linalg.norm(p[1] - p[0]) * rough
    for _ in range(6):
        q = [p[0]]
        for c, d in zip(p, p[1:]):
            q += [(c + d) / 2 + rng.normal(size=3) * amp * (1, .3, 1), d]
        p, amp = q, amp * .52
    out = [[(c, thick * (1 - .55 * i / len(p))) for i, c in enumerate(p)]]
    if depth < 3:
        for i in rng.integers(6, len(p) - 6, 3 - depth):
            way = p[-1] - p[i]
            end = p[i] + way * rng.uniform(.3, .75) + rng.normal(size=3) * np.linalg.norm(way) * (.45, .05, .25)
            out += bolt(p[i], end, thick * .5, rough, depth + 1)
    return out


white, violet, red = emit("Discharge", 0xe8e4ff, 7), emit("Discharge violet", 0xc030ff, 3.5), emit("Discharge red", 0xff1a18, 4)
main, tint, low = [], [], []
for s in (-1, 1):
    for k in range(4):
        x = s * rng.uniform(.62, .93)
        z = -rng.uniform(.12, .55)
        main += bolt((x, -.42, z), (s * rng.uniform(.35, .85), -.75, -1.01), rng.uniform(.6, 1.1))
    for k in range(2):
        a = (s * rng.uniform(.4, .7), -.8, -.82)
        tint += bolt(a, (s * rng.uniform(.9, 1.2), -.8, -.97), .7)
        low += bolt(a, (s * rng.uniform(.95, 1.25), -.85, -.84), .7)
for l, m in ((main, white), (tint, violet), (low, red)):
    curves("Discharge", l, .0042, m, 1)
lamp((.34, -1.42, .20), (.0, 0, -.08), 0xffa090, 15, .22)
lamp((-.30, -1.3, -.42), (0, 0, -.2), 0xff5040, 4, .2)
lamp((-.05, -1.2, .30), (0, 0, .2), 0xff3a2a, 3, .2)
lamp((0, -1.0, 4), (0, 0, 0), 0xc8d4e8, 300, 2.5)
lamp((-4, -3, 1.6), (0, 0, 0), 0x8896b0, 260, 2)
lamp((4, 1.5, 1.5), (0, 0, 0), 0x9aa8c8, 330, 2)
cam = camera((0, -8.6, 0), (0, 0, 0), 70)
cam.data.dof.use_dof, cam.data.dof.focus_distance, cam.data.dof.aperture_fstop = True, 7.8, .55
img = shoot("panel_sphere", 1920, 1080, 96, 5)
s = Signal(img, 14)
s.i = np.minimum(s.i, 12)
X, Y = s.x / s.w, s.y / s.h
s.i += (.010 * np.exp(-((X - .5) / .42) ** 2 - ((Y - .45) / .5) ** 2))[..., None] * np.array((1, 1, 1.05), F)
s.bloom(.16, (5, 26, 100), .9)
ice = lin(0x3aa0ff)
s.star(.497, .106, ice, 2.0, 170, 8, 260)
s.star(.718, .515, ice, 2.0, 90, 10, 60)
s.star(.268, .366, ice, 1.1, 90, 5)
s.star(.243, .376, lin(0xff1020), .8, 30, 4)
s.star(.302, .378, lin(0x20ff60), .5, 60, 4)
# Whole slices leave their place; the three channels follow at their own pace.
shift, gap = np.zeros(s.h, F), np.full(s.h, 1.4, F)
for a, b, d, g in ((.083, .100, -26, 10), (.213, .240, 44, 18), (.240, .292, 0, 46), (.357, .372, -60, 30), (.372, .397, 30, 70), (.528, .553, -34, 42), (.555, .615, 26, 58), (.698, .716, -52, 34), (.80, .835, 18, 40), (.835, .868, -16, 66)):
    r = slice(int(a * s.h), int(b * s.h))
    shift[r], gap[r] = d, g
torn = (gap > 3)[:, None] & (X > .05)
s.roll(shift)
s.split(1.2 + (gap - 1.4) * .42)
s.drag((torn & (s.lum() > .5)).astype(F), 14 + gap * .5, 1, .22)
s.drag((torn & (s.lum() > .5)).astype(F), 10 + gap * .4, -1, .15)
for y in (.549, .712, .7155):
    s.i[int(y * s.h):int(y * s.h) + s.px(6)] *= .05
s.i[..., 1] *= .97
s.weave(4, .22, False)
s.vignette(.75)
s.grain(.03)
save(s.i, "panel_sphere")
