"""Sector IV, the Ink Colossus: a drop of ink the size of a room, and the thin pale machine that has to carry it.

The large shape is a black mirror ball, open in front, cut into level slices that jumped sideways like a torn picture. A
mask hangs before the opening: white, blind, split down the middle, with nothing behind it. White shells with dark seams
lie over black cables, one side whole, the other missing pieces. One cyan line. Built from boss_bench.py.
"""
import numpy as np

from boss_bench import RAD, Boss, crack, horn, ring_of, rings, slab, torn_rows
from hero_kit import ball, body, dome, lathe, loft, outward, shell, smooth, spline, tube
from hero_marks import band, bolt, border, inlay, patch, port, ribs, seam, slots

# The Zone palettes of Sector IV (zonePalettes.ts), lighter or darker: chalk, nickel, ink, and the cyan of two Zones.
# Polished is only `mirror`, on three parts: the sphere, the striking forearm, one thigh.
PAINTS = {
    "porcelain": (0xDCDDDF, 0.32, 0.0, 0, "lacquer"),
    "chalk": (0xAEB1B7, 0.5, 0.0, 0, "lacquer"),
    "mirror": (0x17181B, 0.08, 0.0, 0, "glass"),
    "ink_shell": (0x2B2C31, 0.34, 0.1, 0, "lacquer"),
    "ink_dry": (0x222326, 0.74, 0.0, 0, "cloth"),
    "nickel": (0x6D7480, 0.36, 0.9, 0, "metal"),
    "nickel_pale": (0xB6BFCB, 0.28, 1.0, 0, "metal"),
    "hose": (0x1B1C1F, 0.5, 0.0, 0, "cloth"),
    "void": (0x08090A, 0.9, 0.0, 0, "none"),
    "cut": (0x3B83A6, 0.3, 0.0, 1, "none"),
}
# Room on the map: what the player looks at gets more, what lies inside gets less.
SHRINK = {"mask": 1.7, "mask_back": 0.5, "orb": 0.72, "orb_inside": 0.5, "core": 0.6, "breast": 1.15, "neck": 0.8, "torn_row": 0.8, "thigh_core": 0.5, "arm_core": 0.6}

ORB = np.array([0.0, 1758, -168])
BALL = ball(ORB, (352, 342, 336), pole=(0, 1, 0), up=(0, 0, 1))


