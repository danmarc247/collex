"""Small loose parts for the floor of every Zone.

    blender -b -t 4 --python-exit-code 1 -P scripts/blender/litter.py            # writes litter.kit
    blender -b -t 4 --python-exit-code 1 -P scripts/blender/litter.py -- sheet   # and a contact sheet

Millimetres, +Y up, the part lies on y = 0. A part has 24 to 120 triangles and is lower than
69 mm, so that even the largest copy stays below 12 cm. Every face carries a paint slot (0 body, 1 inside or cut edge, 2 small mark); the colours come per Zone from
`src/game/view/level/litter/litterTable.data.ts`. Shade against the part itself and the floor is baked per corner.
"""
import bpy, json, random, sys
from math import atan2, cos, pi, sin
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[2]
out = root / 'src/game/view/level/litter/litter.kit'
cache = Path.home() / '.cache/collex/litter'
cache.mkdir(parents=True, exist_ok=True)
parts = {}
now = None
rnd = random.Random(1)


def begin(name):
    global now, rnd
    now = parts[name] = {'v': [], 'f': [], 's': []}
    rnd = random.Random(name)


def add(verts, faces, slot=0, at=(0, 0, 0), yaw=0.0, roll=0.0, pitch=0.0):
    """Adds a piece: roll about x, pitch about z, then yaw about y, then moved. `slot` may differ per face."""
    k = len(now['v'])
    for x, y, z in verts:
        y, z = y * cos(roll) - z * sin(roll), y * sin(roll) + z * cos(roll)
        x, y = x * cos(pitch) - y * sin(pitch), x * sin(pitch) + y * cos(pitch)
        x, z = x * cos(yaw) + z * sin(yaw), -x * sin(yaw) + z * cos(yaw)
        now['v'].append((x + at[0], y + at[1], z + at[2]))
    for i, f in enumerate(faces):
        s = slot[i] if isinstance(slot, list) else slot
        for j in range(1, len(f) - 1):
            now['f'].append((k + f[0], k + f[j], k + f[j + 1]))
            now['s'].append(s)


def slab(outline, h, top=0, side=1, inset=0.0, **place):
    """A flat piece with a visible broken edge. Its underside is never seen."""
    n = len(outline)
    cx, cz = sum(p[0] for p in outline) / n, sum(p[1] for p in outline) / n
    v = [(x, 0, z) for x, z in outline]
    v += [(x + (cx - x) * inset, h, z + (cz - z) * inset) for x, z in outline]
    f = [tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    add(v, f, [top] + [side] * n, **place)


def shard(r, n=5, rough=.35):
    """Outline of a broken piece."""
    turn = rnd.random() * 2 * pi
    return [((r * (1 - rough * rnd.random())) * cos(turn + 2 * pi * (i + rnd.uniform(-.25, .25)) / n),
             (r * (1 - rough * rnd.random())) * sin(turn + 2 * pi * (i + rnd.uniform(-.25, .25)) / n) * .8)
            for i in range(n)]


def rod(points, r, n=5, slot=0, cut=None, caps=True, **place):
    """A cable, wire or stem. `cut` is the slot of its two ends."""
    pts = [Vector(p) for p in points]
    v, ref = [], Vector((0, 1, 0))
    for k, p in enumerate(pts):
        along = (pts[min(k + 1, len(pts) - 1)] - pts[max(0, k - 1)]).normalized()
        side = along.cross(ref)
        side = side.normalized() if side.length > 1e-4 else along.orthogonal().normalized()
        up = side.cross(along).normalized()
        size = r[k] if isinstance(r, (list, tuple)) else r
        v += [tuple(p + size * (up * cos(2 * pi * j / n) + side * sin(2 * pi * j / n))) for j in range(n)]
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j)
         for i in range(len(pts) - 1) for j in range(n)]
    s = [slot] * len(f)
    if caps:
        f += [tuple(range(n)), tuple(range((len(pts) - 1) * n, len(pts) * n))]
        s += [slot if cut is None else cut] * 2
    add(v, f, s, **place)


