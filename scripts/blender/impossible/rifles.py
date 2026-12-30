"""Long guns along +x, 1400 long: from -356 to 1050, bore at y 66."""
from fields import *
from guns import left_hand, stock_hand
from kit import *


def skeleton_stock(b, low=0):
    """Two grown struts and a shoulder shell."""
    b.tube("rib", [(-60, 84, 0), (-160, 104, 0), (-260, 96, 0), (-322, 78, 0)], lambda t: 17 - 6 * t, 6, 6, ribbed=15)
    b.tube("steel", [(-50, 30, 0), (-140, 6, 0), (-240, -16 - low, 0), (-322, -22 - low, 0)], lambda t: 11 - 3 * t, 5, 5)
    b.plate("bone", [(-356, -62 - low, 8), (-330, -70 - low, 8), (-308, 0, 60), (-300, 92, 10), (-324, 112, 8), (-346, 30, 60)], -23, 23, edge=8, both=True)


@model("rifle_tripwire", "rifle", 5, "teal",
       "The gun ends after the left hand. Ahead of it hangs a split mass far too big for it, tied on by a hair of light.",
       ["The front of the gun, larger than the rest, hangs in the air around a hair of light"])
def tripwire(b, plug=None):
    stock_hand(b)
    skeleton_stock(b)
    left_hand(b, 12, 252, 20)
    window = b.cutter(lambda: b.plate("rubber", [(20, 58, 6), (128, 58, 6), (146, 86, 8), (36, 86, 6)], -90, 90, edge=1))
    channel = [c for s in (1, -1) for c in b.trench((150, 40, s * 40), (282, 40, s * 40), (0, 0, s), 17, 8)]
    b.hull("shell", [(-104, 76, 0, 20, 20, 3), (-56, 72, 0, 40, 36, 3.8), (60, 68, 0, 46, 42, 4.2), (190, 66, 0, 44, 41, 4.2), (330, 66, 0, 40, 38, 4)], 10, 5, cuts=window + channel, plates=(
        [(-86, 44, 6), (-8, 40, 4), (12, 56), (12, 88), (-20, 112, 5), (-86, 104, 8)],
        [(26, 92), (140, 92), (154, 74), (154, 56), (274, 56), (274, 74), (212, 78), (196, 118), (26, 118)],
        [(20, 26, 4), (140, 24), (140, 52), (20, 52)],
        [(218, 84), (282, 80), (282, 114), (206, 114)]))
    for s in (1, -1):
        b.works((152, 40, s * 40), (280, 40, s * 40), (0, 0, s), 15, 6, 8, sink=7)
        b.works((-70, 78, s * 41), (4, 78, s * 43.5), (0, 0, s), 12, 3, 21, ("steel", "iron", "rib"))
        # Hoses that leave the grip and dive into the body, drawn in the game as well.
        for k, (y, r) in enumerate(((22, 6), (12, 4.5))):
            b.tube("rib" if k else "rubber", [(-66 + k * 16, 48, s * 25), (-34 + k * 12, y, s * (36 + k * 3)), (60, y - 6 + k * 3, s * (34 - k * 3)), (150 + k * 24, 34 - k * 4, s * 33)], r, 4, 5, ribbed=7 - k * 2)
    b.screws([(-74, 96), (0, 48), (32, 112), (190, 112), (146, 30), (268, 62), (276, 108)], 41, 3.6)
    b.box("rib", (80, 71, 0), (130, 38, 74), 2)
    # Back half: ends in a clean cut, its works open.
    cut = b.torn_edge((336, 112), (352, 18), 10, 6, 3)
    b.plate("gloss", [(286, 118, 8), (336, 116), *cut, (352, 14), (290, 16, 8)], -44, 44, edge=9, both=True)
    for y, z, r in ((84, 14, 8), (50, -16, 10), (72, -20, 5), (44, 18, 5)):
        b.tube("steel" if r > 6 else "rubber", [(320, y, z), (372 + r * 2, y, z)], r, 5, 1)
    b.lathe(b.light, (0, 66, 0), [(344, 15), (366, 13), (378, 4)], 7)
    for s in (1, -1):
        b.box(b.light, (80, 64, s * 38.5), (74, 4, 4), 1)
    # What hangs ahead: a mass far too big for this gun, split into three slabs around the hair, each broken off elsewhere.
    b.wire([(376, 66, 0), (1012, 66, 0)], 3.4, m=4, steps=1)
    with b.moving((800, 66, 0), (1, 0, 0), "sway", .4, .34):
        for i, (turn, x0, x1, deep, paint, seed) in enumerate(((24, 506, 1046, 176, "shell", 3), (150, 560, 960, 148, "gloss", 11), (262, 474, 884, 158, "shell", 19))):
            with b.placed((0, 66, 0), spin((1, 0, 0), turn)):
                root = b.torn_edge((x0 + 34, 30), (x0, deep - 30), 13, 6, seed)
                line = [(x0 + 34, 26), *root, (x0 + 8, deep - 26), (x0 + 92, deep), (x0 + 210, deep - 6), (x1 - 120, 92 - i * 8), (x1, 40), (x1 - 8, 24)]
                b.plate(paint, line, -31, 31, edge=8, both=True,
                        cuts=[c for z in (1, -1) for c in b.trench((x0 + 74, deep * .56, z * 31), (x1 - 170, 62, z * 31), (0, 0, z), 34, 9)]
                        + [c for z in (1, -1) for c in b.nicks((x0 + 90, deep, z * 30), (x1 - 120, 92, z * 30), (0, 0, z), 12, 9, seed + z)])
                for z in (1, -1):
                    b.works((x0 + 76, deep * .56, z * 31), (x1 - 172, 62, z * 31), (0, 0, z), 31, 8, seed + z, sink=9)
                # The side that looks at the hair is lit, and torn hoses hang out of the broken root.
                b.box(b.light, ((x0 + x1) / 2 + 20, 24, 0), (x1 - x0 - 90, 5, 22), 1)
                for y, z, l in ((deep * .4, 12, 44), (deep * .62, -10, 62), (deep * .75, 9, 30)):
                    b.tube("rib", [(x0 + 30, y, z), (x0 - l * .5, y - 5, z * 1.4), (x0 - l, y + 8, z * 2.2)], lambda t: 7 - 5 * t, 4, 3)
                if i != 1:
                    b.plate("bone", [(x0 + 104, deep + 6, 6), (x0 + 206, deep, 10), (x1 - 150, 104 - i * 8, 6), (x1 - 190, 90 - i * 8), (x0 + 214, deep - 22), (x0 + 112, deep - 18)], -36, 36, edge=7, both=True, cuts=b.nicks((x0 + 110, deep, 36), (x1 - 160, 100, 36), (0, 0, 1), 7, 8, seed + 5))
                b.screws([(x0 + 48, deep * .3), (x0 + 48, deep * .74), (x1 - 128, 50)], 31, 6)
    for s in (1, -1):
        b.works((294, 30, s * 43.5), (294, 104, s * 43.5), (0, 0, s), 13, 4, 14)
        b.works((316, 104, s * 43.5), (316, 30, s * 43.5), (0, 0, s), 13, 4, 15)
        b.works((24, 66, s * 36.5), (126, 66, s * 36.5), (0, 0, s), 9, 4, 16, dense=1.4)
        b.works((26, 79, s * 36.5), (138, 79, s * 36.5), (0, 0, s), 9, 4, 17, dense=1.4)