def orb(b):
    """Level slices from the crown to the foot of the ball: polar angles, how far each is open to the left and right of the
    front, and how far it jumped."""
    slices = [
        # from, to, open left, open right, jump x, jump z, paint
        (2.5, 33, 96, 104, 10, -6, "mirror"),
        (34.5, 53, 70, 76, -34, 0, "mirror"),
        (54.5, 74, 62, 64, 16, 4, "mirror"),
        (75.5, 91, 66, 60, 62, -4, "mirror"),
        (92.5, 113, 64, 70, -14, 0, "mirror"),
        (114.5, 138, 84, 80, 26, -10, "mirror"),
    ]
    for i, (f0, f1, left, right, dx, dz, paint) in enumerate(slices):
        # Angles run towards the right hand here.
        a0, a1 = right, 360 - left
        m = (f0 + f1) / 2
        step = 1.5
        part = shell("orb", paint, "Chest", BALL, [[f0, a0 + 5, a1 - 2], [m, a0 - 1, a1 + 2], [f1, a0 + 3, a1 - 6]], lift=0, thick=13, rim=11, steps=(20 if i else 14, 1 if i else 3),
                     marks=[border(12, 1.6, 1.2), *([torn_rows("nickel_pale", 6, 118, 1, 7.5, 150, 3 + i, 0.5)] if i in (1, 4) else []), *([torn_rows("cut", 20, 60, -1, 7.5, 90, 9, 0.6)] if i == 3 else [])])
        draw = part.at
        part.at = (lambda d, x, z: lambda u, v: d(u, v) + (x, 0, z))(draw, dx, dz)
        b.add(part)
    # What the slices were cut from: a dull core a hand further in; it closes the gaps.
    core = ball(ORB, (322, 312, 306), pole=(0, 1, 0), up=(0, 0, 1))
    b.add(shell("orb_core", "void", "Chest", core, [[4, 92, 268], [45, 76, 284], [90, 68, 292], [134, 86, 274]], lift=0, thick=2, rim=6, steps=(16, 8), marks=[rings(21, 2.4, "cut", 0.5, 226, 262, 0.35, 4)]))
    # Inside: exact rings that run to one point behind the head.
    inner = ball(ORB + (0, 0, 14), (312, 302, 300), pole=(0, -0.08, 1), up=(0, 1, 0))
    b.add(dome("orb_inside", "ink_dry", "Chest", inner, 74, 179, thick=0, rim=4, size=300, steps=(26, 7), marks=[rings(26, 4.5, "void", 4.0), rings(26, 2.0, "nickel_pale", 0.2, 60, 320, 0.3, 7)]), inside=True)
    # A lit edge along part of the opening, stopped dead where the slices tore.
    rim = lambda a: ORB + np.stack([330 * np.sin(a), 322 * np.cos(a), np.full(np.shape(a), 52.0) - 26 * np.cos(a)], -1)
    for lo, hi, n in ((-2.55, -1.18, 14), (-0.92, -0.62, 4)):
        b.add(ring_of(lambda u, lo=lo, hi=hi: rim(lo + (hi - lo) * np.asarray(u)), 6.5, (n, 4), "rim_light", "cut", "Chest"))
    # Rows that left the ball. They lie level with the slices they came from.
    rows = [(404, 1838, -150, 104, 22, "mirror"), (462, 1806, -138, 58, 13, "nickel_pale"), (398, 1660, -196, 88, 20, "mirror"), (470, 1688, -180, 40, 12, "mirror"),
            (-412, 1892, -176, 96, 20, "mirror"), (-474, 1868, -160, 46, 11, "nickel_pale"), (-392, 1712, -190, 76, 24, "mirror"), (-452, 1742, -170, 34, 11, "porcelain")]
    for x, y, z, w, h, paint in rows:
        k = 1 if x > 0 else -1
        b.add(slab("torn_row", paint, "Chest", [(x - w / 2, y - h / 2, z - k * w * 0.35), (x + w / 2, y - h / 2, z + 0 * w), (x + w / 2 - 6, y + h / 2, z), (x - w / 2 + 5, y + h / 2, z - k * w * 0.35)], 26, sharp=True))


# --- the mask ----------------------------------------------------------------------------------------------------------
FACE_AT = loft([(1690, 26, 40, 0, 86), (1722, 52, 72, 0, 72), (1770, 74, 98, 0, 56), (1830, 90, 112, 0, 44), (1900, 97, 118, 0, 36), (1965, 90, 112, 0, 26), (2018, 66, 86, 0, 16), (2050, 26, 40, 0, 10)], 0.94)


def face(a, y):
    """The outline of a face and nothing in it: two shallow hollows, a brow that runs into the nose, a chin."""
    p = FACE_AT(a, y)
    n = p - np.stack([np.zeros_like(p[..., 0]), p[..., 1], np.full_like(p[..., 0], 20.0)], -1)
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
    w = np.abs((np.asarray(a) + 180) % 360 - 180)
    hollow = 21 * np.exp(-(((w - 29) / 15.0) ** 2) - ((y - 1884) / 27.0) ** 2)
    cheek = 13 * np.exp(-(((w - 46) / 20.0) ** 2) - ((y - 1784) / 46.0) ** 2)
    nose = 15 * np.exp(-((w / 9.0) ** 2)) * smooth(1788, 1822, y) * (1 - smooth(1850, 1925, y))
    brow = 8 * np.exp(-(((w - 24) / 24.0) ** 2) - ((y - 1928) / 15.0) ** 2)
    mouth = 5 * np.exp(-((w / 26.0) ** 2) - ((y - 1762) / 7.0) ** 2)
    return p + n * (nose + brow - hollow - cheek - mouth)[..., None]