def lathe(profile, n=8, slots=None, arc=2 * pi, squash=1.0, **place):
    """Turned about x. `profile` holds (x, radius); a radius of 0 closes the end."""
    whole = arc > 2 * pi - 1e-6
    m = n if whole else n + 1
    v = [(x, r * cos(arc * j / n) * squash, r * sin(arc * j / n)) for x, r in profile for j in range(m)]
    f, s = [], []
    for i in range(len(profile) - 1):
        for j in range(n):
            a, b = i * m + j, i * m + (j + 1) % m
            c, d = b + m, a + m
            f.append((a, b, c) if profile[i + 1][1] == 0 else (a, c, d) if profile[i][1] == 0 else (a, b, c, d))
            s.append(slots[i] if slots else 0)
    add(v, f, s, **place)


def sheet(nu, nv, at_uv, slot=0, **place):
    """A bent sheet: `at_uv(u, v)` with both from 0 to 1. `slot` may be a function of the cell."""
    v = [at_uv(i / nu, j / nv) for i in range(nu + 1) for j in range(nv + 1)]
    f, s = [], []
    for i in range(nu):
        for j in range(nv):
            a = i * (nv + 1) + j
            f.append((a, a + 1, a + nv + 2, a + nv + 1))
            s.append(slot(i, j) if callable(slot) else slot)
    add(v, f, s, **place)


T = (1 + 5 ** .5) / 2
ICO = [Vector(p).normalized() for p in [(-1, T, 0), (1, T, 0), (-1, -T, 0), (1, -T, 0), (0, -1, T), (0, 1, T),
                                        (0, -1, -T), (0, 1, -T), (T, 0, -1), (T, 0, 1), (-T, 0, -1), (-T, 0, 1)]]
ICO_F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6),
         (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10),
         (8, 6, 7), (9, 8, 1)]


def lump(r, flat=.6, rough=.3, cut=.25, **place):
    """A chip of stone or slag. `cut` is the share of fresh, lighter faces."""
    v = []
    for p in ICO:
        k = r * (1 - rough * rnd.random())
        v.append((p.x * k, max(0, (p.y * flat + flat * .75) * k), p.z * k * .8))
    add(v, ICO_F, [1 if rnd.random() < cut else 0 for _ in ICO_F], **place)