@model("rifle_slab", "rifle", 5, "ice",
       "The barrel is a black slab that stands on edge above its cradle, cold and far too large.",
       ["The slab floats above the cradle"])
def slab(b, plug=None):
    stock_hand(b)
    skeleton_stock(b, 14)
    left_hand(b, 4, 252, 20)
    b.loft("shell", [(-96, 56, 0, 20, 20, 3), (-50, 48, 0, 34, 36, 3.8), (60, 44, 0, 36, 42, 4.2), (220, 40, 0, 30, 38, 4), (330, 36, 0, 22, 26, 3.6)], 10, 5, bevel=1.5, cuts=[c for s in (46, -46) for c in b.groove([(-60, 34), (40, 40), (70, 66), (210, 60)], s)])
    b.field("rib", lambda p: smin(limb(p, [(280, 34, 0), (400, 22, 0), (560, 18, 0), (720, 30, 0), (800, 46, 0)], [22, 19, 15, 10, 3], 12), limb(p, [(260, 20, 16), (380, 2, 14), (500, 6, -10), (610, 18, -8)], [9, 11, 9, 3], 10), 10) + np.sin(p[..., 0] * .24) * 2 + noise(p, .08) * 1.8, (240, -24, -40), (812, 74, 40), 2.2, 420)
    # Cradle: angular clamps, no two alike, that reach around the slab and keep a finger's breadth away from it.
    for i, (x, h, k) in enumerate(((36, 226, 1.12), (232, 176, 1.02), (420, 262, 1), (660, 158, .92))):
        for s in (1, -1):
            if (i, s) == (2, 1):
                continue
            p = [Vector(v) for v in ((x, 34, s * 16), (x + 14, 52, s * 60 * k), (x + 30, h * .7, s * 64 * k), (x + 52, h, s * 50 * k))]
            for n, (u, v) in enumerate(zip(p, p[1:])):
                b.beam(("iron", "shell", "bone")[n], u, v, (52, 62, 46)[n] * k, (22, 19, 16)[n], (0, 0, 1) if n else (0, 1, 0), 2.5, (1, 1, .55)[n])
            b.screw((x + 22, 84, s * 71 * k), 6, "z", s)
    with b.moving((540, 170, 0), (0, 1, 0), "drift", .6, 9):
        # The slab: polished on its flanks, cracked at the muzzle, with one window that shows its inside.
        end = b.torn_edge((1046, 88), (1012, 300), 20, 9, 12)
        t = 31
        window = [c for s in (1, -1) for c in b.trench((520, 196, s * t), (930, 196, s * t), (0, 0, s), 62, 12)]
        window += [c for s in (1, -1) for c in b.nicks((120, 90, s * t), (1040, 90, s * t), (0, 0, s), 9, 10, 5 + s)]
        b.shard("polish", [(70, 126), (116, 88), (1046, 88), *end, (1012, 300), (352, 300), (306, 268), (104, 268), (58, 226)], t * 2, 10, cuts=window)
        b.shard("bone", [(56, 292), (92, 274, 4), (296, 274, 4), (344, 306, 6), (520, 306), (484, 326, 8), (200, 324, 14)], 46, 8)
        b.shard("gloss", [(560, 306), (900, 306), (930, 324), (610, 322)], 36, 5)
        for s in (1, -1):
            b.works((524, 196, s * t), (926, 196, s * t), (0, 0, s), 56, 11, 21 + s, sink=12)
            b.box(b.light, (650, 112, s * (t + .5)), (690, 8, 3), 0)
            b.box(b.light, (725, 160, s * (t - 5)), (400, 4, 6), 0)
            b.box("gloss", (230, 184, s * (t + 1)), (220, 92, 5), 2, cuts=b.slots(150, 184, 9, 18, (6, 70, 40), s * t, .4))
        # What broke off the muzzle.
        b.rows("gloss", (1010, 1050, 306, 334, -20, 20), 2, 14, 5, 6)