def head(b):
    H = "Head"
    # The left half hangs lower than the right one, and stands a little forward.
    whole = [[1692, 2, 40], [1740, 2, 74], [1820, 2, 92], [1900, 2, 98], [1980, 2, 92], [2040, 4, 64]]
    left = shell("mask", "porcelain", H, face, whole, lift=0, thick=12, rim=8, steps=(13, 21), marks=[border(9, 1.4, 1.0), crack([[34, 352], [8, 286], [44, 232], [70, 214]], 2.2, 2.4, 5), bolt([60, 60], [74, 250], r=4), slots(66, 150, 26, 4, 5)])
    draw = left.at
    left.at = lambda u, v: draw(u, v) + (7, -20, 9)
    b.add(left)
    right = [[1736, -70, -1], [1820, -92, -1], [1900, -98, -1], [1962, -94, -1], [2004, -70, -1], [2042, -44, -3]]
    b.add(shell("mask", "porcelain", H, face, right, lift=0, thick=12, rim=8, steps=(13, 19), marks=[border(9, 1.4, 1.0), crack([[-20, 0], [-44, 60], [-26, 120]], 2.4, 2.6, 8), torn_rows("void", 40, 150, -1, 8, 84, 21, 0.62), bolt([-72, 210], r=4)]))
    # The inside of the mask: dark. Nobody is there.
    b.add(shell("mask_back", "void", H, face, [[1716, -50, 50], [1800, -86, 86], [1900, -94, 94], [1990, -82, 82], [2030, -54, 54]], lift=-15, thick=0, rim=4, steps=(9, 7)), inside=True)
    # The line between the halves.
    b.add(slab("cut_line", "cut", H, [(-5, 1846, 132), (7, 1846, 134), (7, 2024, 88), (-5, 2024, 86)], 8, sharp=True))
    # A frame of three thin bars holds it from behind; the missing chin shows them.
    for x, y0, y1, z in ((-46, 1716, 1990, 70), (0, 1700, 2010, 58), (46, 1730, 1986, 70)):
        b.add(horn("frame", "nickel", H, [(x * 0.5, y0, 12), (x, y0 + 60, z - 22), (x * 1.1, (y0 + y1) / 2, z - 40), (x * 0.9, y1 - 30, z - 58), (x * 0.4, y1, -20)], [5, 8, 8, 8, 5], (6, 7)))
    for s in (1, -1):
        b.add(lathe("temple", "nickel" if s < 0 else "porcelain", H, (s * 84, 1886, 14), (s, 0, -0.12), [(-14, 40), (12, 40), (19, 31), (8, 24), (14, 0.5)], (22, 0), marks=[band(48, 60, "void"), band(66, 80, "nickel"), bolt(*[(x * 40 - 100, 13) for x in range(6)], r=3)]), 1)


# --- trunk -------------------------------------------------------------------------------------------------------------
TRUNK = loft([(900, 60, 58, 0, -4), (960, 116, 84, 0, -6), (1040, 132, 92, 0, -8), (1110, 104, 78, 0, -10), (1190, 78, 64, 0, -10), (1270, 86, 68, 0, -12), (1370, 138, 92, 0, -16), (1470, 184, 112, 0, -20), (1560, 200, 112, 0, -26), (1630, 168, 96, 0, -34), (1680, 96, 70, 0, -40)], 0.94)


