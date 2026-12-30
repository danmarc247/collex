"""Add-on parts for the two highest tiers, worn over the body of K-04. Millimetres in the rest pose of the hero:
+x is the hero's left, +y up, +z ahead; both arms point sideways at y 1415. Each part hangs on one joint."""
from fields import *
from kit import *

SIDES = (("l", 1), ("r", -1))


def mirrored(s, points):
    return [(p[0] * s, *p[1:]) for p in points]


# --- Legendary: hard plates that no longer touch the body on one side ------------------------------------------------
@model("legendary_head", "head", 5, "ice", "A brow plate that stands before the visor without a holder.",
       ["The brow plate touches the helmet nowhere"])
def l_head(b, plug=None):
    with b.on("head"):
        # Collar at the back of the helmet: three plates, the left one broken off.
        for i, (a, h) in enumerate(((-62, 74), (0, 104), (58, 46))):
            with b.placed((0, 1590, -10), spin((0, 1, 0), 180 + a)):
                b.plate(("shell", "gloss", "bone")[i], [(-46, -70, 10), (46, -70, 10), (40, 40), (22, 60 + h, 6), (-18, 74 + h, 6), (-44, 40)], 132, 146, edge=6, both=True, lean=.05)
        b.box(b.light, (0, 1622, -160), (6, 70, 4), 1)
    with b.on("head"):
        with b.moving((0, 1662, 130), (0, 1, 0), "drift", .5, 7):
            b.plate("gloss", [(-104, 1668, 6), (-60, 1690, 10), (96, 1712, 8), (150, 1744, 6), (124, 1682, 10), (60, 1654, 10), (-40, 1646, 10)], 128, 150, edge=6, both=True)


@model("legendary_chest", "chest", 5, "ice", "One shoulder has become a slab. It waits a hand's breadth above the arm.",
       ["The shoulder slab hangs over the arm"])
def l_chest(b, plug=None):
    with b.on("chest"):
        # A tall broken plate on the back, and the yoke it stands on.
        torn = b.torn_edge((92, 1640), (112, 1420), 14, 6, 4)
        b.plate("shell", [(-70, 1170, 14), (58, 1160, 14), (104, 1240, 10), (112, 1420), *torn[::-1], (92, 1640), (40, 1672, 6), (-30, 1600, 10), (-84, 1380, 30)], -208, -180, edge=9, both=True, cuts=b.slots(-30, 1300, 5, 22, (8, 90, 80), -190, .2))
        b.plate("bone", [(-52, 1210, 8), (30, 1204, 8), (44, 1330), (-20, 1350, 10), (-62, 1300, 10)], -224, -206, edge=6, both=True)
        b.box("rib", (0, 1330, -166), (150, 40, 40), 8)
        b.tube("rib", [(-60, 1180, -180), (-120, 1230, -168), (-140, 1330, -130), (-120, 1420, -96)], lambda t: 13 - 5 * t, 5, 6, ribbed=9)
        b.wire([(70, 1240, -212), (76, 1360, -212), (62, 1470, -212)], 3, steps=2)
    with b.on("chest"):
        with b.moving((250, 1560, -10), (0, 1, 0), "drift", .45, 10):
            b.plate("gloss", [(150, 1512, 10), (176, 1590, 14), (300, 1640, 14), (372, 1610, 6), (356, 1540), (330, 1534), (322, 1506), (240, 1490, 16)], -104, 78, edge=16, both=True, cuts=b.groove([(180, 1540), (260, 1560), (330, 1590)], 78, 3, 4))
            b.plate("bone", [(196, 1604, 8), (300, 1650, 10), (376, 1622, 6), (370, 1636), (300, 1672, 10), (190, 1622, 6)], -84, 40, edge=6, both=True)
            b.box(b.light, (262, 1496, -12), (90, 3, 60), 0)
    with b.on("upperarmr"):
        for i in range(3):
            b.loft(("shell", "gloss", "shell")[i], [(-196 - i * 52, 1424, 0, 66 - i * 7, 68 - i * 7, 4), (-226 - i * 52, 1428, 0, 74 - i * 8, 74 - i * 8, 4), (-248 - i * 52, 1420, 0, 58 - i * 7, 62 - i * 7, 4)], 8, 2, bevel=1.5)


def forearm(b, s, pieces, paint, r=54):
    """Open shells along a forearm, from the elbow at x 452 to the wrist at x 706."""
    for i, (x0, x1, lift) in enumerate(pieces):
        b.plate(paint[i % len(paint)], mirrored(s, [(x0, 1450 + lift, 6), (x0 + 14, 1470 + lift, 8), (x1 - 10, 1462 + lift, 6), (x1 + 16, 1444 + lift, 4), (x1 - 4, 1436 + lift, 4)]), -r, r, edge=10, both=True)


