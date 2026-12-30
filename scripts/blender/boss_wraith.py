"""Sector V, the Masked Wraith: it was cut out of a black pane, and the pane came along.

The large shape is that pane: as wide as a door, polished, with the outline of a head and two shoulders missing from its
middle. A few fine lines repeat the outline round the hole, a cold light runs along one side of the hole, and level rows
have slipped to the side; two more panes stand behind it with less and less left of them. The body before it is thin and
black, its blank mask slides away in three slices, and every arm is there twice. Built from boss_bench.py.
"""
import numpy as np

from boss_bench import Boss, crack, horn, rings, slab, torn_rows
from hero_kit import Part, body, lathe, loft, shell, smooth, spline, tube
from hero_marks import band, bolt, border, port, ribs, seam, slots

# The Zone palettes of Sector V (zonePalettes.ts), lighter or darker: slate, midnight, steel, ink; one ember of its amber.
# Polished is only `mirror`, on three parts: the first pane, the striking blade, one thigh.
PAINTS = {
    "bone_steel": (0x969FAB, 0.42, 0.0, 0, "lacquer"),
    "slate": (0x7E8896, 0.42, 0.1, 0, "lacquer"),
    "midnight": (0x56606F, 0.4, 0.1, 0, "lacquer"),
    "mirror": (0x343C49, 0.09, 0.0, 0, "glass"),
    "ink_shell": (0x3C4046, 0.36, 0.1, 0, "lacquer"),
    "ink_dry": (0x1C2027, 0.76, 0.0, 0, "cloth"),
    "nickel": (0x6D7888, 0.36, 0.9, 0, "metal"),
    "nickel_pale": (0x98A1AC, 0.32, 1.0, 0, "metal"),
    "hose": (0x17191D, 0.5, 0.0, 0, "cloth"),
    "void": (0x08090B, 0.9, 0.0, 0, "none"),
    # Own light is drawn at twice this value (COAT.lamp) and must stay below the bloom.
    "arc": (0x8799AD, 0.3, 0.0, 1, "none"),
    "ember": (0xA87F47, 0.3, 0.0, 1, "none"),
}
SHRINK = {"mask": 1.7, "mask_back": 0.5, "core": 0.6, "breast": 1.2, "pane_late": 0.7, "tail": 0.6, "thigh_core": 0.5, "arm_core": 0.6, "arm_echo": 0.6, "arc": 0.4}


def moved(part, x=0.0, y=0.0, z=0.0):
    draw = part.at
    part.at = lambda u, v: draw(u, v) + (x, y, z)
    return part


# --- the panes ---------------------------------------------------------------------------------------------------------
# The hole, half of it: height, half width. A little larger than the body, and moved to its left.
HOLE = np.array([(960, 236), (1200, 262), (1440, 292), (1560, 276), (1640, 178), (1690, 118), (1760, 104), (1816, 134), (1920, 136), (1972, 104), (2000, 56), (2001, 0)], float)
ASIDE = 46


def hole(y):
    return np.interp(y, HOLE[:, 0], HOLE[:, 1])


def contours(pitch=27.0, width=2.6, reach=170.0, seed=1):
    """The outline of the hole a few times more, exact and fine, close to the hole: over the whole pane it would be a costume."""
    line = np.vstack([HOLE * (1, 1), HOLE[::-1] * (1, -1)])[:, ::-1] + (ASIDE, 0)
    rng = np.random.default_rng(seed)
    lost = rng.random(64) * 6.28

    def mark(part, u, v, a, b, edge):
        q = part.still(u, v)
        x, y = q[..., 0], q[..., 1]
        d = np.full(np.shape(x), 1e9)
        for p0, p1 in zip(line[:-1], line[1:]):
            w = p1 - p0
            t = np.clip(((x - p0[0]) * w[0] + (y - p0[1]) * w[1]) / max(w @ w, 1e-9), 0, 1)
            d = np.minimum(d, np.hypot(x - p0[0] - t * w[0], y - p0[1] - t * w[1]))
        i = np.clip(np.floor(d / pitch).astype(int), 0, 63)
        # Every line trembles in level rows somewhere on its way, and thins out with the distance.
        turn = np.arctan2(y - 1560, x - ASIDE)
        shake = 5.0 * np.sin(np.floor(y / 9.0) * 2.4) * np.exp(-((((turn - lost[i] + 3.14) % 6.28 - 3.14) / 0.35) ** 2))
        off = np.abs((d + shake) % pitch - pitch / 2)
        c = (1 - smooth(width * 0.35, width * 0.7, off)) * (d > 8) * (1 - smooth(reach * 0.55, reach, d))
        return -0.9 * c, "nickel_pale", c * 0.9

    return mark