def trunk(b):
    waist = lambda p: b.between(1100, 1330, "Hips", "Chest")(p) * 0.4 + b.between(1130, 1190, "Hips", "Spine")(p) * 0.6 * (p[:, 1] < 1262)[:, None] + b.between(1330, 1400, "Spine", "Chest")(p) * 0.6 * (p[:, 1] >= 1262)[:, None]
    b.add(body("core", "ink_dry", waist, TRUNK, 902, 1678, (18, 14), marks=[ribs(19, 5.0, 190, 420, sharp=0.6)]))
    # A column of discs in the small of the back and one hose at each side.
    for i in range(3):
        b.add(lathe("vertebra", "nickel" if i % 2 else "ink_shell", "Spine", (0, 1172 + i * 74, -88 + i * 2), (0, 1, 0.04), [(0, 26), (24, 42), (48, 26)], (14, 0)))
    for s in (1, -1):
        b.add(tube("flank_hose", "hose", b.between(1130, 1420, "Hips", "Chest"), [(s * 96, 1076, 30), (s * 112, 1170, 48), (s * 98, 1290, 52), (s * 140, 1420, 62)], 15, (8, 9), marks=[ribs(11, 2.6)]))
        b.add(tube("flank_hose", "nickel_pale" if s < 0 else "hose", b.between(1130, 1420, "Hips", "Chest"), [(s * 74, 1070, 66), (s * 72, 1180, 74), (s * 60, 1300, 72), (s * 84, 1430, 92)], 7, (6, 8)))
    # Hips: two white plates that do not meet, and the dark piece between them.
    b.add(shell("groin", "ink_shell", "Hips", TRUNK, [[908, -20, 20], [980, -34, 34], [1070, -30, 30], [1104, -22, 22]], lift=16, thick=16, rim=9, steps=(6, 6), marks=[border(9, 1.6, 1.2), seam([[0, 0], [0, 210]], 1.8, 1.6), slots(0, 128, 40, 5, 4)]))
    b.add(shell("hip", "porcelain", "Hips", TRUNK, [[936, 40, 116], [1010, 36, 150], [1070, 42, 158], [1106, 58, 140]], lift=22, thick=20, rim=11, steps=(9, 6), marks=[border(10, 1.6, 1.2), seam([[20, 0], [34, 80], [90, 96]], 1.8, 1.6), port(-40, 100, 17), bolt([-80, 34], [84, 130], r=4.5)]))
    b.add(shell("hip", "ink_shell", "Hips", TRUNK, [[950, -112, -44], [1020, -146, -38], [1092, -150, -46]], lift=18, thick=18, rim=11, steps=(9, 5), marks=[border(10, 1.6, 1.2), torn_rows("nickel", 10, 130, 1, 9, 70, 31, 0.5)]))
    b.add(shell("tail_plate", "ink_shell", "Hips", TRUNK, [[930, 160, 200], [1010, 156, 204], [1100, 164, 196]], lift=18, thick=16, rim=8, steps=(5, 5), marks=[border(8, 1.5, 1.2), slots(0, 90, 34, 5, 6)]))
    # Breast: the left shell is whole, the right one ends in the middle of itself.
    b.add(shell("breast", "porcelain", "Chest", TRUNK, [[1352, 10, 58], [1420, 5, 92], [1520, 4, 108], [1606, 8, 104], [1660, 22, 82]], lift=26, thick=22, rim=12, steps=(13, 11), marks=[
        border(11, 1.8, 1.4), seam([[-86, 210], [-10, 214], [44, 150], [120, 140]], 2.0, 1.8), seam([[44, 150], [30, 60], [-50, 40]], 2.0, 1.8), port(78, 206, 19), port(18, 104, 12, "cut"), bolt([-70, 250], [-90, 70], [104, 90], [30, 262], r=5), slots(74, 60, 44, 5, 5, 0.3), crack([[-110, 160], [-64, 122], [-72, 60]], 2.2, 2.4, 12)]))
    b.add(shell("breast", "porcelain", "Chest", TRUNK, [[1512, -96, -9], [1560, -108, -5], [1612, -104, -8], [1660, -82, -22]], lift=26, thick=22, rim=11, steps=(13, 7), marks=[
        border(11, 1.8, 1.4), torn_rows("void", 6, 96, 1, 9, 120, 41, 0.75), port(-60, 112, 19), bolt([60, 120], [-120, 70], r=5)]))
    # What it leaves open: level ribs of dark steel, bent round the core, each with another end.
    for i, (y, a0, a1) in enumerate(((1372, -70, -14), (1408, -92, -8), (1444, -80, -24), (1480, -100, -10))):
        b.add(shell("rib", "nickel" if i != 1 else "nickel_pale", "Chest", TRUNK, [[y - 11, a0, a1], [y, a0 - 3, a1 + 2], [y + 11, a0, a1 - 3]], lift=19, thick=15, rim=5, steps=(9, 2)))
    # The seam goes on under the mask, lit for a short piece.
    b.add(slab("cut_line", "cut", "Chest", [(-7, 1448, 100), (3, 1448, 101), (3, 1590, 100), (-7, 1590, 99)], 8, sharp=True))
    # Neck: a sheaf of hoses into nothing.
    for x, z, r, paint in ((-34, 4, 17, "hose"), (30, 10, 19, "hose"), (0, -26, 22, "hose"), (52, -34, 9, "nickel_pale")):
        b.add(tube("neck", paint, b.between(1660, 1770, "Chest", "Head"), [(x * 1.3, 1636, z - 30), (x * 1.2, 1690, z - 18), (x, 1750, z + 2), (x * 0.8, 1830, z + 12)], r, (8, 8), marks=[ribs(11, 2.6)] if r > 10 else []))
    # Struts from the shoulders to the ball, or it would float.
    for s in (1, -1):
        b.add(horn("strut", "nickel", "Chest", [(s * 120, 1600, -90), (s * 176, 1568, -190), (s * 150, 1500, -300)], [20, 18, 15], (8, 4)))
        b.add(tube("torn_hose", "hose", "Chest", [(s * 60, 1500, -330), (s * 96, 1400, -330), (s * (74 + 20 * s), 1290 + 30 * s, -280), (s * 118, 1196 + 40 * s, -300)], [[0, 13], [0.9, 12], [1, 8]], (7, 9), marks=[ribs(10, 2.0)]))