@model("rifle_arch", "rifle", 6, "teal",
       "An arch of black plates has grown out of the grip and lays its own rail ahead of itself, piece by piece.",
       ["The arch grows out of the grip and stands without support", "The rail lies in the air in separate pieces", "The muzzle ring runs ahead of the gun"])
def arch(b, plug=None):
    stock_hand(b)
    left_hand(b, 6, 252, 19)
    b.field("rib", lambda p: smin(smin(limb(p, [(-90, 40, 0), (0, 46, 0), (120, 34, 0), (250, 26, 0), (330, 32, 0)], [16, 30, 26, 14, 5], 18), limb(p, [(-40, 60, 0), (-150, 96, 0), (-240, 60, 0), (-330, -30, 0)], [24, 20, 15, 11], 18), 22), limb(p, [(-60, 30, 0), (-190, 0, 0), (-318, -34, 0)], [16, 10, 9], 12), 16) + noise(p, .06) * 2.6,
            (-356, -60, -44), (350, 124, 44), 2.4, 620)
    b.plate("bone", [(-356, -88, 8), (-334, -96, 8), (-306, -20, 40), (-308, 30, 10), (-336, 34, 8)], -22, 22, edge=8, both=True)
    # The spine is grown by a formula (grown/arch_spine.rhai) along a circle; clamps of black plate hold it.
    def on_arch(q):
        """Point, direction and half thickness of the spine at the angle q from its top."""
        return Vector((325 + 805 * sin(q), 805 * cos(q) - 543, 0)), Vector((cos(q), -sin(q), 0)), 46 - 32 * q
    with b.moving((-136, 117, 0), (0, 0, 1), "sway", .5, .022):
        b.cast("arch_spine.stl", "rib", Matrix.Translation((325, 130, 0)) @ Matrix.Scale(520, 4), 2300)
        for i, q in enumerate((-.52, -.3, -.08, .15, .38)):
            at, d, r = on_arch(q)
            out = Vector((-d.y, d.x, 0))
            wide = 54 - i * 5
            with b.face(at, d, out):
                for s in (1, -1):
                    b.box("shell" if i % 2 else "gloss", (0, r * .1, s * r * 1.3), (wide, r * 2.5, 11), 3, cuts=b.nicks((-wide / 2, r, s * r * 1.45), (wide / 2, r, s * r * 1.45), (0, 0, s), 4, 6, i))
                    b.box("steel", (0, r * .1, s * r * 1.3 + s * 6), (wide * .36, r * 1.9, 5), 1)
                    for x in (-.32, .32):
                        for y in (-.8, .95):
                            b.screw((x * wide, r * y, s * (r * 1.3 + 5.5)), 4.4, "z", s)
                b.box("bone" if i in (0, 2) else "shell", (0, r * 1.45, 0), (wide * .8, 12, r * 2.85), 3)
                b.box("iron", (0, -r * 1.2, 0), (wide * .6, 10, r * 2.7), 2)
                b.box(b.light, (wide * .5 + 1, r * .1, 0), (3, 7, r * 2.7), 0)
        # Three uneven pairs of legs reach down from the clamps towards the rail and end in the air.
        for i, (q, l) in enumerate(((-.3, 128), (-.08, 150), (.15, 122))):
            at, d, r = on_arch(q)
            for s in (1, -1):
                if (i, s) == (1, 1):
                    continue
                b.beam("shell" if i % 2 else "steel", at + Vector((0, -r, s * r * 1.2)), at + Vector((26, -r - l * .55, s * (r * 1.2 + 16))), 11, 24 - i * 2, (1, .3, 0), 2, .8)
                b.beam("iron", at + Vector((24, -r - l * .48, s * (r * 1.2 + 17))), at + Vector((14, -r - l, s * 20)), 8, 15, (1, 0, 0), 1, .4)
    with b.moving((640, 66, 0), (1, 0, 0), "drift", .8, 14):
        for i, (x, l) in enumerate(((330, 90), (452, 74), (556, 86), (676, 58), (764, 70), (866, 40))):
            h = 26 - i * 2
            b.loft(("gloss", "steel", "shell", "gloss", "steel", "shell")[i], [(x, 64, 0, h * .6, h * .7, 5), (x + 12, 64, 0, h, h, 5), (x + l - 16, 64, 0, h * .9, h * .9, 5), (x + l, 64, 0, h * .5, h * .5, 5)], 8, 3, bevel=1)
            b.lathe(b.light, (0, 64, 0), [(x + l - 1, 9 - i), (x + l + 4, 8 - i)], 6)
    with b.moving((980, 66, 0), (1, 0, 0), "turn", 1.0):
        b.ring("shell", (976, 66, 0), 62, 46, 15, 30, 330, spin((0, 1, 0), 90), 16, .55, skew=30)
        b.ring(b.light, (976, 66, 0), 52, 6, 4, 60, 250, spin((0, 1, 0), 90), 10, 1, 0)


