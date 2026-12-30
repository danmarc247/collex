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
       "The gun has been cut in two. A hair of light is all that runs between the halves.",
       ["The front half hangs in the air, a hand's length ahead of the rest"])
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
    # Low sight that leans over the cut.
    b.plate("iron", [(-20, 104, 5), (30, 146, 10), (250, 158, 14), (330, 142, 6), (270, 134, 10), (70, 124, 14), (40, 104, 4)], -11, 11, edge=4, both=True)
    b.lathe("glass", (-26, 146, 0), [(0, 13), (30, 15), (54, 12)], 7)
    b.wire([(376, 66, 0), (636, 66, 0)], 2.2, m=4, steps=1)
    # The other half: longer, heavier, lit from within, turning a little around the hair.
    with b.moving((820, 66, 0), (1, 0, 0), "sway", .5, .3):
        # A block at the root and two jaws around the core, each a clean shape of its own.
        cut2 = b.torn_edge((602, 14), (616, 120), 8, 6, 8)
        b.plate("shell", [(602, 8), *cut2, (618, 126), (690, 124, 8), (700, 96), (668, 84), (668, 48), (700, 36), (690, 6, 8)], -36, 36, edge=6, both=True,
                cuts=[c for s in (1, -1) for c in b.groove([(640, 126), (646, 90), (668, 84)], s * 36) + b.groove([(640, 6), (646, 42), (668, 48)], s * 36)])
        b.plate("shell", [(676, 80), (684, 122), (760, 120, 20), (980, 98, 12), (1040, 86, 4), (1036, 74), (900, 77)], -34, 34, edge=3, both=True,
                cuts=b.slots(716, 106, 7, 24, (9, 13, 140), 0, .35) + b.nicks((690, 121, 34), (1000, 94, 34), (0, 0, 1), 9, 5, 3) + b.nicks((690, 121, -34), (1000, 94, -34), (0, 0, 1), 9, 5, 9))
        b.plate("shell", [(676, 52), (684, 6), (760, 8, 20), (900, 32, 14), (1006, 48, 4), (1002, 58), (900, 56)], -34, 34, edge=3, both=True,
                cuts=b.slots(716, 26, 6, 24, (9, 13, 140), 0, -.35) + b.nicks((690, 8, 34), (950, 40, 34), (0, 0, 1), 9, 5, 5) + b.nicks((690, 8, -34), (950, 40, -34), (0, 0, 1), 9, 5, 6))
        for s in (1, -1):
            b.works((700, 89, s * 34), (900, 85, s * 34), (0, 0, s), 9, 3.5, 11)
            b.works((700, 45, s * 34), (900, 48, s * 34), (0, 0, s), 8, 3.5, 12)
            b.works((646, 66, s * 13), (980, 66, s * 13), (0, 0, s), 15, 4, 13)
        b.box("steel", (800, 66, 0), (330, 18, 26), 2)
        b.box(b.light, (820, 66, 0), (330, 6, 29), 1)
        b.lathe(b.light, (0, 66, 0), [(622, 3), (634, 12), (650, 13)], 7)
        b.plate("bone", [(640, 132, 8), (720, 138, 20), (850, 122, 10), (930, 108, 6), (850, 108, 10), (720, 118, 20)], -26, 26, edge=8, both=True)
        for i in range(6):
            b.loft("rib", [(668 + i * 34, 2 + i * 3, 0, 14 - i, 22 - 2 * i, 2.6), (680 + i * 34, -16 + i * 5, 0, 8 - i * .6, 12 - i, 2.6)], 6, 1, bevel=1)
        b.screws([(632, 110), (636, 24), (742, 104)], 36, 5)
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
    b.tube("rib", [(300, 34, 0), (420, 22, 0), (560, 20, 0), (700, 34, 0)], lambda t: 17 - 9 * t, 6, 6, ribbed=12)
    # Cradle: uneven claws that reach around the slab without holding it.
    for i, (x, h) in enumerate(((20, 128), (120, 176), (236, 150), (368, 190), (500, 128), (640, 150))):
        k = 1 - i * .07
        for s in (1, -1):
            if (i, s) == (4, 1):
                continue
            b.tube("steel" if i % 2 else "rib", [(x, 34, s * 14), (x + 10, 48, s * 50 * k), (x + 26, h * .55, s * 58 * k), (x + 34, h, s * 42 * k)], lambda t: (11 - 7 * t) * k, 5, 5)
    with b.moving((540, 152, 0), (0, 1, 0), "drift", .6, 9):
        end = b.torn_edge((1046, 92), (1022, 262), 16, 9, 12)
        frost = b.cutter(lambda: [b.box("rubber", (150 + i * 62, 246 - (i % 3) * 14, 0), (30 + (i % 4) * 9, 5, 100), 0) for i in range(13)])
        b.shard("gloss", [(70, 118), (112, 92), (1046, 92), *end, (1022, 262), (330, 262), (290, 240), (96, 240), (62, 206)], 54, 9, cuts=frost)
        b.shard("bone", [(60, 262), (92, 244, 4), (284, 244, 4), (322, 266, 6), (470, 266), (440, 282, 8), (190, 288, 14)], 40, 8)
        for s in (1, -1):
            b.box(b.light, (640, 118, s * 27), (640, 5, 3), 0)
            b.box("steel", (890, 178, s * 28), (190, 60, 5), 2, cuts=b.slots(812, 178, 9, 20, (8, 44, 40), s * 28, .4))