def sheet(name, paint, y0, y1, inner, outer, z, thick, **more):
    """One level slice of a flat pane between two edges given by height. Flat faces, narrow bevels, both ends shut."""
    knots = [y for y in HOLE[:, 0] if y0 + 8 < y < y1 - 8]
    end = 5.0 / (y1 - y0)
    # Round the slice: from the middle of the outer wall over the front, the inner wall and the back.
    way = [0, 0.02, 0.48, 0.52, 0.98, 1]

    def at(u, v):
        u, v = np.asarray(u, float) % 1.0, np.clip(v, 0, 1)
        y = y0 + (y1 - y0) * v
        x = np.interp(u, way, [1, 1, 0, 0, 1, 1])
        d = np.interp(u, way, [0, 0.5, 0.5, -0.5, -0.5, 0])
        close = np.clip(np.minimum(v, 1 - v) / end, 0.02, 1)
        return np.stack([inner(y) + (outer(y) - inner(y)) * x, y, z + d * thick * close], -1)

    bevel = tuple(k + e for k in way[1:5] for e in (-0.007, 0.007))
    rims = (bevel, (end, *[(y - y0) / (y1 - y0) for y in knots], 1 - end))
    edge = lambda u, v, a, b: np.minimum(np.min([np.abs(u % 1.0 - k) for k in way[1:5]], axis=0) * 2.17 * abs(float(outer(y0) - inner(y0))), np.minimum(v, 1 - v) * (y1 - y0))
    return Part(name, paint, "Chest", at, (1, 1), loop=True, rims=rims, edge=edge, **more)


def rim_paint(width, paint):
    """The cut edge of the pane: pale all round, so that every slice can be told from the next on a dark floor."""
    return lambda part, u, v, a, b, edge: (0.0 * edge, paint, 1 - smooth(width * 0.8, width, edge))


def pane(b, name, z, rows, thick, paint, lines, seed):
    """`rows`: from, to, outer edge right and left of the figure (0: this side is gone), how far the row jumped."""
    for i, (y0, y1, right, left, dx) in enumerate(rows):
        for s, far in ((-1, right), (1, left)):
            if not far:
                continue
            slant = 10 * ((i * 7 + seed) % 3 - 1)
            marks = [rim_paint(7, "bone_steel"), lines]
            if (i + (s > 0) + seed) % 2 == 0:
                marks.append(torn_rows("nickel", 10, y1 - y0 - 10, s, 8, 170, seed * 9 + i, 0.4))
            part = sheet(name, paint, y0, y1, lambda y, s=s: ASIDE + s * np.maximum(hole(y), 0.5), lambda y, s=s, far=far, k=slant, a=y0, c=y1: s * (far + k * (2 * (y - a) / (c - a) - 1)), z, thick, marks=marks)
            # The lines run on across the slices as they were before the slices moved.
            part.still = part.at
            b.add(moved(part, dx))


# The figure walks bent. The panes lean back by as much, so that in play they stand upright behind it, and the empty
# outline stays where the head of an upright person would be.
LEAN, PIVOT = 36 * np.pi / 180, np.array([1400.0, -122.0])


def leaned(parts):
    c, q = np.cos(LEAN), np.sin(LEAN)

    def turn(draw):
        def at(u, v):
            p = draw(u, v)
            y, z = p[..., 1] - PIVOT[0], p[..., 2] - PIVOT[1]
            return np.stack([p[..., 0], PIVOT[0] + y * c + z * q, PIVOT[1] - y * q + z * c], -1)

        return at

    for part in parts:
        part.at = turn(part.at)