@model("rifle_parallax", "rifle", 6, "sodium",
       "Seen from the side it has three barrels, seen from above two. Both drawings are the same gun.",
       ["Three barrels leave the gun and two arrive", "A second gun, drawn from above, lies across the first", "The black disc is cut by the barrels and stays whole"])
def parallax(b, plug=None):
    stock_hand(b)
    skeleton_stock(b, 4)
    left_hand(b, 8, 252, 20)
    b.loft("shell", [(-104, 72, 0, 20, 20, 3), (-60, 70, 0, 40, 36, 3.8), (70, 66, 0, 52, 40, 4.4), (180, 66, 0, 58, 38, 4.4), (268, 66, 0, 64, 34, 4.4)], 10, 4, bevel=1.5, cuts=[c for s in (44, -44) for c in b.groove([(-60, 50), (10, 66), (60, 66), (90, 110), (240, 118)], s)])
    # Three roots. The middle one belongs to the upper barrel at its root and to the lower one at its end.
    for y0, y1, paint in ((116, 176, "shell"), (18, -46, "gloss")):
        b.beam(paint, (232, y0, 0), (1040, y1, 0), 42, 42, (0, 1, 0), 4, .82)
        b.beam("steel", (270, y0 - copysign(26, y0 - 60), 0), (900, y1 - copysign(24, y1 - 60), 0), 16, 8, (0, 1, 0), 1, .7)
    b.beam("bone", (240, 78, 0), (700, 142, 0), 34, 34, (0, 1, 0), 3, .55)
    b.beam("bone", (240, 54, 0), (700, -8, 0), 34, 34, (0, 1, 0), 3, .55)
    for x, y in ((1040, 176), (1040, -46)):
        b.box(b.light, (x + 3, y, 0), (5, 14, 18), 0)
    if b.hi:
        for i in range(17):
            b.box("iron", (330 + i * 38, 119 + (i * 38 + 60) * .074, 0), (13, 46, 48), 3, (0, 0, .074))
            b.box("iron", (330 + i * 38, 15 - (i * 38 + 60) * .079, 0), (13, 46, 48), 3, (0, 0, -.079))
    # The same gun from above, laid across: a flat plan with its own two arms.
    with b.moving((420, 66, 0), (1, 0, 0), "sway", .45, .16):
        with b.placed((0, 66, 0), spin((1, 0, 0), 90)):
            b.shard("void", [(-250, -30), (-250, 30), (-120, 40), (120, 118), (190, 118, 12), (260, 76), (760, 132), (764, 104), (280, 30), (280, -30), (764, -104), (760, -132), (260, -76), (190, -118, 12), (120, -118), (-120, -40)], 13, 5)
            for s in (1, -1):
                b.wire([(270, s * 53, 8), (760, s * 118, 8)], 2.4, steps=1)
    with b.moving((566, 66, 0), (1, 0, 0), "turn", .6):
        b.lathe("gloss", (566, 66, 0), [(-9, 40), (-9, 124), (-3, 136), (5, 136), (9, 124), (9, 40)], 18, bevel=1,
                cuts=b.cutter(lambda: [b.box("rubber", (566, 66 + 104 * cos(a), 104 * sin(a)), (60, 26, 7), 0, (a, 0, 0)) for a in [tau * i / 24 for i in range(17)]]))
        b.ring(b.light, (566, 66, 0), 137, 5, 4, 20, 150, spin((0, 1, 0), 90), 16, 1, 0)
        b.plate("bone", [(557, 180), (575, 180), (575, 226, 6), (557, 206, 4)], -26, 26, edge=5, both=True)