@model("rifle_arch", "rifle", 6, "teal",
       "An arch of black plates has grown out of the grip and lays its own rail ahead of itself, piece by piece.",
       ["The arch grows out of the grip and stands without support", "The rail lies in the air in separate pieces", "The muzzle ring runs ahead of the gun"])
def arch(b, plug=None):
    stock_hand(b)
    left_hand(b, 6, 252, 19)
    b.field("rib", lambda p: smin(smin(limb(p, [(-90, 40, 0), (0, 46, 0), (120, 34, 0), (250, 26, 0), (330, 32, 0)], [16, 30, 26, 14, 5], 18), limb(p, [(-40, 60, 0), (-150, 96, 0), (-240, 60, 0), (-330, -30, 0)], [24, 20, 15, 11], 18), 22), limb(p, [(-60, 30, 0), (-190, 0, 0), (-318, -34, 0)], [16, 10, 9], 12), 16) + noise(p, .06) * 2.6,
            (-356, -60, -44), (350, 124, 44), 2.4, 620)
    b.plate("bone", [(-356, -88, 8), (-334, -96, 8), (-306, -20, 40), (-308, 30, 10), (-336, 34, 8)], -22, 22, edge=8, both=True)
    path = [(-150, 118, 0), (-40, 214, 0), (150, 262, 0), (380, 226, 0), (600, 150, 0), (800, 92, 0)]
    with b.moving((-150, 118, 0), (0, 0, 1), "sway", .5, .022):
        b.spine(path, 15, 32, "shell", 40, (0, 1, 0), (10,), .6, "gloss")
        for i, (x, y) in enumerate(((-96, 196), (60, 296), (250, 292))):
            b.plate("bone", [(x, y), (x + 70, y + 22 - i * 14), (x + 118, y + 18 - i * 22), (x + 96, y - 6 - i * 18), (x + 30, y - 16)], -15, 15, edge=6, both=True)
        b.tube("rib", [(x, y - 12, 0) for x, y, _ in path], lambda t: 13 - 9 * t, 6, 12, ribbed=9)
        for i, (x, y, l) in enumerate(((10, 214, 96), (100, 232, 122), (196, 232, 118), (296, 216, 104), (396, 192, 84), (500, 160, 62))):
            for s in (1, -1):
                if (i, s) in ((2, 1),):
                    continue
                b.beam("shell" if i % 3 else "steel", (x, y + 6, s * 16), (x + 34 + i * 5, y - l * .62, s * 40), 9, 22 - i * 2, (1, .4, 0), 2, .8)
                b.beam("steel", (x + 30 + i * 5, y - l * .55, s * 41), (x + 26 + i * 9, y - l - 6, s * 20), 7, 13 - i, (1, 0, 0), 1, .5)
        b.tube(b.light, [(-120, 128, 0), (-30, 194, 0), (150, 238, 0), (300, 220, 0)], 5, 4, 7)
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