def panes(b):
    pane(b, "pane", -122, [(900, 1236, 372, 420, 0), (1240, 1500, 400, 430, 0), (1504, 1596, 404, 448, 46), (1600, 1772, 410, 440, 0), (1776, 1846, 396, 470, 62), (1850, 1999, 404, 424, 10)], 30, "mirror", contours(27, 3.4, 170, 1), 1)
    # One level bar closes the hole over the head.
    b.add(sheet("pane", "mirror", 2003, 2040, lambda y: -372.0 + 0 * y, lambda y: 446.0 + 0 * y, -122, 30, marks=[rim_paint(7, "bone_steel")]))
    # The same pane, a step later: darker, aside, and half of it did not arrive.
    pane(b, "pane_late", -232, [(1150, 1300, 0, 440, 104), (1304, 1560, 0, 452, 126), (1564, 1640, 330, 470, 176), (1644, 1880, 0, 440, 132)], 24, "midnight", contours(27, 2.6, 130, 2), 2)
    pane(b, "pane_late", -336, [(1420, 1590, 0, 440, 216), (1700, 1764, 0, 470, 232), (1768, 1960, 0, 430, 208)], 18, "slate", contours(27, 2.6, 100, 3), 3)
    # The cold light: along the left edge of the hole, over the head, and then it breaks off.
    way = [(1244, 0), (1440, 0), (1496, 0)], [(1508, 46), (1560, 46), (1592, 46)], [(1604, 0), (1640, 0), (1690, 0), (1768, 0)], [(1780, 62), (1816, 62), (1842, 62)], [(1854, 10), (1936, 10)]
    for line in way:
        for (y0, dx), (y1, _) in zip(line[:-1], line[1:]):
            x0, x1 = ASIDE + dx + hole(y0) + 2, ASIDE + dx + hole(y1) + 2
            b.add(slab("arc", "arc", "Chest", [(x0 - 13, y0, -100), (x0 + 3, y0, -100), (x1 + 3, y1, -100), (x1 - 13, y1, -100)], 46))
    for s, pts in ((1, [(1936, hole(1936)), (1972, 104), (1998, 60)]), (-1, [(1998, 60), (1972, 104)])):
        for (y0, w0), (y1, w1) in zip(pts[:-1], pts[1:]):
            q = [(ASIDE + 10 + s * w0, y0), (ASIDE + 10 + s * w1, y1)]
            b.add(slab("arc", "arc", "Chest", [(q[0][0] - 6, q[0][1] - 11, -100), (q[0][0], q[0][1], -100), (q[1][0], q[1][1], -100), (q[1][0] - 6, q[1][1] - 11, -100)], 46))
    for x, y, z, w, h, paint in ((640, 1590, -200, 96, 15, "slate"), (612, 1546, -180, 46, 9, "nickel_pale"), (610, 1900, -150, 92, 14, "bone_steel"), (664, 1866, -170, 40, 9, "nickel_pale"), (590, 1734, -150, 70, 12, "slate")):
        b.add(slab("torn_row", paint, "Chest", [(x - w / 2, y - h / 2, z), (x + w / 2, y - h / 2, z), (x + w / 2 - 8, y + h / 2, z), (x - w / 2 + 6, y + h / 2, z)], 34, sharp=True))
    leaned(b.parts)
    # Bars from the spine carry it; they run on through all three.
    for y0, z0, y1, x in ((1580, -60, 1546, 400), (1330, -70, 1336, 380)):
        z1 = PIVOT[1] - (y1 - PIVOT[0]) * np.tan(LEAN)
        b.add(horn("rail", "nickel", "Chest", [(20, y0, z0), (x * 0.5, y1, z1 + 10), (x, y1, z1 - 100), (x + 170, y1, z1 - 230)], [26, 20, 16, 9], (6, 4)))
        b.add(horn("rail", "nickel", "Chest", [(-20, y0, z0), (-x * 0.5, y1, z1 + 14), (-x * 0.86, y1, z1 - 10)], [26, 20, 14], (6, 3)))


# --- the mask ----------------------------------------------------------------------------------------------------------
FACE_AT = loft([(1676, 12, 34, 0, 72), (1716, 38, 70, 0, 56), (1780, 64, 98, 0, 38), (1850, 82, 112, 0, 26), (1910, 86, 112, 0, 20), (1985, 74, 94, 0, 10), (2036, 44, 58, 0, 2), (2060, 14, 20, 0, 0)], 1.0)