def ground(reach, n):
    """Places for the pieces of a small group, far enough apart to be told from each other."""
    spots = []
    while len(spots) < n:
        a, d = rnd.random() * 2 * pi, reach * rnd.random() ** .5
        p = (d * cos(a), d * sin(a))
        if all((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 > (reach * .62) ** 2 for q in spots) or rnd.random() < .02:
            spots.append(p)
    return spots


# ---- Sector I: a wet street, a media deck, an archive of blueprints
begin('cable_end')
rod([(-150, 14, 6), (-92, 14, 34), (-20, 14, 22), (44, 14, -26), (100, 18, -30)], 13, 5, 0, 1)
for a in range(3):
    s = (a - 1) * 9
    rod([(98, 18, -30 + s * .5), (134, 20 + 5 * (a == 1), -26 + s * 1.7), (160, 9, -20 + s * 2.6)], 4.5, 3, 2 if a else 1)
rod([(28, 6, 46), (62, 6, 68)], 6, 3, 2)
begin('tile_shard')
for r, x, z, t in [(86, -30, 0, 0), (52, 74, 34, 1), (38, 62, -52, 0), (24, -98, 62, 0)]:
    slab(shard(r), 15, 0, 1, .05, at=(x, 0, z), pitch=.05 * t, yaw=rnd.random() * 6)
begin('cup')
lathe([(-52, 0), (-52, 29), (-46, 31), (40, 43), (50, 47), (56, 43)], 9, [1, 0, 0, 1, 1], squash=.62, at=(0, 27, 0), pitch=.13, yaw=.4)
begin('plug')
lathe([(-34, 0), (-34, 17), (-10, 23), (30, 23), (30, 0)], 6, [1, 0, 0, 1], squash=.8, at=(0, 19, 0))
for z in (-9, 9):
    rod([(28, 19, z), (58, 19, z)], 4.5, 3, 2)
rod([(-32, 18, 0), (-74, 9, 12), (-120, 7, -8), (-158, 7, -34)], 7, 4, 1)
begin('punched_tape')
sheet(16, 1, lambda u, v: (-150 + 300 * u, 3 + 34 * max(0, sin(u * 11)) * (.4 + .6 * u) + 6 * v, 40 * sin(u * 5.2) + 30 * (v - .5)),
      lambda i, j: 1 if i % 4 == 1 else 0)
sheet(10, 1, lambda u, v: (70 + 30 * cos(u * 8) * (1 - .4 * u), 4 + 26 * v, 62 + 30 * sin(u * 8) * (1 - .4 * u)),
      lambda i, j: 1 if i % 4 == 2 else 0)
begin('lamp_glass')
for i, (x, z) in enumerate(ground(105, 6)):
    w, l, y0 = .5 + rnd.random() * .5, 26 + 34 * rnd.random(), rnd.random() * 2
    sheet(3, 1, lambda u, v: ((v - .5) * l * (1 - .5 * u), 2 + 17 * sin(.35 + 2.2 * u * w + y0 * .1), 22 * cos(.35 + 2.2 * u * w)), 1 if i % 3 == 0 else 0,
          at=(x, 0, z), yaw=rnd.random() * 6)
lathe([(-22, 0), (-22, 17), (14, 17), (20, 14)], 8, [2, 2, 1], at=(-26, 16, 30), yaw=.7)

begin('rolled_plan')
sheet(13, 1, lambda u, v: (-165 + 330 * v, 27 + (25 - 9 * u) * sin(9.6 * u - 1.6), (25 - 9 * u) * cos(9.6 * u - 1.6)), lambda i, j: 0 if i < 9 else 1)
sheet(4, 2, lambda u, v: (-165 + 330 * v, 2 + 14 * u * u, -8 - 74 * u - 14 * v * u), 1)
lathe([(-14, 28.5), (14, 28.5)], 8, [2], at=(22, 28, 0))
begin('paper_scrap')
edge = [[rnd.uniform(-11, 11) for _ in range(6)] for _ in range(6)]
sheet(5, 4, lambda u, v: (-88 + 176 * u + edge[round(u * 5)][round(v * 4)], 3 + 26 * max(0, u - .55) ** 1.2 * (1 + v) + 6 * sin(v * 5 + u * 3) ** 2,
                          -62 + 124 * v + edge[round(v * 4)][round(u * 5)]), lambda i, j: 1 if j == 1 and i in (1, 2, 3) else 0)
sheet(2, 2, lambda u, v: (96 + 46 * u + 8 * v, 3 + 12 * u * v, 52 + 38 * v - 9 * u), 1)
begin('clip')
add([(-40, 0, -22), (40, 0, -22), (40, 0, 22), (-40, 0, 22), (-40, 30, 0), (40, 30, 0)],
    [(0, 1, 5, 4), (3, 2, 5, 4), (1, 2, 5), (0, 3, 4)], [0, 0, 1, 1])
for s in (-1, 1):
    rod([(-22, 26, 4 * s), (-26, 15, 48 * s), (0, 10, 66 * s), (26, 15, 48 * s), (22, 26, 4 * s)], 4, 3, 2, caps=False)

# ---- Sector II: sodium lamps, a forge, a resin press
begin('lamp_base')
lathe([(-44, 0), (-40, 11), (-30, 25), (-20, 21), (-10, 26), (0, 21), (10, 26), (24, 24)], 7, [2, 1, 0, 0, 0, 0, 0], at=(0, 25, 0), yaw=.3)
sheet(3, 1, lambda u, v: (22 + 34 * v * (1 - .5 * u), 26 + 24 * sin(1 + 2.4 * u), 24 * cos(1 + 2.4 * u)), 1, yaw=.3)
for x, z in ((64, 40), (82, -26)):
    slab(shard(17, 4), 5, 1, 1, at=(x, 0, z))
begin('gel_strip')
sheet(12, 2, lambda u, v: (-120 + 240 * u, 3 + 46 * abs(sin(u * 5.4)) * (.35 + .65 * v * u), -34 + 68 * v + 24 * sin(u * 4)), lambda i, j: 1 if i in (0, 11) else 0)
begin('slag_chip')
for (x, z), r in zip(ground(88, 5), (52, 38, 30, 24, 20)):
    lump(r, .55, .42, .3, at=(x, 0, z), yaw=rnd.random() * 6)
begin('bolt')
rod([(-48, 21, 0), (-26, 21, 0)], 24, 6, 0, 1, yaw=.35)
rod([(-26, 17, 0), (66, 11, 0)], 11, 6, 1, 2, yaw=.35)
for r0, r1, x, z in ((27, 13, 38, 66),):
    ring = [(r * cos(pi * j / 3), h, r * sin(pi * j / 3)) for r, h in ((r0, 0), (r0, 18), (r1, 18), (r1, 0)) for j in range(6)]
    add(ring, [(i * 6 + j, i * 6 + (j + 1) % 6, (i + 1) * 6 + (j + 1) % 6, (i + 1) * 6 + j) for i in range(3) for j in range(6)],
        [0] * 6 + [1] * 6 + [2] * 6, at=(x, 0, z))
begin('swarf')
for turns, r, l, at, yaw in ((3.2, 17, 150, (-10, 18, -22), .3), (2.1, 13, 84, (34, 14, 46), 2.1)):
    n = round(turns * 8)
    sheet(n, 1, lambda u, v: (l * (u - .5) + 15 * v, r * sin(turns * 2 * pi * u), r * cos(turns * 2 * pi * u)), lambda i, j: 1 if i % 4 == 0 else 0, at=at, yaw=yaw)
begin('resin_bead')
for (x, z), r in zip(ground(86, 5), (31, 24, 19, 15, 12)):
    n = 7
    v = [(r * k * cos(2 * pi * j / n), r * h, r * k * sin(2 * pi * j / n)) for k, h in ((1, 0), (.8, .45)) for j in range(n)] + [(0, r * .68, 0)]
    add(v, [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)] + [(n + j, n + (j + 1) % n, 2 * n) for j in range(n)],
        [0] * n + [1 if j < 2 else 0 for j in range(n)], at=(x, 0, z), yaw=rnd.random() * 6)