# --- limbs -------------------------------------------------------------------------------------------------------------
def shoulders(b):
    def make(s):
        x = b.at["Arm_L"][0]
        beam = tube("yoke", "ink_dry", "Shoulder", [(118, 1590, -40), (220, 1606, -40), (320, 1596, -22), (x, 1560, 0)], [[0, 78], [0.5, 60], [1, 58]], (12, 8), marks=[ribs(18, 4.4, sharp=0.6)])
        rod = horn("yoke_rod", "nickel_pale", "Shoulder", [(140, 1520, 52), (270, 1530, 60), (x - 24, 1540, 44)], [11, 13, 11], (8, 3))
        return [beam, rod]

    b.both(make)
    for s in (1, -1):
        for j, (y, z0, z1, x0, x1) in enumerate(((1664, 70, -70, 150, 330), (1636, 92, -40, 216, 412))):
            paint = ("porcelain", "ink_shell")[(j + (s < 0)) % 2]
            b.add(slab("collar", paint, "Shoulder", [(x0, y + 8, z0), (x1, y - 44, z0 * 0.5), (x1 + 26, y - 40, z1 * 0.4), (x0 - 10, y + 16, z1)], 24, (3, 3), marks=[border(9, 1.6, 1.2), slots(0, 60, 46, 5, 4)]), s)
        paint = "porcelain" if s > 0 else "ink_shell"
        # The joint is a drum that faces forward: rings, a dark well, one lens.
        b.add(lathe("drum", paint, "Arm", (0, 0, 0), (0.18, 0.05, 1), [(-96, 0.5), (-90, 74), (62, 80), (76, 66), (62, 52), (70, 0.5)], (28, 0), marks=[band(210, 216, "gap", -1.5), band(262, 300, "nickel"), rings(9, 2, "gap", 1.5, 262, 300), bolt(*[(x * 62 - 220, 60) for x in range(8)], r=5)]), s, "Arm")
    # Left: one long calm shell. Right: it broke off, and the rows it was made of stand out of the stump.
    over = loft([(-360, 62, 60), (-240, 74, 82), (-120, 90, 98), (0, 104, 112), (80, 108, 104), (180, 116, 70)])
    b.add(shell("arm_shell", "porcelain", "Arm", over, [[-352, 92, 104], [-270, 44, 146], [-170, 6, 172], [-50, 26, 158], [50, 40, 140], [118, 70, 116], [176, 90, 102]], lift=8, thick=22, rim=12, steps=(9, 11), marks=[
        border(11, 1.8, 1.4), seam([[-150, 190], [150, 172]], 2.0, 1.8), port(0, 258, 20), bolt([-48, 60], [44, 60], r=5), slots(0, 120, 60, 5.5, 5), crack([[60, 420], [34, 340], [60, 280]], 2.4, 2.6, 17)]), 1, "Arm")
    b.add(shell("arm_shell", "ink_shell", "Arm", over, [[-120, 30, 150], [-30, 24, 160], [50, 40, 144], [118, 66, 120], [186, 92, 100]], lift=8, thick=22, rim=12, steps=(9, 7), marks=[border(11, 1.8, 1.4), torn_rows("nickel_pale", 4, 80, 1, 8, 110, 51, 0.6)]), -1, "Arm")
    for y, a0, a1, lift in ((-146, 50, 130, 12), (-172, 20, 118, 2), (-200, 62, 150, 14)):
        b.add(shell("arm_row", "ink_shell" if lift > 5 else "nickel", "Arm", over, [[y - 10, a0, a1], [y + 10, a0 + 3, a1 - 4]], lift=lift, thick=14, rim=5, steps=(7, 1)), -1, "Arm")