def face(a, y):
    """A long blank face that runs to one ridge; two flat planes, no eyes, no mouth."""
    p = FACE_AT(a, y)
    w = np.abs((np.asarray(a) + 180) % 360 - 180)
    ridge = 26 * np.exp(-((w / 12.0) ** 2)) * smooth(1690, 1760, y) * (1 - smooth(1925, 2010, y))
    flat = 16 * np.exp(-(((w - 38) / 18.0) ** 2)) * smooth(1700, 1790, y) * (1 - smooth(1950, 2010, y))
    n = p - np.stack([np.zeros_like(p[..., 0]), p[..., 1], np.full_like(p[..., 0], 10.0)], -1)
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
    return p + n * (ridge - flat)[..., None]


def head(b):
    """One blank face in level slices that slide away towards the outlines. The higher, the further."""
    H = "Head"
    slices = [(1684, 1782, [(1684, 30), (1736, 74), (1782, 92)], 0), (1789, 1876, [(1789, 93), (1836, 100), (1876, 100)], 20), (1890, 2050, [(1890, 100), (1975, 94), (2050, 58)], 48)]
    for i, (y0, y1, rows, dx) in enumerate(slices):
        b.add(moved(shell("mask", "bone_steel", H, face, [[y, -a, a - 6 * (k % 2)] for k, (y, a) in enumerate(rows)], lift=0, thick=12, rim=7, steps=(18, 7), marks=[
            border(8, 1.4, 1.0), *([crack([[-30, 98], [-8, 60], [-34, 20], [-24, 0]], 2.4, 2.6, 5)] if i == 0 else [crack([[40, 0], [18, 50], [46, 110]], 2.4, 2.6, 9)] if i == 2 else []),
            torn_rows("void", (y1 - y0) * (0.55 if i < 2 else 0.0), (y1 - y0) * (1.0 if i < 2 else 0.4), 1 if i % 2 else -1, 8, 84, 31 + i, 0.6), bolt([-72, 40], [76, 44], r=4)]), dx, 0, i % 2 * 5))
    b.add(shell("mask_back", "void", H, face, [[1706, -50, 50], [1800, -88, 88], [1900, -92, 92], [1990, -70, 70]], lift=-17, thick=0, rim=4, steps=(8, 6)))
    # In the widest gap, off the middle, one ember.
    b.add(slab("ember", "ember", H, [(18, 1880, 92), (46, 1880, 82), (46, 1887, 82), (18, 1887, 92)], 6, sharp=True))
    for x, z in ((-34, -26), (34, -26)):
        b.add(horn("frame", "nickel", H, [(x * 0.4, 1716, -20), (x * 1.4, 1800, z), (x * 1.8, 1910, z), (x + 40, 1990, -26)], [5, 9, 9, 4], (5, 5)))


# --- trunk -------------------------------------------------------------------------------------------------------------
TRUNK = loft([(910, 50, 50, 0, -4), (970, 98, 72, 0, -6), (1040, 108, 76, 0, -8), (1110, 80, 62, 0, -10), (1200, 58, 52, 0, -12), (1290, 70, 58, 0, -14), (1390, 122, 84, 0, -18), (1490, 160, 100, 0, -22), (1570, 168, 98, 0, -28), (1640, 132, 82, 0, -36), (1684, 72, 58, 0, -42)], 0.96)