@model("legendary_gloves", "gloves", 5, "ice", "The plates of the forearm have opened and stay open.",
       ["The last plate stands off the wrist with nothing below it"])
def l_gloves(b, plug=None):
    for name, s in SIDES:
        with b.on("lowerarm" + name):
            forearm(b, s, ((470, 580, 2), (566, 690, 14)), ("shell", "bone"))
            b.plate("gloss", mirrored(s, [(470, 1362, 6), (680, 1376, 6), (650, 1346, 10), (500, 1334, 12)]), -34, 34, edge=8, both=True)
            b.box(b.light, (s * 560, 1470, 0), (80, 4, 5), 0)
            if s > 0:
                with b.moving((700, 1500, 0), (0, 1, 0), "drift", .6, 5):
                    b.plate("shell", [(610, 1500, 6), (700, 1520, 8), (772, 1506, 4), (700, 1500, 6)], -38, 30, edge=5, both=True)


def shin(b, name, s, pieces):
    """Plates before the shin, from the knee at y 480 to the foot at y 92."""
    with b.on("lowerleg" + name):
        for paint, y0, y1, w, z, lean in pieces:
            with b.placed((s * 90, (y0 + y1) / 2, z), spin((1, 0, 0), lean)):
                h = (y1 - y0) / 2
                b.plate(paint, [(-w * .6, -h, 6), (w * .5, -h * .92, 6), (w, h * .3, 10), (w * .7, h, 6), (-w * .5, h * 1.1, 6), (-w, h * .3, 10)], -8, 8, edge=6, both=True)


@model("legendary_boots", "boots", 5, "ice", "Three plates before the shin; the upper one runs on past the knee.",
       ["The knee plate stands before the knee without a hinge"])
def l_boots(b, plug=None):
    for name, s in SIDES:
        shin(b, name, s, (("shell", 150, 330, 54, 92, -5), ("bone", 316, 420, 50, 104, -9)))
        with b.on("lowerleg" + name):
            b.plate("gloss", mirrored(s, [(144, 190, 6), (166, 230, 8), (160, 390, 6), (142, 440, 4), (136, 300, 10)]), -44, 28, edge=6, both=True)
            b.box(b.light, (s * 90, 250, 102), (6, 70, 3), 0)
            with b.moving((s * 90, 470, 120), (0, 1, 0), "drift", .5, 5, s):
                with b.placed((s * 90, 478, 122), spin((1, 0, 0), -14)):
                    b.plate("shell", [(-42, -36, 8), (42, -36, 8), (34, 28, 8), (8, 72, 4), (-30, 34, 8)], -8, 8, edge=6, both=True)


# --- Artifact: the outline comes apart ---------------------------------------------------------------------------------
@model("artifact_head", "head", 6, "pale", "A frame hangs around the back of the head. It is cut in two and both parts turn.",
       ["The frame touches the helmet nowhere", "Its two halves turn against each other"])
def a_head(b, plug=None):
    c = Vector((0, 1640, -96))
    with b.on("head"):
        b.box("rib", (0, 1600, -132), (90, 60, 34), 8)
        for s in (1, -1):
            b.plate("gloss", mirrored(s, [(100, 1560, 6), (132, 1590, 8), (138, 1650, 4), (124, 1720, 4), (112, 1640, 14)]), -96, -30, edge=6, both=True)
    with b.on("head"):
        with b.moving(c, (0, 0, 1), "sway", .4, .2):
            r = 190
            for a0, a1, paint in ((20, 70, "shell"), (76, 128, "bone"), (134, 168, "shell")):
                p, q = (c + Vector((r * cos(radians(a)), r * sin(radians(a)), 0)) for a in (a0, a1))
                b.beam(paint, p, q, 30, 26, (0, 0, 1), 4)
                b.beam(b.light, p.lerp(q, .1) * 1, p.lerp(q, .9) * 1, 33, 3, (0, 0, 1), 0)
        with b.moving(c, (0, 0, 1), "sway", .31, -.24, 1):
            for a0, a1, r in ((186, 214, 206), (318, 352, 200), (92, 118, 232)):
                p, q = (c + Vector((r * cos(radians(a)), r * sin(radians(a)), -26)) for a in (a0, a1))
                b.beam("gloss", p, q, 22, 34, (0, 0, 1), 4)