def arms(b):
    def upper(s):
        return [
            tube("arm_core", "ink_dry", "Arm", [(0, 30, 0), (2, -110, -2), (2, -240, -2), (0, -372, 0)], [[0, 58], [0.5, 50], [1, 44]], (11, 7), marks=[ribs(20, 3.6, sharp=0.7)]),
            tube("arm_hose", "hose", "Arm", [(-40, -30, 40), (-58, -140, 44), (-40, -260, 48), (-14, -360, 40)], 12, (7, 7), marks=[ribs(10, 2)]),
            lathe("elbow", "nickel", "ForeArm", (-52, 0, 0), (1, 0, 0), [(0, 0.5), (4, 48), (98, 50), (106, 34), (96, 0.5)], (20, 0), marks=[band(56, 60, "gap", -1.5), band(128, 132, "gap", -1.5), ribs(11, 1.6, 66, 122, sharp=0.5)]),
        ]

    b.both(lambda s: [upper(s)[0], upper(s)[1]], "Arm")
    b.both(lambda s: [upper(s)[2]], "ForeArm")
    # Left forearm: long and whole. Fingers like needles down to the shin.
    fore = loft([(-490, 50, 34), (-380, 48, 54), (-240, 64, 74), (-110, 76, 86), (-10, 74, 74), (60, 84, 60), (130, 104, 40)])
    b.add(tube("arm_core", "ink_dry", "ForeArm", [(0, 10, 0), (4, -160, 4), (2, -400, 0)], [[0, 44], [0.4, 46], [1, 30]], (10, 5)), 1, "ForeArm")
    b.add(shell("gauntlet", "porcelain", "ForeArm", fore, [[-486, 58, 76], [-400, -6, 132], [-290, -58, 182], [-130, -70, 196], [-20, -30, 176], [50, 50, 140], [128, 92, 106]], lift=6, thick=18, rim=11, steps=(11, 11), marks=[
        border(10, 1.7, 1.3), seam([[-200, 170], [200, 152]], 2.0, 1.8), inlay([[-52, 190], [-46, 380]], 5, "nickel_pale"), port(40, 330, 16), port(40, 288, 9, "cut"), slots(30, 90, 60, 5, 6, 0.2), bolt([-90, 230], [96, 230], [-60, 50], r=4.5), crack([[90, 470], [56, 400], [80, 350]], 2.4, 2.6, 23)]), 1, "ForeArm")
    for j, (x, z, l) in enumerate(((22, 40, 250), (30, 14, 310), (26, -14, 296), (16, -38, 236), (-30, 30, 170))):
        b.add(horn("finger", "nickel_pale" if j == 1 else "ink_shell", "ForeArm", [(x * 0.7, -384, z), (x + 14, -384 - l * 0.34, z * 1.25), (x + 6, -384 - l * 0.7, z * 1.4 + 14), (x - 26, -384 - l, z * 1.4 + 48)], [15, 14, 9, 0.8], (6, 8), 0.8, marks=[ribs(l * 0.34, 2.4, sharp=0.3)]), 1, "ForeArm")
    # Right forearm: a mirror slab that tore into level slices. Its lowest one is the edge it strikes with.
    slabby = loft([(-760, 74, 120), (-560, 96, 150), (-300, 106, 160), (-60, 96, 132), (90, 60, 84)], 0.72)
    b.add(tube("arm_core", "ink_dry", "ForeArm", [(0, 20, 0), (4, -200, 0), (6, -430, 0), (6, -640, 4)], [[0, 46], [0.5, 44], [1, 34]], (10, 7), marks=[ribs(22, 4, sharp=0.7)]), -1, "ForeArm")
    for i, (lo, hi, a0, a1, dx, dz) in enumerate(((-752, -590, -34, 160, 10, 26), (-580, -462, -58, 176, -6, -34), (-452, -300, -64, 190, 12, 18), (-290, -190, -40, 168, -4, 60), (-180, 40, -50, 176, 8, -8))):
        part = shell("slab", "mirror" if i != 3 else "porcelain", "ForeArm", slabby, [[lo, a0 + 6, a1 - 8], [(lo + hi) / 2, a0, a1], [hi, a0 + 3, a1 - 4]], lift=6, thick=24, rim=12, steps=(9, 1), marks=[border(11, 1.8, 1.4), *([torn_rows("cut", 12, 110, -1, 8, 90, 61, 0.45)] if i == 2 else [torn_rows("nickel_pale", 6, 200, 1, 8, 90, 62 + i, 0.4)] if i in (0, 4) else [])])
        draw = part.at
        part.at = (lambda d, x, z: lambda u, v: d(u, v) + (x, 0, z))(draw, dx, dz)
        b.add(part, -1, "ForeArm")
    for z0, z1, low in ((150, 78, -846), (74, 6, -806), (2, -62, -872), (-66, -118, -792)):
        b.add(slab("edge", "nickel_pale", "ForeArm", [(66, low, (z0 + z1) / 2 + 8), (66, low, (z0 + z1) / 2 - 8), (74, -742, z1), (74, -742, z0)], 20, sharp=True), -1, "ForeArm")
    for z in (-70, 74):
        b.add(horn("rod", "nickel_pale", "ForeArm", [(30, 0, z * 0.6), (40, -240, z), (34, -700, z * 0.9)], [12, 13, 11], (7, 4)), -1, "ForeArm")