def trunk(b):
    waist = lambda p: b.between(1100, 1330, "Hips", "Chest")(p) * 0.4 + b.between(1130, 1190, "Hips", "Spine")(p) * 0.6 * (p[:, 1] < 1262)[:, None] + b.between(1330, 1400, "Spine", "Chest")(p) * 0.6 * (p[:, 1] >= 1262)[:, None]
    b.add(body("core", "ink_dry", waist, TRUNK, 912, 1682, (18, 14), marks=[ribs(17, 5.0, 170, 420, sharp=0.6)]))
    for i in range(4):
        b.add(lathe("vertebra", "nickel" if i % 2 else "ink_shell", "Spine", (0, 1130 + i * 66, -76 + i * 1), (0, 1, 0.04), [(0, 18), (22, 34), (44, 18)], (12, 0)))
    for s in (1, -1):
        b.add(tube("flank_hose", "hose" if s > 0 else "nickel_pale", b.between(1130, 1420, "Hips", "Chest"), [(s * 70, 1076, 34), (s * 82, 1180, 48), (s * 72, 1300, 50), (s * 112, 1420, 62)], 11, (7, 9), marks=[ribs(10, 2.4)]))
    # Breast: two tall calm plates with a dark slit between them. The left one is whole, the right one slipped at one cut.
    for s, y0, y1, a0, a1, dx, paint, seed in ((1, 1368, 1664, 7, 88, 0, "bone_steel", 3), (-1, 1368, 1486, 12, 84, -6, "ink_shell", 4), (-1, 1496, 1660, 5, 92, 16, "ink_shell", 5)):
        m = (y0 + y1) / 2
        rows = [[y0, a0 + 14, a1 - 26], [y0 + 40, a0, a1 - 6], [m, a0, a1], [y1, a0 + 8, a1 - 16]]
        b.add(moved(shell("breast", paint, "Chest", TRUNK, rows if s > 0 else [[h, -q, -p] for h, p, q in rows], lift=20, thick=20, rim=10, steps=(10, 8), marks=[
            border(10, 1.7, 1.3), bolt([s * 74, (y1 - y0) * 0.5], [-s * 60, 40], r=4.5), torn_rows("void", 8, 100, s, 9, 110, 43 + seed, 0.6), slots(-s * 30, (y1 - y0) * 0.72, 46, 4.5, 4, 0.2 * s),
            *([seam([[-80, 210], [0, 214], [40, 150], [110, 140]], 2.0, 1.8), port(50, 90, 15), crack([[-90, 180], [-46, 130], [-60, 70]], 2.4, 2.6, 13)] if s > 0 else [])]), dx))
    b.add(shell("groin", "ink_shell", "Hips", TRUNK, [[916, -16, 16], [980, -34, 34], [1070, -34, 34], [1104, -22, 22]], lift=14, thick=16, rim=8, steps=(6, 6), marks=[border(8, 1.6, 1.2), slots(0, 118, 36, 5, 4)]))
    for s, paint in ((1, "slate"), (-1, "ink_shell")):
        rows = [[950, 40, 116], [1024, 38, 150], [1096, 54, 142]]
        b.add(shell("hip", paint, "Hips", TRUNK, rows if s > 0 else [[h, -q, -p] for h, p, q in rows], lift=20, thick=18, rim=10, steps=(8, 5), marks=[border(9, 1.6, 1.2), port(-20 * s, 78, 14), torn_rows("nickel", 10, 120, -s, 9, 60, 47, 0.5)]))
    for x, z, r, paint in ((-26, 0, 14, "hose"), (26, 4, 15, "hose"), (0, -26, 19, "ink_dry")):
        b.add(tube("neck", paint, b.between(1660, 1770, "Chest", "Head"), [(x * 1.5, 1640, z - 34), (x * 1.2, 1700, z - 22), (x, 1770, z - 4), (x * 0.8, 1850, z)], r, (7, 8), marks=[ribs(11, 2.6)]))


def tails(b):
    """No coat: long straight lamellae that hang from the hips, open in front, the longest behind."""
    for i, (a, low, w, paint) in enumerate(((70, 720, 92, "midnight"), (112, 470, 104, "ink_shell"), (152, 610, 96, "slate"), (190, 330, 112, "ink_shell"), (232, 520, 100, "midnight"), (282, 760, 90, "ink_shell"))):
        r = a * np.pi / 180
        out, side = np.array([np.sin(r), 0, np.cos(r)]), np.array([np.cos(r), 0, -np.sin(r)])
        long = 1090 - low
        hang = lambda y, far: np.array([0, y, -14]) + out * np.array([124, 1, 104]) * far
        far = 1 + long / 900
        cut = low + long * (0.34 + 0.05 * (i % 3))
        mid = 1 + (far - 1) * (1090 - cut) / long
        # Torn level once, the lower piece slipped aside.
        for y0, y1, f0, f1, dx, seed in ((cut + 7, 1090, mid, 1, 0, 0), (low, cut - 7, far, mid, 26 if i % 2 else -22, 1)):
            b.add(slab("tail", paint, "Hips", [hang(y0, f0) + side * (dx - w * 0.48), hang(y0, f0) + side * (dx + w * 0.48), hang(y1, f1) + side * (dx + w * 0.42), hang(y1, f1) + side * (dx - w * 0.42)], 14, marks=[
                border(9, 1.6, 1.2), torn_rows("nickel", 14, 130, 1 if i % 2 else -1, 9, w * 0.8, 51 + i + 7 * seed, 0.5) if seed else slots(0, long * 0.12, w * 0.4, 5, 4)]))