begin('husk')
for x, z in ground(80, 3):
    l = 62 + 26 * rnd.random()
    sheet(4, 4, lambda u, v: (l * (u - .5), 4 + 27 * sin(pi * (.12 + .76 * u)) * abs(cos(pi * v)) , 25 * sin(pi * u * .92 + .12) * sin(pi * (v - .5))),
          lambda i, j: 1 if j in (0, 3) else 0, at=(x, 0, z), yaw=rnd.random() * 6)
begin('vial')
lathe([(-58, 0), (-58, 12), (-50, 17), (22, 17), (32, 10), (38, 10)], 7, [0, 0, 0, 1, 1], at=(0, 17, 0), yaw=.5)
lathe([(38, 14), (58, 14), (58, 0)], 7, [2, 2], at=(0, 15, 0), yaw=.5)

# ---- Sector III: dark halls after the visitors have left
begin('petal')
for x, z in ground(96, 4):
    l, w = 50 + 26 * rnd.random(), 17 + 7 * rnd.random()
    sheet(4, 2, lambda u, v: (l * (u - .5), 3 + 24 * (u - .4) ** 2 * 2.2 + 13 * (v - .5) ** 2 * 4 * sin(pi * u), 2 * w * (v - .5) * sin(pi * (.08 + .84 * u)) ** .7),
          lambda i, j: 1 if i == 0 else 0, at=(x, 0, z), yaw=rnd.random() * 6)
begin('stem')
for i, (x, z) in enumerate(((-10, -30), (12, 6), (-6, 40))):
    b = rnd.uniform(-26, 26)
    rod([(-120 + 20 * i, 7, 0), (-30, 7, b), (52, 8, b * .3), (118 - 26 * i, 14, -b)], [8, 7, 6, 4], 4, 0, 1, at=(x, 0, z), yaw=rnd.uniform(-.35, .35))
