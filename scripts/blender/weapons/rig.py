"""Machines of the support enemies: a wall of plate, a gun on three legs, a collector with an antenna, a pair of horns.

Feet on y 0, front towards +z. Larger than a hand weapon, so all details are larger too."""
from bench import *


def carrier(b, plug):
    b.solver = "MANIFOLD"
    # Two leaves that do not match, held together by a spine. The left one is split at the top.
    leaf = lambda s, top: [(s * 26, 60, 30), (s * 250, 34, 40), (s * 470, 90, 60), (s * 500, 420, 200), (s * 476, 1130, 160), (s * 420, top, 50), (s * 180, top + 26, 40), (s * 30, top - 40, 30)]  # noqa: E731
    split = b.cutter(lambda: b.plate("rubber", [(-330, 1520), (-300, 1400, 6), (-322, 1340, 6), (-262, 1240), (-276, 1356, 6), (-248, 1420, 6), (-270, 1520)], -200, 200, edge=1))
    for s, top in ((1, 1484), (-1, 1430)):
        gaps = b.groove([(s * 60, 1130), (s * 300, 1100), (s * 480, 1160)], 58, 9, 16) + b.groove([(s * 60, 420), (s * 280, 380), (s * 480, 450)], 58, 9, 16)
        b.plate("shell", leaf(s, top), -46, 58, edge=26, cuts=gaps + (split if s < 0 else []))
    for s in (1, -1):
        for j in range(4):
            y = 250 + j * 176 + (18 if s < 0 else 0)
            if s < 0 and j == 2:
                b.box("rib", (-250, y + 20, 60), (300, 110, 40), 6, cuts=b.slots(-370, y + 20, 9, 30, (14, 130, 60), 74))
                continue
            b.plate("plate", [(s * 70, y - 40, 14), (s * 380, y - 74, 20), (s * 432, y - 20, 20), (s * 400, y + 74, 24), (s * 90, y + 88, 14)], 50, 96 - j * 5, edge=17, lean=.05, thin=True, cuts=b.slots(s * 330, y - 10, 1, 1, (70, 16, 60), 96, -s * .15))
            b.screw((s * 390, y + 10, 92 - j * 5), 13)
            b.screw((s * 104, y + 30, 92 - j * 5), 13)
    # Spine of ribs and a hose, the vision slit across, a worn brow of bone.
    b.loft("rib", [(110, 0, 74, 46, 34, 3), (400, 0, 92, 58, 42, 3), (900, 0, 92, 56, 42, 3), (1090, 0, 80, 44, 34, 3)], 6, 3, axis="y", cuts=[c for i in range(17) for c in b.cutter(lambda: b.box("rubber", (0, 150 + i * 56, 136), (140, 14, 60), 3))])
    b.plate("frame", [(-436, 1112, 24), (-300, 1086, 40), (300, 1086, 40), (436, 1112, 24), (420, 1240, 30), (300, 1262, 40), (-300, 1262, 40), (-420, 1240, 30)], 50, 128, edge=24, cuts=b.cutter(lambda: b.plate("rubber", [(-368, 1140, 14), (368, 1140, 14), (356, 1214, 20), (-356, 1214, 20)], 104, 180, edge=1)))
    b.box("glass", (0, 1177, 126 if not b.hi else 104), (706, 66, 6), 1)
    b.box("seam", (-40, 1164, 130), (330, 10, 9), 1)
    b.plate("bone", [(54, 1300, 16), (400, 1290, 30), (420, 1380, 30), (380, 1444, 24), (70, 1462, 20)], 54, 100, edge=17, lean=.05)
    b.plate("bone", [(-54, 1300, 16), (-236, 1294, 10), (-262, 1350, 6), (-240, 1404, 8), (-70, 1420, 20)], 54, 96, edge=17, lean=.05)
    # Outriggers and grips.
    for s in (1, -1):
        b.loft("frame", [(40, s * 520, -34, 30, 34, 3.4), (300, s * 548, -30, 44, 48, 3.6), (1000, s * 540, -30, 42, 46, 3.6), (1300 if s > 0 else 1170, s * 500, -34, 26, 30, 3.4)], 6, 3, axis="y", bevel=6, cuts=b.slots(s * 552, 420, 1, 1, (26, 170, 200), 0) + b.slots(s * 552, 720, 1, 1, (26, 170, 200), 0))
        b.tube("steel", [(s * 540, 180, -60), (s * 740, 240, -84), (s * 782, 640, -92), (s * 720, 1060, -84), (s * 540, 1130, -60)], 17, 4, 6)
    b.tube("ember", [(-60, 1090, 110), (-130, 1010, 130), (-104, 880, 138), (-60, 800, 128)], 15, 4, 5)
    b.torn((-60, 800, 128), (.4, -1, .2), 15)
    b.tube("rubber", [(60, 1100, 112), (128, 940, 134), (96, 700, 140), (120, 460, 128), (60, 300, 110)], 17, 5, 7, ribbed=16)