# --- limbs -------------------------------------------------------------------------------------------------------------
def arms(b):
    x = b.at["Arm_L"][0]
    b.both(lambda s: [
        tube("yoke", "ink_dry", "Shoulder", [(80, 1586, -36), (160, 1610, -36), (x - 20, 1590, -16), (x, 1558, 0)], [[0, 62], [0.5, 46], [1, 44]], (10, 7), marks=[ribs(16, 4, sharp=0.6)]),
    ])
    b.both(lambda s: [
        lathe("drum", "nickel", "Arm", (0, 0, 0), (0.14, 0.05, 1), [(-62, 0.5), (-56, 50), (44, 56), (54, 44), (44, 0.5)], (16, 0), marks=[band(150, 156, "gap", -1.5), rings(9, 2, "gap", 1.5, 180, 215)]),
        tube("arm_core", "ink_dry", "Arm", [(0, 24, 0), (4, -110, -4), (2, -240, -2), (0, -366, 0)], [[0, 44], [0.5, 36], [1, 32]], (9, 6), marks=[ribs(18, 3.4, sharp=0.7)]),
        # The second arm: the same line again, thinner, behind and outside the first.
        horn("arm_echo", "slate" if s > 0 else "midnight", "Arm", [(16, 40, -84), (46, -90, -112), (44, -230, -108), (24, -372, -84)], [15, 21, 17, 13], (6, 6), 0.6, marks=[rings(24, 3, "gap", 1.5, broken=0.3)]),
    ], "Arm")
    over = loft([(-360, 44, 46), (-240, 54, 62), (-120, 66, 74), (0, 78, 86), (70, 80, 78), (130, 70, 46)])
    b.add(shell("arm_shell", "slate", "Arm", over, [[-344, 50, 134], [-240, 34, 150], [-120, 20, 164], [0, 28, 156], [62, 40, 144]], lift=8, thick=18, rim=10, steps=(9, 10), marks=[border(9, 1.6, 1.2), seam([[-90, 200], [90, 184]], 1.8, 1.6), slots(0, 120, 44, 5, 5), crack([[50, 360], [24, 300], [44, 240]], 2.4, 2.6, 17), bolt([-36, 60], [36, 60], r=4)]), 1, "Arm")
    for y, a0, a1, lift, paint in ((92, 50, 140, 8, "slate"), (40, 30, 160, 12, "slate"), (-14, 22, 150, 6, "ink_shell"), (-66, 34, 168, 14, "slate"), (-112, 60, 140, 8, "nickel")):
        b.add(shell("arm_row", paint, "Arm", over, [[y - 21, a0 + 4, a1 - 6], [y, a0, a1], [y + 21, a0 + 5, a1 - 3]], lift=lift, thick=14, rim=6, steps=(8, 1), marks=[border(7, 1.4, 1.0)]), -1, "Arm")
    b.both(lambda s: [
        lathe("elbow", "nickel", "ForeArm", (-40, 0, 0), (1, 0, 0), [(0, 0.5), (4, 36), (76, 38), (82, 26), (74, 0.5)], (14, 0), marks=[band(48, 52, "gap", -1.5), band(100, 104, "gap", -1.5)]),
        horn("arm_echo", "slate" if s > 0 else "midnight", "ForeArm", [(24, 0, -84), (44, -150, -96), (36, -360, -70), (4, -600, -30)], [13, 18, 13, 0.8], (6, 7), 0.6, marks=[rings(24, 3, "gap", 1.5, broken=0.3)]),
    ], "ForeArm")
    fore = loft([(-480, 34, 26), (-360, 38, 42), (-220, 48, 56), (-100, 56, 64), (0, 52, 54), (70, 56, 40)])
    b.add(tube("arm_core", "ink_dry", "ForeArm", [(0, 10, 0), (4, -160, 2), (2, -392, 0)], [[0, 34], [0.4, 34], [1, 22]], (9, 5)), 1, "ForeArm")
    b.add(shell("gauntlet", "slate", "ForeArm", fore, [[-440, 10, 116], [-360, -20, 140], [-240, -54, 176], [-120, -60, 184], [-28, -40, 170]], lift=6, thick=16, rim=9, steps=(10, 10), marks=[border(9, 1.6, 1.2), seam([[-150, 170], [150, 152]], 1.8, 1.6), port(30, 300, 13), slots(20, 90, 50, 5, 6, 0.2), torn_rows("nickel_pale", 340, 500, 1, 9, 80, 61, 0.6)]), 1, "ForeArm")
    for x0, z, long in ((16, 30, 300), (24, 8, 392), (20, -16, 350), (10, -36, 270)):
        b.add(horn("finger", "nickel_pale" if long == 392 else "ink_shell", "ForeArm", [(x0 * 0.7, -376, z), (x0 + 12, -376 - long * 0.36, z * 1.3), (x0 + 2, -376 - long * 0.7, z * 1.5 + 14), (x0 - 28, -376 - long, z * 1.5 + 46)], [11, 11, 7, 0.8], (5, 8), 0.8, marks=[ribs(long * 0.34, 2.4, sharp=0.3)]), 1, "ForeArm")
    # Right: one long blade, sent three times. The first is polished, the others follow behind and aside.
    b.add(tube("arm_core", "ink_dry", "ForeArm", [(0, 20, 0), (4, -180, 0), (4, -420, 0)], [[0, 36], [0.5, 34], [1, 22]], (9, 6), marks=[ribs(20, 4, sharp=0.7)]), -1, "ForeArm")
    for dx, dz, paint, y0, y1, w in ((26, 14, "mirror", 60, -1000, 1.0), (56, -44, "slate", -40, -900, 0.8), (4, 62, "ink_shell", -90, -740, 0.62)):
        rows = [[0, 26, 7], [0.12, 74, 13], [0.42, 92, 14], [0.75, 58, 10], [1, 2, 1]]

        def at(u, v, dx=dx, dz=dz, y0=y0, y1=y1, w=w, rows=rows):
            v = np.clip(v, 0, 1)
            deep, thick = np.moveaxis(spline(rows, v), -1, 0)
            a = u * 2 * np.pi
            c, q = np.cos(a), np.sin(a)
            # The front edge is straight, the back runs up to it.
            return np.stack([dx + q * thick * w - 20 * v * v, y0 + (y1 - y0) * v, dz + (c * deep - deep * 0.3 + 26 * v) * w], -1)

        b.add(Part("blade", paint, "ForeArm", at, (10, 9), loop=True, marks=[rings(210, 4, "gap", 2.0, 120, 900, 0.2, 3), torn_rows("nickel_pale", 500, 800, 1, 10, 90, 63, 0.4) if paint != "mirror" else ribs(1e6, 0)]), -1, "ForeArm")
    b.add(shell("gauntlet", "ink_shell", "ForeArm", fore, [[-250, -40, 150], [-120, -60, 180], [0, -20, 160], [66, 60, 120]], lift=8, thick=16, rim=9, steps=(10, 6), marks=[border(9, 1.6, 1.2), torn_rows("nickel", 0, 120, -1, 9, 100, 65, 0.6), port(20, 220, 13)]), -1, "ForeArm")