sheet(4, 1, lambda u, v: (30 + 84 * u, 9 + 16 * sin(pi * u), 26 + 40 * u + 26 * (v - .5) * sin(pi * u)), 2)
begin('ticket')
for i, (x, z) in enumerate(ground(92, 3)):
    b = rnd.uniform(6, 22)
    sheet(5, 2, lambda u, v: (-46 + 92 * u, 2.5 + b * max(0, u - .45) ** 1.3 * 2, (v - .5) * 44), lambda i, j: 1 if i == 3 else 0, at=(x, i * 1.5, z), yaw=rnd.random() * 6)
begin('stone_chip')
for (x, z), r in zip(ground(100, 5), (58, 40, 32, 23, 18)):
    lump(r, .36, .45, .35, at=(x, 0, z), yaw=rnd.random() * 6)
begin('dowel')
for x, z in ground(74, 3):
    lathe([(-36, 0), (-36, 12), (-28, 12), (26, 9), (34, 0)], 6, [1, 2, 0, 0], at=(x, 11, z), yaw=rnd.random() * 6)
begin('crystal')
for (x, z), l in zip(ground(92, 5), (112, 80, 60, 46, 36)):
    r = l * .2
    lathe([(-l / 2, 0), (-l * .38, r), (l * .2, r * .9), (l / 2, 0)], 4, [1, 0, 0], squash=.8, at=(x, r * .62, z), yaw=rnd.random() * 6, roll=.5)
begin('lens_cap')
n = 14
v = [(r * cos(2 * pi * j / n), y, r * sin(2 * pi * j / n)) for r, y in ((56, 0), (56, 13), (48, 17), (34, 13)) for j in range(n)]
add(v, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(3) for j in range(n)] + [tuple(range(3 * n, 4 * n))],
    [1] * n + [0] * n + [2 if j % 7 == 0 else 0 for j in range(n)] + [1], pitch=.07, at=(0, 4, 0))
begin('foil')
jag = [[rnd.random() for _ in range(6)] for _ in range(7)]
sheet(6, 5, lambda u, v: (-82 + 164 * u + 26 * jag[round(u * 6)][round(v * 5)], 3 + 34 * jag[round(u * 6)][5 - round(v * 5)] ** 1.6 * sin(pi * (.1 + .8 * u)),
                          -56 + 112 * v + 22 * jag[round(u * 6)][round(v * 5)]), lambda i, j: 1 if (i * 5 + j * 3) % 4 == 0 else 0)

# ---- Sector IV: chalk, pencil, ice
begin('chalk')
for (x, z), l in zip(((-34, -8), (44, 30), (34, -46)), (112, 58, 38)):
    rod([(-l / 2, 16, 0), (l / 2, 14, 0)], [16, 14], 6, 0, 1, at=(x, 0, z), yaw=rnd.random() * 3)
slab(shard(15, 4), 5, 1, 1, at=(-16, 0, 48))
begin('tape_curl')
# Pulled off and dropped: a strip that lies flat with one fold, and a small loop on its side.
sheet(12, 1, lambda u, v: (-100 + 185 * u, 3 + 20 * max(0, sin(u * 7 - 1)) ** 2 + 4 * v, 26 * sin(u * 3.6) + 36 * (v - .5)), lambda i, j: 1 if i in (5, 6) else 0)
sheet(12, 1, lambda u, v: (24 * cos(2 * pi * u) * (1 - .2 * u), 25 + 24 * sin(2 * pi * u) * (1 - .2 * u), 30 * (v - .5)), lambda i, j: 1 if i > 6 else 0, at=(64, 0, 58), yaw=.7)
begin('pencil_shaving')
for x, z in ground(72, 3):
    a0, r = rnd.random() * 6, 34 + 10 * rnd.random()
    sheet(7, 2, lambda u, v: ((9 + (r - 9) * v) * cos(a0 + 4.3 * u) * (1 + .12 * v * sin(u * 22)), 3 + 21 * (1 - v) + 11 * v * u, (9 + (r - 9) * v) * sin(a0 + 4.3 * u)),
          lambda i, j: 1 if j == 1 else 0, at=(x, 0, z))
