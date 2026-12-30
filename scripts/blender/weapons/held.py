"""What enemies carry: a bundle of bent bars, a shear blade, a ram, a gas flask, a ring antenna. Few triangles, one lit mark each."""
from bench import *
import drops


def rebar(b, plug):
    b.loft("rubber", [(-90, 0, 0, 20, 20, 2.8), (-66, 0, 0, 29, 27, 3), (76, 1, 0, 26, 25, 3), (100, 0, 0, 19, 19, 3)], 7, 3, axis="y", cuts=[c for i in range(9) for c in b.cutter(lambda: b.box("rubber", (0, -56 + i * 16, 0), (90, 5, 90), 0, (0, 0, .4)))])
    # Three bars, no two of one length, bent by use.
    b.tube("rust", [(4, 60, 0), (22, 260, 10), (40, 520, -6), (26, 770, 2), (34, 909, 8)], 12, 4, 5, ribbed=17, flat=.9)
    b.tube("frame", [(-6, 60, 8), (-32, 280, 14), (-46, 540, 4), (-24, 742, -4), (-30, 858, -12)], 12, 4, 5, ribbed=17)
    b.tube("steel", [(0, 60, -10), (4, 330, -24), (-8, 600, -10), (4, 800, 0)], 10, 4, 4, ribbed=15)
    for y, r, p in ((158, 32, "steel"), (704, 41, "frame"), (774, 40, "steel")):
        b.lathe(p, (0, y, 0), [(-14, r - 5), (-9, r), (9, r), (14, r - 5)], 7, axis="y", bevel=1.6, turn=.2)
    b.plate("shell", [(-44, 690, 6), (-14, 676, 6), (4, 740, 20), (-12, 862, 6), (-34, 880, 4), (-50, 800, 20)], -31, 31, edge=8, both=True, thin=True, cuts=b.slots(-26, 724, 1, 1, (24, 8, 90), 0, .3) + b.slots(-26, 750, 1, 1, (24, 8, 90), 0, .3))
    b.box("seam", (14, 838, 0), (12, 92, 46), 2, (0, 0, -.06))
    b.torn((-30, 858, -12), (-.2, 1, -.2), 10)


def shiv(b, plug):
    b.loft("rubber", [(-74, 4, 0, 15, 15, 2.8), (-58, 3, 0, 22, 19, 2.8), (20, 0, 0, 19, 17, 2.8), (76, 0, 0, 21, 19, 2.8)], 6, 3, axis="y", cuts=[c for i in range(7) for c in b.cutter(lambda: b.box("rubber", (0, -48 + i * 17, 0), (70, 4.5, 70), 0, (0, 0, .3)))])
    b.plate("frame", [(-51, 74, 6), (54, 80, 8), (71, 96, 5), (60, 104, 5), (-40, 101, 10)], -23, 23, edge=6, both=True)
    # A shear leaf with a bitten edge, ground from both sides.
    b.plate("steel", [(-30, 98), (33, 98), (37, 180, 20), (36, 316, 20), (12, 454), (1, 420, 8), (-8, 372), (-21, 300, 8), (-14, 276, 2), (-26, 262, 2)], -12, 12, edge=10, both=True, cuts=b.slots(26, 330, 1, 1, (5, 60, 60), 0, .1))
    for s in (1, -1):
        b.plate("shell", [(-24, 96, 4), (26, 96, 4), (24, 250, 10), (4, 292, 6), (-16, 180, 20)], s * 9, s * 20, edge=5, cuts=b.slots(-6, 124, 1, 1, (18, 6, 90), 0) + b.slots(-6, 140, 1, 1, (18, 6, 90), 0))
        b.box("seam", (14, 206, s * 19.5), (6, 122, 7), 1, (0, 0, .03))
    b.screws([(-10, 166), (-4, 200)], 20, 5)
    b.tube("ember", [(-34, 88, 14), (-46, 40, 20), (-30, -10, 22), (-14, -46, 20)], 5, 3, 3)