SOLE = -505


def legs(b):
    b.both(lambda s: [
        tube("thigh_core", "ink_dry", "UpLeg", [(-6, 40, -6), (0, -120, -2), (2, -300, 0), (0, -484, 0)], [[0, 68], [0.4, 56], [1, 40]], (11, 7), marks=[ribs(24, 3.6, sharp=0.7)]),
        lathe("hip_joint", "nickel", "UpLeg", (-70, 0, 0), (1, 0, 0), [(0, 0.5), (6, 52), (112, 56), (124, 40), (116, 0.5)], (14, 0), marks=[band(150, 156, "gap", -1.5)]),
    ], "UpLeg")
    b.add(tube("hip_beam", "ink_dry", "Hips", [(-176, 990, 0), (0, 1010, -6), (176, 990, 0)], [[0, 50], [0.5, 74], [1, 50]], (9, 5), marks=[ribs(20, 4)]))
    thigh = loft([(-470, 52, 52), (-300, 64, 76), (-140, 78, 90), (0, 86, 92), (80, 92, 80), (150, 96, 56)])
    shin = loft([(-420, 30, 40, 0, -14), (-280, 44, 60, 0, -12), (-130, 56, 74, 0, -6), (0, 50, 68, 0, 6), (110, 34, 44, 0, 18)])
    for s in (1, -1):
        b.add(shell("thigh", "mirror" if s < 0 else "ink_shell", "UpLeg", thigh, [[-446, -30, 74], [-330, -42, 104], [-180, -46, 128], [-40, -30, 140], [60, 6, 132]], lift=6, thick=18, rim=10, steps=(9, 8), marks=[
            border(9, 1.6, 1.2), *([] if s < 0 else [seam([[-130, 280], [150, 300]], 1.8, 1.6), port(20, 220, 14), slots(20, 150, 48, 5, 5), torn_rows("void", 0, 130, -1, 9, 80, 71, 0.6)])]), s, "UpLeg")
        b.add(lathe("knee", "nickel", "Leg", (-50, 0, 4), (1, 0, 0), [(0, 0.5), (6, 38), (94, 40), (102, 28), (92, 0.5)], (14, 0), marks=[band(48, 52, "gap", -1.5), band(130, 134, "gap", -1.5)]), s, "Leg")
        # One long blade before the shin, torn level once.
        for i, (y0, y1, dx, paint) in enumerate(((-440, -270, 0, "ink_shell"), (-262, 40, 12, "midnight"))):
            b.add(moved(shell("shin", paint, "Leg", shin, [[y0, -44 - 10 * i, 60], [(y0 + y1) / 2, -58, 78], [y1, -50 + 22 * i, 66 - 22 * i]], lift=12, thick=18, rim=9, steps=(9, 6), marks=[
                border(9, 1.6, 1.2), *([torn_rows("nickel", 60, 160, s, 9, 80, 81 + i, 0.5)] if i == 0 else [slots(0, 170, 40, 5, 6), bolt([-44, 220], [44, 220], r=4), crack([[-60, 140], [-20, 90], [-30, 10]], 2.4, 2.6, 27 + s)])]), dx), s, "Leg")
        b.add(tube("thigh_core", "ink_dry", "Leg", [(0, 0, 0), (0, -160, -14), (0, -400, -18), (0, -450, -16)], [[0, 36], [0.35, 42], [1, 24]], (9, 6)), s, "Leg")
        foot(b, s)