begin('pencil_stub')
rod([(-62, 11, 0), (28, 11, 0)], 11, 6, 0, 1, yaw=.4)
lathe([(28, 11), (56, 3), (64, 0)], 6, [1, 2], at=(0, 11, 0), yaw=.4)
lathe([(-84, 0), (-84, 9), (-62, 11.5)], 6, [2, 2], at=(0, 11, 0), yaw=.4)
begin('frost_chip')
for (x, z), r in zip(ground(96, 6), (54, 40, 32, 26, 20, 16)):
    slab(shard(r, 4 if r < 30 else 5, .45), r * .42, 0, 1, .3, at=(x, 0, z), yaw=rnd.random() * 6)
begin('gasket')
n = 14
v = [(r * cos(2 * pi * j / n) * (1 + .05 * sin(4 * pi * j / n)), y, r * .92 * sin(2 * pi * j / n)) for r, y in ((78, 0), (78, 13), (58, 13), (58, 0)) for j in range(n)]
add(v, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(3) for j in range(n)], [1] * n + [0] * n + [1] * n)

# ---- Sector V: torn tension lines, an orrery, a clinic, a wet hall
begin('wire_snip')
for i, (x, z) in enumerate(((-12, -36), (0, 8), (14, 44))):
    a, l = rnd.uniform(-34, 34), 130 - 22 * i
    rod([(-l, 5, 0), (-l * .4, 5, a), (l * .2, 7, a * .4), (l * .75, 5, -a), (l, 26 - 8 * i, -a * 1.1)], 5, 3, 1 if i == 1 else 0, 2, at=(x, 0, z), yaw=rnd.uniform(-.5, .5))
begin('insulator')
lathe([(-52, 14), (-40, 31), (-28, 13), (-10, 35), (4, 14), (24, 33), (36, 13)], 7, [0, 1, 0, 1, 0, 1], arc=4.1, squash=.9, at=(0, 34, 0), yaw=.4, roll=2.2)
slab(shard(22, 4), 9, 0, 1, at=(66, 0, 40))
begin('clamp')
rod([(-62, 8, -34), (10, 8, -34), (44, 8, -24), (58, 8, 0), (44, 8, 24), (10, 8, 34), (-62, 8, 34)], 8, 5, 0, 1)
slab([(-34, -50), (-18, -50), (-18, 50), (-34, 50)], 22, 1, 1, .08)
for s in (-1, 1):
    rod([(-52, 9, s * 34), (-38, 9, s * 34)], 15, 6, 2)
begin('cog')
teeth = 11
gear = [((62 if k % 4 in (1, 2) else 48) * cos(2 * pi * (k + .1 * (k % 2)) / (teeth * 4)), (62 if k % 4 in (1, 2) else 48) * sin(2 * pi * (k + .1 * (k % 2)) / (teeth * 4))) for k in range(0, teeth * 4, 2)]
gear = [((62 if k % 2 else 47) * cos(pi * k / teeth), (62 if k % 2 else 47) * sin(pi * k / teeth)) for k in range(teeth * 2)]
slab(gear, 14, 0, 1, .03, pitch=.06, at=(0, 3, 0))
slab([(19 * cos(pi * k / 4), 19 * sin(pi * k / 4)) for k in range(8)], 21, 2, 1, .1, at=(0, 3, 0))
begin('ball')
for x, z, r in ((-28, 10, 25), (34, -18, 20)):
    lathe([(-r, 0), (-r * .62, r * .78), (r * .2, r * .98), (r * .8, r * .6), (r, 0)], 7, [0, 0, 1, 0], at=(x, r, z), yaw=rnd.random() * 6)
begin('electrode')
n = 9
v = [(r * cos(2 * pi * j / n), y, r * .86 * sin(2 * pi * j / n)) for r, y in ((42, 0), (38, 9), (15, 12), (13, 21)) for j in range(n)]
add(v, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(3) for j in range(n)] + [tuple(range(3 * n, 4 * n))],
    [1] * n + [0] * n + [2] * n + [2], at=(-50, 0, 0))
