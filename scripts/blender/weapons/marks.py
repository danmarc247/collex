"""Marks of rank, made of the enemy's own broken machinery. Origin at the feet, front towards +z.

`mark-elite`: one tall torn plate off the back, sheared into three pieces that slipped apart; the upper two float.
`mark-leader`: a collapsed antenna fan to one side, one web burning along its edge, loose splinters where the rest was.
Tall and narrow against wide and low, so that both are known by outline. Never closed, never symmetric, nothing on the head.
"""
from math import atan2

import bpy
from bench import *
from mathutils import Matrix


def placed(make, at, turn=(0, 0, 0)):
    """Runs `make` and moves all it built, cutters too. turn: radians around x, then z, then y."""
    before = set(bpy.data.objects)
    make()
    way = Matrix.Translation(at) @ Matrix.Rotation(turn[1], 4, "Y") @ Matrix.Rotation(turn[2], 4, "Z") @ Matrix.Rotation(turn[0], 4, "X")
    for o in set(bpy.data.objects) - before:
        o.data.transform(way)


def elite(b, plug):
    b.solver = "MANIFOLD"

    def lower():
        cuts = b.groove([(-60, 150), (120, 176)], 30, 10, 16) + b.slots(20, 268, 3, 34, (13, 96, 90), 0, -.2)
        b.plate("shell", [(-64, -40), (58, -60), (118, 170), (178, 392), (30, 356), (-20, 402), (-62, 330), (-132, 372), (-112, 160)], -30, 30, edge=13, both=True, cuts=cuts)
        b.plate("plate", [(-20, -20), (70, -30), (112, 180), (30, 214), (-34, 130)], 28, 52, edge=9, thin=True)
        b.box("seam", (24, 392, 0), (196, 26, 76), 2, (0, 0, .1))

    def middle():
        cuts = b.groove([(-120, 90), (10, 128), (190, 96)], 28, 9, 16)
        b.plate("bone", [(-120, 6), (-54, -30), (-14, 34), (40, -8), (196, 40), (226, 214), (88, 238), (52, 196), (-22, 262), (-94, 168)], -28, 28, edge=12, both=True, cuts=cuts)
        b.box("seam", (150, 238, 0), (136, 24, 72), 2, (0, 0, -.17))

    def upper():
        b.plate("shell", [(-70, 40), (0, -14), (34, 28), (150, 4), (168, 210), (96, 560), (74, 330), (18, 390), (-8, 220), (-52, 236)], -25, 25, edge=11, both=True, cuts=b.groove([(-40, 130), (150, 164)], 25, 9, 15))
        b.box("seam", (136, 385, 0), (330, 24, 66), 2, (0, 0, atan2(-350, 72)))
    placed(lower, (-150, 1240, -270), (-.3, 0, .16))
    placed(middle, (-276, 1640, -420), (-.32, .1, .18))
    placed(upper, (-286, 1912, -506), (-.36, -.12, .12))
    # What once held it: one clamp on the back, a bent strut, a torn cable.
    b.box("frame", (-96, 1330, -214), (220, 130, 90), 10, (0, 0, .14))
    b.screw((-150, 1340, -168), 13)
    b.tube("steel", [(-20, 1230, -210), (-120, 1240, -330), (-250, 1400, -350)], 17, 4, 3)
    b.tube("rubber", [(-40, 1390, -230), (40, 1560, -330), (-30, 1700, -400), (60, 1800, -390)], 17, 4, 4, ribbed=17)
    b.torn((60, 1800, -390), (1, .6, 0), 15)


def leader(b, plug):
    b.solver = "MANIFOLD"
    ray = lambda deg, r: (r * sin(deg * pi / 180), r * cos(deg * pi / 180))  # noqa: E731

    def fan():
        # Straight struts: angle from upright, length. The first is snapped off, the last one hangs.
        for deg, long, r in ((-18, 400, 25), (24, 1010, 22), (62, 930, 22), (101, 1090, 19)):
            p, q = ray(deg, 60), ray(deg, long)
            b.tube("frame", [(*p, 0), (*q, 0)], r, 4, 1)
            if long < 500:
                b.torn((*q, 0), (*q, 0), 16)
        # Segments of the dish, heavy and apart from each other: edges in degrees, radii, how far each slipped, turn.
        for paint, a0, a1, inner, high, slip, tip in (("shell", 6, 39, 520, 1240, (0, 0, 10), .1), ("bone", 44, 76, 470, 1130, (34, -22, 60), -.2), ("plate", 82, 106, 560, 1010, (-20, -70, -20), .16)):
            mid, deep = (a0 + a1) / 2, high - inner
            line = [ray(a0, inner), ray(mid, inner + 26), ray(a1, inner), ray(a1, inner + deep * .7), ray(a1 - 7, inner + deep * .74), ray(a1 - 9, high), ray(mid, high + 24), ray(mid - 3, high - 90), ray(a0, high - 30)]
            cuts = [c for r in (inner + deep * .34, inner + deep * .68) for side in (19, -19) for c in b.groove([ray(a0 - 2, r), ray(mid, r + 20), ray(a1 + 2, r)], side, 11, 15)]
            placed(lambda: b.plate(paint, line[::-1], -19, 19, edge=9, both=True, cuts=cuts), slip, (tip, 0, 0))  # noqa: B023
            if paint == "bone":  # the outer edge of this one burns, in two lengths that do not meet
                for a2, a3, r in ((46, 57, 1106), (59, 67, 1172)):
                    (x0, y0), (x1, y1) = ray(a2, r), ray(a3, r)
                    placed(lambda: b.box("seam", ((x0 + x1) / 2, (y0 + y1) / 2, 0), (hypot(x1 - x0, y1 - y0), 26, 62), 2, (0, 0, atan2(y1 - y0, x1 - x0))), slip, (tip, 0, 0))  # noqa: B023
        # Of the other half only two splinters are left. They hang where it was.
        for deg, r, size, spin, paint in ((-30, 900, 210, .4, "bone"), (-62, 760, 150, -.5, "shell")):
            x, y = ray(deg, r)
            placed(lambda: b.plate(paint, [(-size * .5, -size), (size * .42, -size * .6), (size * .5, size * .4), (-size * .1, size), (-size * .4, size * .1)], -17, 17, edge=8, both=True), (x, y, 30), (.2, spin, -deg * pi / 180))  # noqa: B023
        b.lathe("frame", (0, 0, 0), [(-70, 104), (-26, 150), (40, 150), (74, 96)], 6, axis="z", bevel=6)
        b.lathe("glass", (0, 0, 0), [(72, 74), (86, 58)], 6, axis="z")
    placed(fan, (60, 1470, -330), (-.42, .1, 0))
    b.loft("shell", [(1120, 0, -262, 90, 60, 3.6), (1200, 0, -270, 150, 86, 4), (1420, 20, -280, 158, 90, 4), (1500, 40, -290, 104, 64, 3.6)], 7, 3, axis="y", bevel=8, cuts=[c for i in range(3) for c in b.cutter(lambda: b.box("rubber", (0, 1220 + i * 60, -370), (210, 24, 70), 3, (.25, 0, 0)))])  # noqa: B023
    # A beam sheared off short on the other side, its cable hangs out.
    b.box("frame", (-250, 1390, -300), (330, 74, 74), 8, (0, 0, -.32))
    b.tube("rubber", [(-380, 1440, -300), (-520, 1380, -330), (-540, 1180, -340)], 20, 4, 3, ribbed=18)
    b.torn((-540, 1180, -340), (0, -1, 0), 17)


MODELS = {"mark-elite": elite, "mark-leader": leader}