def legs(b):
    b.both(lambda s: [
        tube("thigh_core", "ink_dry", "UpLeg", [(-6, 40, -6), (0, -120, -2), (2, -300, 0), (0, -484, 0)], [[0, 86], [0.4, 74], [1, 54]], (12, 8), marks=[ribs(26, 3.8, sharp=0.7)]),
        tube("arm_hose", "hose", "UpLeg", [(-50, -20, 62), (-66, -170, 64), (-44, -330, 70), (-30, -450, 52)], 12, (7, 7), marks=[ribs(10, 2)]),
    ], "UpLeg")
    for s in (1, -1):
        b.add(lathe("hip_joint", "nickel", "UpLeg", (-104, 0, 0), (1, 0, 0), [(0, 0.5), (6, 70), (154, 78), (172, 52), (160, 0.5)], (20, 0), marks=[band(90, 95, "gap", -1.5), band(200, 206, "gap", -1.5)]), s, "UpLeg")
        b.add(tube("hip_beam", "ink_dry", "Hips", [(s * 40, 1010, -6), (s * 120, 1004, -4), (s * 176, 992, 0)], [[0, 92], [1, 74]], (10, 3), marks=[ribs(20, 4)]))
    thigh = loft([(-470, 70, 66), (-300, 86, 98), (-140, 104, 114), (0, 116, 116), (80, 128, 104), (190, 138, 70)])
    shin = loft([(-400, 44, 56, 0, -14), (-280, 62, 78, 0, -12), (-130, 76, 92, 0, -6), (0, 70, 88, 0, 6), (100, 62, 74, 0, 14)])
    for s in (1, -1):
        light, dark = ("ink_shell", "porcelain") if s > 0 else ("porcelain", "ink_shell")
        b.add(shell("thigh", "mirror" if s > 0 else light, "UpLeg", thigh, [[-468, 2, 26], [-380, -36, 80], [-250, -48, 122], [-100, -36, 142], [20, 10, 134], [110, 58, 118], [184, 88, 104]], lift=6, thick=20, rim=12, steps=(9, 11), marks=[
            border(11, 1.8, 1.4), seam([[-160, 300], [200, 330]], 2.0, 1.8), *([] if s > 0 else [port(20, 236, 17), bolt([-60, 90], [70, 100], r=5), slots(24, 160, 56, 5, 5), torn_rows("void", 0, 130, -1, 9, 80, 71, 0.6)])]), s, "UpLeg")
        b.add(lathe("knee", "nickel", "Leg", (-66, 0, 6), (1, 0, 0), [(0, 0.5), (6, 52), (126, 54), (134, 38), (122, 0.5)], (20, 0), marks=[band(62, 66, "gap", -1.5), band(160, 164, "gap", -1.5), ribs(12, 1.6, 74, 152, sharp=0.5)]), s, "Leg")
        b.add(shell("knee_cap", dark, "Leg", shin, [[-70, -8, 8], [-20, -40, 40], [40, -36, 36], [96, -10, 10]], lift=24, thick=18, rim=9, steps=(7, 5), marks=[border(9, 1.6, 1.2), slots(0, 60, 44, 5, 3)]), s, "Leg")
        b.add(shell("shin", dark, "Leg", shin, [[-430, 0, 22], [-350, -44, 62], [-230, -72, 98], [-120, -70, 110], [-50, -30, 116], [30, 66, 108]], lift=8, thick=18, rim=11, steps=(9, 9), marks=[
            border(10, 1.7, 1.3), inlay([[18, 40], [30, 300]], 5, "nickel_pale" if s > 0 else "nickel"), port(66, 250, 14), bolt([-60, 270], [-44, 40], r=4.5), *([crack([[-120, 180], [-60, 150], [-50, 90]], 2.4, 2.6, 27), slots(70, 180, 40, 5, 5)] if s > 0 else [torn_rows("nickel", 20, 180, 1, 9, 80, 81, 0.5)])]), s, "Leg")
        b.add(shell("calf", "ink_shell", "Leg", shin, [[-360, 120, 262], [-200, 112, 266], [-70, 122, 258]], lift=8, thick=14, rim=9, steps=(9, 6), marks=[border(9, 1.6, 1.2), slots(0, 150, 60, 6, 7)]), s, "Leg")
        b.add(tube("thigh_core", "ink_dry", "Leg", [(0, 0, 0), (0, -160, -8), (0, -400, -14), (0, -440, -14)], [[0, 50], [0.4, 54], [1, 38]], (10, 6)), s, "Leg")
        foot(b, s, dark)