rod([(-46, 19, 0), (-14, 7, 22), (32, 5, 12), (70, 5, -28), (118, 5, -18)], 4.5, 3, 1)


def shade(p):
    """Cavity shade per face corner against the part and the floor, 0 to 15."""
    v = [Vector(x) for x in p['v']]
    tree = BVHTree.FromPolygons(v, p['f'])
    rays = [Vector((cos(j * 2.39996) * sin(a), cos(a), sin(j * 2.39996) * sin(a))) for j in range(56) for a in [atan2(max(0, 1 - (1 - (2 * j + 1) / 56) ** 2) ** .5, 1 - (2 * j + 1) / 56)]]
    reach, marks = 70, ''
    for f in p['f']:
        a, b, c = (v[i] for i in f)
        n = (b - a).cross(c - a)
        n = n.normalized() if n.length > 1e-6 else Vector((0, 1, 0))
        mid = (a + b + c) / 3
        # Sheets and slabs are seen from above, closed pieces from outside.
        if n.dot(mid - Vector(p['mid'])) < 0 and n.y <= 0 or n.y < -.2:
            n = -n
        for q in (a, b, c):
            origin = q.lerp(mid, .12) + n * 1.2
            weight = dark = 0
            for ray in rays:
                k = n.dot(ray)
                if k < .02:
                    continue
                weight += k
                hit = tree.ray_cast(origin, ray, reach)[3]
                floor = origin.y / -ray.y if ray.y < -.01 else reach
                d = min(reach if hit is None else hit, floor)
                dark += k * (1 - d / reach)
            marks += format(min(15, round(17 * dark / max(weight, .001))), 'x')
    return marks


doc = {}
for name, p in parts.items():
    low = min(y for _, y, _ in p['v'])
    p['v'] = [(x, y - low, z) for x, y, z in p['v']]
    cx = (max(x for x, _, _ in p['v']) + min(x for x, _, _ in p['v'])) / 2
    cz = (max(z for _, _, z in p['v']) + min(z for _, _, z in p['v'])) / 2
    p['v'] = [(x - cx, y, z - cz) for x, y, z in p['v']]
    p['mid'] = (0, sum(y for _, y, _ in p['v']) / len(p['v']), 0)
    top = max(y for _, y, _ in p['v'])
    print(f"{name:16} {len(p['f']):4} triangles {top:6.1f} mm high")
    if not (24 <= len(p['f']) <= 120 and top < 69):
        raise SystemExit(f'{name} is outside its limits')
    doc[name] = {'v': [round(c * 10) for x in p['v'] for c in x], 'f': [i for f in p['f'] for i in f],
                 's': ''.join(map(str, p['s'])), 'a': shade(p)}
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(doc, separators=(',', ':')) + '\n')
print(len(doc), 'parts,', out.stat().st_size, 'bytes')

if 'sheet' in sys.argv:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    greys = []
    for i, tone in enumerate((.32, .12, .5)):
        m = bpy.data.materials.new(f'slot{i}')
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (tone, tone, tone, 1)
        greys.append(m)
    for i, (name, p) in enumerate(parts.items()):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(x / 100, -z / 100, y / 100) for x, y, z in p['v']], [], p['f'])
        for m in greys:
            mesh.materials.append(m)
        for face, s in zip(mesh.polygons, p['s']):
            face.material_index = s
        o = bpy.data.objects.new(name, mesh)
        o.location = (i % 8 * 3.9, -(i // 8) * 3.4, 0)
        scene.collection.objects.link(o)
    bpy.ops.mesh.primitive_plane_add(size=80, location=(13, -7, 0))
    bpy.context.object.data.materials.append(greys[0])
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.rotation_euler = 4, (.7, .3, 0)
    scene.collection.objects.link(sun)
    scene.world = bpy.data.worlds.new('w')
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type, cam.data.ortho_scale = 'ORTHO', 32
    cam.location, cam.rotation_euler = (13.6, -34, 32), (.72, 0, 0)
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
    scene.render.filepath = str(cache / 'sheet.png')
    bpy.ops.render.render(write_still=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(cache / 'litter.blend'), compress=True)