def foot(b, s):
    """A narrow block, cut off blunt, and a bar behind. Flat on the floor."""
    def at(u, v):
        v = np.clip(v, 0, 1)
        w = u * 2 * np.pi
        c, q = np.sign(np.cos(w)) * np.abs(np.cos(w)) ** 0.45, np.sign(np.sin(w)) * np.abs(np.sin(w)) ** 0.45
        half = np.interp(v, [0, 0.05, 0.3, 0.95, 1], [2, 36, 42, 40, 2])
        high = np.interp(v, [0, 0.05, 0.3, 0.95, 1], [8, 66, 62, 30, 6])
        return np.stack([4 + c * half, SOLE + high / 2 + q * high / 2, -76 + 240 * v], -1)

    b.add(Part("toe", "ink_shell", "Leg", at, (10, 5), loop=True, rims=((), (0.05, 0.95)), marks=[ribs(44, 1.8, sharp=0.3)]), s, "Leg")


DETAIL = {"pane": 1, "pane_late": 1, "arc": 0.5, "mask": 0.62, "core": 0.52, "shin": 0.62, "thigh": 0.64, "arm_shell": 0.62, "gauntlet": 0.6, "blade": 0.9, "breast": 0.62, "tail": 0.5, "arm_core": 0.5, "thigh_core": 0.5, "toe": 0.6}


def build():
    b = Boss("boss_05_masked_wraith", 1.711, 318, 612, 794, 272, 3517, PAINTS)
    for draw in (panes, head, trunk, tails, arms, legs):
        draw(b)
    return b
