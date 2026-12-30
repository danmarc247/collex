"""The Legendary set: hard plates that sit close on K-04, made for someone far larger on one side only. One piece of it
never touches anything. Millimetres in the rest pose of the hero, as in cast_body.py."""
from cast_body import SIDES, around, flip, past, slab, tall
from fields import *
from kit import *


@model("armour_onesided", "armour", 5, "ice", "Hard armour whose left side was built for something enormous. The great shoulder never arrived on the arm.",
       ["The great shoulder stands around the arm without touching it and is held by nothing"])
def one_side_too_large(b, plug=None):
    # Worn plates. The axis is where they give way when a limb comes near.
    still = lambda pivot, way: b.moving(pivot, way, "still", 0)
    with b.slot("chest"), b.on("chest"):
        with still((0, 1330, -230), (0, 0, -1)):
            # The plate on the back, over everything K-04 carries there: square at the shoulders, longer on the right.
            z = -219
            hem = b.torn_edge((-150, 1186), (150, 1262), 9, 6, 4)
            cuts = [c for x in (-96, 96) for c in b.trench((x, 1290, z - 20), (x, 1452, z - 20), (0, 0, -1), 44, 8)]
            cuts += b.nicks((-172, 1240, z - 20), (-160, 1490, z - 20), (0, 0, -1), 6, 11, 3) + b.nicks((172, 1290, z - 20), (160, 1490, z - 20), (0, 0, -1), 6, 11, 4)
            b.plate("cast", [(-150, 1186), *hem, (150, 1262), (176, 1300, 8), (170, 1446, 10), (128, 1496), (-118, 1484), (-168, 1420, 10), (-178, 1230, 8)], z - 20, z, edge=8, both=True, cuts=cuts)
            for x in (-96, 96):
                b.works((x, 1294, z - 20), (x, 1448, z - 20), (0, 0, -1), 40, 7, 25 + x, sink=8)
            run = [(-150, 1186), *hem, (150, 1262)]
            for p, q in zip(run, run[1:]):  # its torn hem glows
                b.beam(b.light, (p[0], p[1] - 1, z - 10), (q[0], q[1] - 1, z - 10), 13, 5, (0, 1, 0), 0)
            # Its spine: blocks that overlap like tiles, larger towards the neck.
            for i in range(6):
                y, w = 1216 + i * 50, 30 + i * 5
                with b.placed((-(5 - i) * 3, y, z - 30 - 2 * i), spin((1, 0, 0), 12)):
                    b.box("polish" if i in (3, 5) else ("gloss", "shell")[i % 2], (0, 0, 0), (w * 2, 44, 28), 5, taper=.72, cuts=b.nicks((-w, 20, -13), (w, 20, -13), (0, 0, -1), 4, 7, i))
                    b.works((-w * .7, -2, -14), (w * .7, -2, -14), (0, 0, -1), 17, 5, 30 + i)
            # A yoke that reaches out to the left, up to where the great shoulder should have sat.
            b.girder("shell", (30, 1476, z - 14), (196, 1506, z + 4), 34, 44, (0, 1, 0), 60, taper=.8)
            b.box(b.light, (198, 1507, z + 4), (4, 25, 20), 0, (0, .1, .17))
        with b.moving((310, 1470, -20), (.75, .66, 0), "drift", .5, 11):
            # The great shoulder: one hard block, bent over the arm like the corner of a building. Its root is broken off.
            mid, half = -24, 128
            root = b.torn_edge((190, 1486), (158, 1590), 12, 5, 9)
            line = [(158, 1590), (236, 1622, 8), (352, 1590), (424, 1490), (432, 1300), (398, 1214, 6), (366, 1262), (362, 1420), (318, 1486), (190, 1486)]
            cuts = [c for s in (1, -1) for c in b.trench((232, 1546, mid + s * half), (352, 1530, mid + s * half), (0, 0, s), 44, 9)]
            cuts += [c for s in (1, -1) for c in b.trench((396, 1454, mid + s * half), (400, 1290, mid + s * half), (0, 0, s), 30, 9)]
            cuts += [c for s in (1, -1) for c in b.nicks((158, 1590, mid + s * half), (352, 1590, mid + s * half), (0, 0, s), 6, 12, 8 + s) + b.nicks((424, 1490, mid + s * half), (432, 1300, mid + s * half), (0, 0, s), 5, 12, 18 + s)]
            b.plate("cast", [*line, *root], mid - half, mid + half, edge=16, both=True, cuts=cuts)
            for s in (1, -1):
                b.works((236, 1545, mid + s * half), (348, 1531, mid + s * half), (0, 0, s), 40, 8, 70 + s, sink=9)
                b.works((396, 1450, mid + s * half), (400, 1294, mid + s * half), (0, 0, s), 26, 8, 80 + s, sink=9)
            # Plates on its outside, which the lamps run over; the last one ends lower than the block.
            b.plate("polish", [(232, 1628), (246, 1644, 5), (362, 1608), (376, 1590), (358, 1582), (346, 1596)], mid - 104, mid + 60, edge=7, both=True)
            b.plate("polish", [(372, 1584), (388, 1596, 5), (446, 1500), (450, 1392), (434, 1384), (430, 1488)], mid - 60, mid + 104, edge=7, both=True)
            b.plate("gloss", [(434, 1360), (452, 1370, 4), (454, 1262), (420, 1160), (404, 1196), (434, 1296)], mid - 96, mid + 78, edge=7, both=True)
            # The broken root glows, and so does the edge of the hollow, so that the great outline reads on a dark floor.
            run = [(190, 1486), *root, (158, 1590)]
            for p, q in zip(run, run[1:]):
                b.beam(b.light, (p[0] - 2, p[1], mid), (q[0] - 2, q[1], mid), 190, 6, (1, 0, 0), 0)
            for z in (mid - half + 13, mid + half - 13):
                for p, q in (((214, 1485), (312, 1485)), ((324, 1477), (361, 1424)), ((362, 1396), (366, 1270))):
                    b.beam(b.light, (*p, z), (*q, z), 9, 5, (.5, 1, 0), 0)
            for z, l in ((-90, 40), (-20, 58), (44, 34)):
                b.tube("rib", [(186, 1540, z), (186 - l * .5, 1528, z * 1.05), (186 - l, 1500, z * 1.1)], lambda t: 8 - 5 * t, 5, 3)
    with b.slot("head"), b.on("head"):
        with still((0, 1620, -150), (0, .2, -1)):
            # A guard behind the helmet, twice as high on the left.
            top = past(1, 1660, 1, 9, 40, 0, 3, .42)
            slab(b, "cast", 41, ((-220, 1500, -250), (220, 1800, 60)), [past(2, -52, 1, lean=.25, along=0), past(1, 1602, -1), top], 300, thick=15, rim=(top,), lines=(1, 1616, 1642, 13), wide=7)
            b.shard("polish", [(-20, 1606), (26, 1602), (40, 1660), (22, 1716), (4, 1700), (-14, 1652)], 20, 5, z=-184)
    for name, s in SIDES:
        big = s > 0
        with b.slot("gloves"), b.on("lowerarm" + name):
            with still((s * 590, 1470, 0), (0, 1, 0)):
                cuts = [lambda p, s=s: 518 - p[..., 0] * s + (p[..., 1] - 1470) * .5, past(0, (694 if big else 640) * s, s, 9, 30, 2, 9, .3 * s), around((-6, 1415), (2, 1), -8 if big else 30, 188 if big else 150)]
                slab(b, "cast" if big else "polish", 24, flip(s, ((440, 1320, -120), (720, 1520, 120))), cuts, 360 if big else 240, thick=15, rim=(cuts[1],), wide=8, lines=(0, 540, 600, 13) if big else None)
                if big:  # a second skin over the first, and a blade that runs past the elbow
                    b.girder("polish", (520, 1497, -4), (676, 1486, -2), 62, 17, (0, 1, 0), 90, taper=.8)
                    b.plate("shell", [(498, 1522, 4), (566, 1500), (606, 1512), (566, 1534, 6), (506, 1552)], -17, 15, edge=5, both=True)
                    b.box(b.light, (636, 1500, -3), (62, 4, 8), 0)
        with b.slot("boots"), b.on("lowerleg" + name):
            with still((s * 90, 290, 60), (s * .5, 0, 1)):
                upper = past(1, 424 if big else 350, 1, 10, 36, 0, 6 + s, .5 * s)
                slab(b, "cast", 22, flip(s, ((-10, 90, -140), (220, 480, 160))), [past(1, 168, -1, lean=-.3 * s, along=0), upper, past(1, 436, 1), around((90 * s, -12), (0, 2), *((-14, 150) if big else (30, 166)))], 360 if big else 260, thick=15, rim=(upper,), wide=8)
                with b.placed((s * 90, 300 if big else 262, 88 if big else 82), spin((1, 0, 0), -7)):
                    h = 118 if big else 76
                    b.shard("polish" if big else "shell", [(-24, -h), (20, -h * .9), (34, h * .4), (18, h), (-8, h * .8), (-34, h * .3)], 20, 6, cuts=b.trench((0, -h * .7, 10), (0, h * .5, 10), (0, 0, 1), 18, 6))
                    b.works((0, -h * .68, 10), (0, h * .48, 10), (0, 0, 1), 15, 5, 95 + s, sink=5)
                    if big:
                        b.box(b.light, (-30, 10, 8), (5, 110, 6), 0, (0, 0, .06))