@model("artifact_chest", "chest", 6, "pale", "The shoulders have slipped out of the picture in rows, and long black strokes stand behind the back.",
       ["The shoulders are rows that no longer line up", "Black strokes stand behind the back without a holder", "They drift against each other"])
def a_chest(b, plug=None):
    with b.on("chest"):
        b.plate("shell", [(-84, 1200, 14), (84, 1200, 14), (70, 1430, 20), (0, 1470, 10), (-70, 1430, 20)], -190, -160, edge=10, both=True, cuts=b.slots(-44, 1310, 5, 22, (8, 120, 60), -190))
        b.box(b.light, (0, 1340, -192), (8, 150, 3), 0)
        for s in (1, -1):
            b.tube("rib", [(s * 50, 1230, -170), (s * 128, 1260, -160), (s * 150, 1360, -120), (s * 130, 1440, -70)], lambda t: 14 - 6 * t, 5, 6, ribbed=9)
    strokes = ((-150, 1210, 1700, 0), (-88, 1330, 1830, 1), (-26, 1180, 1640, 0), (40, 1400, 1890, 1), (98, 1250, 1720, 0), (156, 1360, 1660, 1))
    for g in (0, 1):
        with b.on("chest"):
            with b.moving((0, 1500, -236), (0, 1, 0), "drift", .42 + g * .15, 16 if g else -16, g):
                for x, y0, y1, k in strokes:
                    if k == g:
                        with b.placed((x, 0, -236 - g * 26), spin((0, 0, 1), -x * .03)):
                            b.box("bone" if x in (40,) else "void", (0, (y0 + y1) / 2, 0), (30, y1 - y0, 15), 2)
                            b.box("gloss", (13, y0 - 26, 0), (22, 34, 12), 1)
    for name, s in SIDES:
        with b.on("chest"):
            with b.moving((s * 230, 1500, 0), (1, 0, 0), "drift", .5, 9 * s, s):
                rnd = random.Random(5 + s)
                y = 1478
                for i in range(5):
                    h, w = rnd.uniform(18, 34), 150 - i * 14 + rnd.uniform(-16, 16)
                    x = 214 + rnd.uniform(-10, 30) + i * 8
                    b.box(("shell", "gloss", "bone", "gloss", "shell")[i], (s * (x + 10), y + h / 2, -6), (w, h - 4, 150 - i * 16), 3)
                    if i == 2:
                        b.box(b.light, (s * (x + 10), y + h, -6), (w * .8, 3, 110), 0)
                    y += h


@model("artifact_gloves", "gloves", 6, "pale", "Broken bands stand around the forearms and never touch them.",
       ["The bands float around the arm", "One of them turns through the others"])
def a_gloves(b, plug=None):
    for name, s in SIDES:
        with b.on("lowerarm" + name):
            forearm(b, s, ((474, 690, 0),), ("shell",), 44)
            b.plate("void", mirrored(s, [(520, 1470), (720, 1482), (780, 1500), (700, 1508), (560, 1500)]), -14, 14, edge=4, both=True)
            b.ring("bone", (s * 520, 1412, -6), 78, 30, 15, 200, 420, spin((0, 1, 0), 90), 14, .6)
            with b.moving((s * 610, 1412, -4), (1, 0, 0), "turn", .5 * s):
                b.ring("gloss", (s * 610, 1412, -4), 80, 24, 14, 30, 250, spin((0, 1, 0), 90), 14, .5)
                b.ring(b.light, (s * 610, 1412, -4), 73, 6, 3, 50, 220, spin((0, 1, 0), 90), 10, 1, 0)


@model("artifact_boots", "boots", 6, "pale", "The greaves are cut into slices that stand a little beside the leg.",
       ["The slices stand beside each other without touching the leg", "They slide against each other"])
def a_boots(b, plug=None):
    for name, s in SIDES:
        shin(b, name, s, (("shell", 140, 260, 56, 92, -5), ("gloss", 372, 450, 50, 108, -10)))
        with b.on("lowerleg" + name):
            with b.moving((s * 90, 310, 100), (1, 0, 0), "drift", .55, 7 * s, s):
                b.rows("bone", (s * 90 - 48, s * 90 + 48, 266, 366, 92, 112), 4, 13, 4, 6 + s)
                b.box(b.light, (s * 90, 316, 100), (84, 3, 14), 0)
            b.plate("void", mirrored(s, [(146, 170), (174, 260), (168, 470), (184, 560), (150, 470), (140, 300)]), -40, -8, edge=4, both=True)