SOLE = -505
# Share of the drawn steps. Outlines and the mask keep more, round bars and what lies inside need less.
DETAIL = {"orb": 0.8, "yoke": 0.34, "knee_cap": 0.3, "instep": 0.3, "arm_core": 0.4, "thigh_core": 0.4, "drum": 0.4, "hip_joint": 0.4, "mask": 0.52, "orb_core": 0.42, "orb_inside": 0.5, "core": 0.52, "toe": 0.4, "neck": 0.45, "arm_hose": 0.4, "flank_hose": 0.45, "calf": 0.4, "rib": 0.35, "arm_row": 0.35, "vertebra": 0.45, "frame": 0.4, "torn_hose": 0.45, "arm_shell": 0.62, "gauntlet": 0.66, "thigh": 0.64, "shin": 0.62, "slab": 0.62, "breast": 0.55, "finger": 0.55, "collar": 0.26, "edge": 0.4, "torn_row": 0.3, "cut_line": 0.4, "rim_light": 0.7}


def foot(b, s, paint):
    """A split hoof of plates: narrow heel, two long toes. Flat on the floor."""
    for x0, x1, turn, long in ((-52, -6, -16, 196), (4, 60, 22, 218)):
        top = lambda f: 62 * (1 - f) ** 1.3 + 14

        def at(u, v, x0=x0, x1=x1, turn=turn, long=long):
            v = np.clip(v, 0, 1)
            w = u * 2 * np.pi
            f = v
            c, q = np.sign(np.cos(w)) * np.abs(np.cos(w)) ** 0.55, np.sign(np.sin(w)) * np.abs(np.sin(w)) ** 0.55
            close = np.sqrt(np.clip(1 - np.maximum((v - 0.86) / 0.14, 0) ** 2, 0, 1)) * np.sqrt(np.clip(1 - np.maximum((0.05 - v) / 0.05, 0) ** 2, 0, 1))
            half = (x1 - x0) / 2 * (1 - 0.34 * f) * close
            h = top(f)
            return np.stack([(x0 + x1) / 2 + turn * f + c * half, SOLE + h / 2 + q * h / 2 * np.maximum(close, 0.05), -40 + long * f], -1)

        from hero_kit import Part

        b.add(Part("toe", "ink_shell", "Leg", at, (10, 6), loop=True, rims=((), (0.05, 0.93)), marks=[ribs(34, 1.6, sharp=0.3)]), s, "Leg")
    b.add(horn("heel", "ink_shell", "Leg", [(0, -440, -10), (0, -470, -62), (0, -492, -96)], [30, 24, 12], (8, 4)), s, "Leg")
    step = loft([(-486, 60, 104, 4, 40), (-450, 54, 84, 4, 26), (-416, 44, 60, 2, 4), (-396, 36, 44, 0, -8)])
    b.add(shell("instep", paint, "Leg", step, [[-482, -58, 58], [-446, -84, 84], [-404, -96, 96]], lift=5, thick=12, rim=8, steps=(11, 5), marks=[border(8, 1.6, 1.2), slots(0, 40, 40, 5, 3)]), s, "Leg")


def build():
    b = Boss("boss_04_ink_colossus", 1.825, 397, 765, 991, 340, 3835, PAINTS)
    for draw in (orb, head, trunk, shoulders, arms, legs):
        draw(b)
    return b