def maul(b, plug):
    b.lathe("frame", (0, 0, 0), [(-150, 24), (840, 26)], 8, axis="y")
    b.lathe("shell", (0, 0, 0), [(-162, 26), (-150, 37), (-96, 37), (-80, 27)], 8, axis="y", bevel=2)
    b.loft("rubber", [(-72, 0, 0, 27, 27, 2.6), (-50, 0, 0, 34, 33, 2.8), (96, 0, 0, 33, 32, 2.8), (118, 0, 0, 27, 27, 2.6)], 8, 1, axis="y", cuts=[c for i in range(8) for c in b.cutter(lambda: b.box("rubber", (0, -38 + i * 19, 0), (110, 5, 110), 0, (0, 0, .3)))])
    for y in (538, 662):
        b.lathe("steel", (0, y, 0), [(-16, 32), (-10, 39), (10, 39), (16, 32)], 7, axis="y", bevel=1.6)
    # Ram: a hunched block between two striking plates, one of them split.
    b.loft("shell", [(-134, 934, 0, 82, 86, 4), (-96, 938, 0, 104, 98, 4.4), (70, 942, 0, 116, 104, 4.6), (134, 936, 0, 92, 90, 4)], 8, 3, bevel=4, cuts=b.slots(-52, 936, 6, 24, (11, 116, 40), 104, -.25) + b.slots(-52, 936, 6, 24, (11, 116, 40), -104, -.25) + b.groove([(-120, 880), (-70, 850), (90, 846)], 100, 4, 5))
    b.box("rib", (8, 936, 0), (170, 120, 178), 3)
    for s in (1, -1):
        b.plate("rubber", [(s * 128, 822, 14), (s * 166, 806, 20), (s * 172, 936, 40), (s * 166, 1063, 20), (s * 126, 1046, 14)], -112, 112, edge=14, both=True, thin=True)
        b.box("seam" if s > 0 else "frame", (s * 168, 936, 0), (9, 150, 232), 2)
        for i in range(3):
            if s < 0 and i == 2:
                b.box("steel", (s * 184, 1012, -34), (30, 62, 116), 6, (.12, 0, .1))
                continue
            b.box("steel", (s * 190, 852 + i * 84, 0), (33, 66, 206), 7)
    b.loft("frame", [(748, 0, 0, 30, 30, 3), (800, 0, 0, 58, 52, 3.4), (846, 4, 0, 80, 70, 3.8)], 8, 2, axis="y", bevel=2.5)
    b.tube("rubber", [(24, 590, 0), (104, 672, 8), (128, 800, 10), (98, 880, 0)], 16, 5, 4, ribbed=13)
    b.tube("ember", [(-24, 590, 0), (-98, 660, -10), (-122, 740, -8), (-104, 800, 14)], 13, 4, 4)
    b.torn((-104, 800, 14), (.3, 1, .5), 13)
    b.plate("bone", [(-90, 1040, 10), (60, 1050, 10), (92, 1036, 10), (60, 1062, 14), (-70, 1058, 14)], -58, 40, edge=6, thin=True)
    b.screws([(-104, 890), (104, 880), (104, 1000)], 101, 9)


def canister(b, plug):
    b.lathe("shell", (0, 0, 0), [(-39, 40), (-20, 62), (12, 73), (70, 74)], 8, axis="y", bevel=2, cuts=b.cutter(lambda: b.box("rubber", (0, 30, 74), (40, 44, 22), 4)))
    b.lathe("seam", (0, 0, 0), [(64, 62), (150, 62)], 8, axis="y")
    b.lathe("shell", (0, 0, 0), [(146, 74), (176, 77), (200, 62), (212, 34)], 8, axis="y", bevel=2)
    for i, a in enumerate((.3, 1.7, 3.0, 4.6)):
        n = len(b.parts)
        b.plate("steel" if i != 2 else "ember", [(-11, 0, 4), (11, 0, 4), (8, 100, 20), (13, 196, 4), (-9, 200, 4), (-8, 100, 20)], 66, 79, edge=4, thin=True)
        for o in b.parts[n:]:
            for v in o.data.vertices:
                x, z = v.co.x, v.co.z
                v.co.x, v.co.z = x * cos(a) + z * sin(a), z * cos(a) - x * sin(a)
    b.lathe("frame", (0, 0, 0), [(208, 24), (228, 24), (234, 17)], 6, axis="y", bevel=1.6)
    b.plate("bone", [(-24, 222, 5), (60, 226, 8), (96, 200, 10), (92, 222, 5), (68, 246, 10), (-20, 244, 6)], -22, 22, edge=5, both=True, thin=True)
    b.screws([(-6, 234)], 23, 5)