def turret(b, plug):
    b.solver = "MANIFOLD"
    hip = Vector((0, 1010, 178))
    for j in range(3):
        a = pi + tau * j / 3
        c, s = sin(a), cos(a)
        foot = (627 * c, 26, 627 * s + 178)
        knee = (390 * c, 690, 390 * s + 178)
        n = len(b.parts)
        # Upper leg as a closed shell, lower leg as a thin rod that bends back.
        b.tube("shell", [tuple(hip), (hip.x + 210 * c, 890, hip.z + 210 * s), knee], lambda t: 66 - 20 * t, 5, 3)
        b.tube("frame", [knee, (500 * c, 380, 500 * s + 178), (640 * c, 170, 640 * s + 178), foot], lambda t: 40 - 14 * t, 5, 3)
        b.lathe("steel", (knee[0], knee[1], knee[2]), [(-62, 52), (-46, 66), (46, 66), (62, 52)] if b.hi else [(-58, 62), (58, 62)], 6, axis="y", bevel=5)
        b.tube("rubber" if j else "ember", [(hip.x + 90 * c + 50 * s, 960, hip.z + 90 * s - 50 * c), (330 * c + 80 * s, 760, 330 * s - 80 * c + 178), (470 * c + 60 * s, 500, 470 * s - 60 * c + 178), (560 * c, 330, 560 * s + 178)], 15, 3, 3, ribbed=14)
        b.lathe("frame", foot, [(-24, 88), (-4, 92), (26, 46)], 6, axis="y", bevel=6)
        assert len(b.parts) > n
    b.lathe("frame", (0, 0, 178), [(920, 96), (950, 150), (1010, 150), (1040, 110)], 8, axis="y", bevel=6)
    # Body: a long hunched shell, open on the left, two barrels below a shield with one broken corner.
    b.loft("shell", [(-548 + 80, 1190, 0, 80, 120, 3.4), (-330, 1200, 0, 168, 230, 3.8), (60, 1200, 0, 190, 262, 4.2), (330, 1186, 0, 170, 246, 4.2), (430, 1180, 0, 128, 210, 4)][0:0] or [(-130, 0, 1170, 150, 100, 3.4), (-20, 0, 1180, 236, 160, 3.8), (240, 0, 1186, 262, 176, 4.2), (430, 0, 1180, 230, 160, 4)], 10, 4, axis="z", bevel=8,
           cuts=b.cutter(lambda: b.box("rubber", (-270, 1190, 180), (90, 170, 330), 12)) + [c for i in range(6) for c in b.cutter(lambda: b.box("rubber", (262, 1190, 60 + i * 52), (70, 190, 20), 4, (.3, 0, 0)))])
    b.box("rib", (0, 1190, 180), (440, 220, 380), 6)
    for s in (1, -1):
        out = [(s * 40, 1010, 20), (s * 268, 1040, 30), (s * 330, 1300, 60), (s * 290, 1520, 30), (s * 90, 1548, 40), (s * 60, 1290, 20)] if s > 0 else [(s * 40, 1010, 20), (s * 268, 1040, 30), (s * 326, 1290, 40), (s * 250, 1340, 6), (s * 262, 1410, 6), (s * 170, 1392, 6), (s * 96, 1440, 10), (s * 60, 1290, 20)]
        b.plate("bone", out, 440, 508, edge=22, cuts=b.groove([(s * 40, 1230), (s * 340, 1200)], 510, 9, 14))
        b.lathe("steel", (s * 99, 1177, 0), [(400, 56), (520, 56), (540, 44), (1290, 40)], 6, axis="z")
        for z, r in ((600, 72), (680, 72), (760, 70), (1270, 66)) if b.hi else ((680, 72),):
            b.lathe("frame", (s * 99, 1177, 0), [(z - 24, r - 14), (z - 14, r), (z + 14, r), (z + 24, r - 14)], 6, axis="z", bevel=4)
        b.lathe("rubber", (s * 99, 1177, 0), [(1300, 66), (1384, 70), (1395, 56), (1360, 34)], 6, axis="z")
    b.loft("plate", [(60, 0, 1350, 90, 40, 3.6), (110, 0, 1384, 112, 62, 4), (380, 0, 1392, 108, 66, 4), (440, 0, 1384, 84, 50, 4)], 8, 3, axis="z", bevel=6)
    b.lathe("steel", (0, 1392, 0), [(430, 56), (468, 56), (474, 44), (452, 40)], 7, axis="z", bevel=3)
    b.lathe("seam", (0, 1392, 0), [(448, 40), (464, 30), (468, 8)], 7, axis="z")
    b.tube("rubber", [(-150, 1300, 20), (-240, 1400, 120), (-190, 1440, 280), (-80, 1400, 350)], 20, 4, 4, ribbed=18)