def mast(b, plug):
    b.lathe("frame", (0, 0, 0), [(-380, 24), (-360, 34), (640, 31), (1230, 24)], 7, axis="y")
    b.loft("rubber", [(-110, 0, 0, 34, 34, 2.8), (-80, 0, 0, 42, 40, 2.8), (90, 0, 0, 40, 38, 2.8), (120, 0, 0, 34, 34, 2.8)], 7, 1, axis="y", cuts=[c for i in range(9) for c in b.cutter(lambda: b.box("rubber", (0, -66 + i * 20, 0), (120, 6, 120), 0, (0, 0, .3)))])
    for y in (-291, 560, 1140):
        b.lathe("steel", (0, y, 0), [(-22, 34), (-15, 45), (15, 45), (22, 34)], 7, axis="y", bevel=2)
    # Head: a tall shell like a closed hood, around a lit eye.
    slots = b.slots(-34, 1330, 1, 1, (70, 9, 200), 0, .2) + b.slots(-34, 1356, 1, 1, (70, 9, 200), 0, .2) + b.slots(34, 1622, 1, 1, (70, 9, 200), 0, .2) + b.slots(34, 1648, 1, 1, (70, 9, 200), 0, .2)
    b.loft("shell", [(1200, 0, 0, 30, 30, 3), (1262, 0, 0, 62, 50, 3.4), (1400, 0, 2, 82, 62, 3.6), (1560, 0, 2, 80, 62, 3.6), (1700, 0, 0, 52, 46, 3.4), (1766, 0, -8, 12, 16, 3)], 8, 5, axis="y", bevel=3, cuts=slots)
    b.lathe("steel", (0, 1490, 0), [(52, 78), (70, 78), (80, 66), (62, 56)], 10, axis="z", bevel=2)
    b.lathe("seam", (0, 1490, 0), [(58, 57), (78, 48), (86, 20)], 8, axis="z")
    for s in (1, -1):
        b.box("seam", (s * 74, 1490, 34), (10, 330, 20), 2)
        b.plate("frame", [(s * 70, 1400, 8), (s * 236, 1376, 10), (s * 240, 1404, 6), (s * 74, 1446, 8)], -14, 14, edge=5, both=True, thin=True)
        b.plate("frame", [(s * 70, 1560, 8), (s * 236, 1590, 10), (s * 232, 1616, 6), (s * 74, 1604, 8)], -14, 14, edge=5, both=True, thin=True)
    # Ring antenna, torn open at the upper left.
    b.tube("steel", [(262 * cos(a), 1490 + 262 * sin(a), 8 * sin(3 * a)) for a in [2.75 + .505 * i for i in range(11)]], 13, 5, 16, ribbed=26)
    b.torn((262 * cos(2.75), 1490 + 262 * sin(2.75), 8), (.2, 1, .2), 12)
    b.tube("ember", [(30, 1210, -30), (76, 1130, -34), (50, 1010, -36), (32, 930, -28)], 9, 4, 4)
    b.tube("rubber", [(-24, 1190, -36), (-62, 1020, -30), (-44, 820, -34), (-30, 640, -30)], 10, 4, 5, ribbed=9)
    b.screws([(-44, 1290), (44, 1290), (0, 1690)], 54, 8)


MODELS = {"rebar": rebar, "shiv": shiv, "maul": maul, "canister": canister, "mast": mast, **drops.MODELS}