def repairer(b, plug):
    b.solver = "MANIFOLD"
    # Pack on the back.
    b.loft("shell", [(926, 0, -312, 150, 90, 3.6), (980, 0, -312, 206, 128, 4), (1300, 0, -312, 214, 134, 4.2), (1420, 0, -300, 190, 112, 4), (1462, 0, -290, 130, 70, 3.6)], 8, 4, axis="y", bevel=8, cuts=[c for i in range(7) for c in b.cutter(lambda: b.box("rubber", (0, 1030 + i * 46, -452), (300, 18, 90), 3, (.25, 0, 0)))])
    b.box("rib", (0, 1170, -330), (330, 340, 210), 4)
    for s in (1, -1):
        b.lathe("frame", (s * 214, 0, -330), [(960, 30), (990, 58), (1290, 58), (1330, 26)], 7, axis="y", bevel=5)
    # Mast in three lengths, slightly out of line, with bent cross rods. One rod is snapped.
    b.tube("frame", [(122, 1300, -327), (122, 1900, -327)], 32, 6, 1)
    b.tube("steel", [(122, 1890, -327), (128, 2370, -330), (122, 2846 - 74, -327)], 22, 6, 2)
    for y, w in ((2071, 361), (2275, 280), (2479, 199), (2683, 118)):
        b.lathe("frame", (124, y, -328), [(-34, 34), (-22, 46), (22, 46), (34, 34)], 7, axis="y", bevel=4)
        for s in (1, -1):
            if y == 2275 and s > 0:
                b.tube("bone", [(124, y, -327), (124 + 96, y - 4, -327)], 17, 4, 1)
                b.torn((220, y - 4, -327), (1, -.2, 0), 14)
                continue
            b.tube("bone", [(124, y, -327), (124 + s * w * .5, y + 6, -327), (122 + s * w, y + 34, -320)], lambda t: 20 - 7 * t, 5, 2)
    b.lathe("seam", (122, 0, -327), [(2768, 30), (2780, 40), (2826, 38), (2846, 20)], 7, axis="y")
    # Collector: a deep dish of petals.
    at = (-166, 1662, 0)
    gone = [c for i in range(8) for c in b.cutter(lambda: b.box("rubber", (at[0] + 170 * cos(tau * i / 8), at[1] + 170 * sin(tau * i / 8), -160), (190, 7, 320), 0, (0, 0, tau * i / 8)))]
    b.lathe("bone", at, [(-452, 40), (-400, 120), (-320, 206), (-190, 257), (-178, 250), (-300, 190), (-370, 104)], 16, axis="z", cuts=gone)
    if b.hi:
        for i in range(8):
            a = tau * i / 8
            b.tube("steel", [(at[0] + r * cos(a), at[1] + r * sin(a), z) for r, z in ((40, -386), (110, -362), (192, -296), (250, -182))], 7, 4)
    b.lathe("frame", at, [(-460, 70), (-396, 84), (-380, 52), (-120, 18)], 8, axis="z", bevel=4)
    b.lathe("seam", at, [(-124, 40), (-92, 46), (-62, 34), (-46, 12)], 8, axis="z")
    for a in (.4, 2.5, 4.6):
        b.tube("steel", [(at[0] + 200 * cos(a), at[1] + 200 * sin(a), -280), (at[0] + 30 * cos(a), at[1] + 30 * sin(a), -104)], 8, 4, 1)
    b.tube("rubber", [(-60, 1430, -330), (-200, 1450, -420), (-250, 1560, -468), (-170, 1650, -450)], 24, 5, 5, ribbed=20)
    b.tube("ember", [(150, 1430, -290), (230, 1540, -280), (190, 1680, -300), (150, 1790, -318)], 15, 4, 5, ribbed=14)
    b.screws([(-150, 1000), (150, 1000)], 184, 10)


def caller(b, plug):
    b.solver = "MANIFOLD"
    b.loft("shell", [(990, 0, -268, 150, 80, 3.6), (1040, 0, -268, 200, 108, 4), (1360, 0, -268, 206, 112, 4.2), (1452, 0, -262, 150, 76, 3.8)], 8, 3, axis="y", bevel=8, cuts=[c for i in range(6) for c in b.cutter(lambda: b.box("rubber", (0, 1080 + i * 48, -384), (280, 20, 80), 3, (.25, 0, 0)))])
    b.loft("frame", [(1430, 0, -262, 70, 60, 3.4), (1640, 0, -250, 58, 52, 3.2), (1800, 0, -236, 84, 78, 3.4), (1900, 0, -224, 110, 100, 3.4)], 8, 3, axis="y", bevel=6)
    # Two horns that open like flowers of sheet metal; the left one is crushed.
    for s in (1, -1):
        at = (0, 1983, -221)
        rows = [(30, 92), (150, 84), (250, 104), (400, 186), (520, 286), (591, 338), (574, 322), (440, 192), (280, 92), (250, 40)]
        if s < 0:  # crushed: shorter and narrower than the other
            rows = [(h if h < 300 else 300 + (h - 300) * .62, r if h < 300 else r * .84) for h, r in rows]
        b.lathe("bone" if s > 0 else "plate", at, [(s * h, r) for h, r in rows], 14, axis="x")
        if b.hi:
            for i in range(10):
                a = tau * i / 10
                b.tube("steel", [(s * h, at[1] + r * cos(a), at[2] + r * sin(a)) for h, r in (((150, 88), (260, 112), (400, 191), (560, 316)) if s > 0 else ((150, 88), (260, 112), (350, 160), (450, 264)))], 7, 4)
        b.lathe("rubber", at, [(s * 330, 118), (s * 268, 70)], 10, axis="x")
        b.lathe("ember", at, [(s * 262, 66), (s * 300, 58), (s * 330, 22)], 8, axis="x")
        for h, r in ((60, 108), (200, 100)):
            b.lathe("frame", at, [(s * (h - 20), r - 14), (s * (h - 10), r), (s * (h + 10), r), (s * (h + 20), r - 14)], 9, axis="x", bevel=4)
        b.tube("rubber", [(s * 130, 1400, -250), (s * 290, 1560, -310), (s * 290, 1760, -290), (s * 190, 1900, -210)], 27, 5, 6, ribbed=22)
    b.lathe("steel", (0, 1983, 0), [(-112, 80), (-60, 74), (-40, 40)], 9, axis="z", bevel=5)
    b.box("seam", (0, 1300, -152), (150, 16, 14), 2)
    b.torn((-470, 2160, -221), (-1, .4, 0), 14)


MODELS = {"support-carrier": carrier, "support-turret": turret, "support-repairer": repairer, "support-caller": caller}
