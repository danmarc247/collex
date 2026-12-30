"""Machines of the support enemies: a wall of plate, a gun on three legs, a collector with an antenna, a stack of slats that opens like gills.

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
    # A small pack, and out of it a tall stack of cracked slats round a dark gap. The game spreads the stack while it calls.
    b.loft("shell", [(990, 0, -268, 120, 80, 3.6), (1040, 0, -268, 168, 108, 4), (1300, 0, -268, 176, 112, 4.2), (1400, 0, -262, 130, 80, 3.8)], 8, 3, axis="y", bevel=8, cuts=[c for i in range(5) for c in b.cutter(lambda: b.box("rubber", (0, 1080 + i * 48, -384), (240, 20, 80), 3, (.25, 0, 0)))])
    b.loft("rib", [(1360, 0, -262, 60, 46, 3.6), (1700, 4, -240, 44, 50, 3.6), (2140, -4, -220, 40, 44, 3.6), (2430, 4, -210, 24, 30, 3.6)], 6, 3, axis="y")
    # side, inner edge at the foot, foot, top, width, how far it leans out, depth, paint. The tops never line up.
    slats = [(1, 16, 1420, 2640, 128, 4, -180, "bone"), (1, 96, 1380, 2390, 126, 18, -226, "plate"), (1, 178, 1340, 2520, 120, 34, -272, "bone"), (1, 256, 1400, 2130, 104, 52, -318, "plate"),
             (-1, 16, 1420, 2500, 128, 2, -184, "plate"), (-1, 96, 1380, 2060, 126, 12, -230, "bone"), (-1, 178, 1340, 2590, 120, 30, -276, "plate"), (-1, 256, 1400, 1960, 104, 44, -322, "bone")]
    for n, (s, x, foot, top, wide, out, z, paint) in enumerate(slats):
        broken = n == 5  # snapped off half way
        h, at = top - foot, lambda t, u: s * (x + out * t * t + wide * u)  # noqa: B023,E731
        slope = (54, -70, 38, -46, -62, 0, 48, -40)[n]  # every top is cut at another slant
        edge = [(at(0, .06), foot), (at(0, .94), foot - 22), (at(.5, 1), foot + h * .5)]
        edge += [(at(.9, 1), top - 96), (at(.95, .7), top - 20), (at(.9, .5), top - 130), (at(1, .16), top)] if broken else [(at(1, 1), top - max(slope, 0)), (at(1, .3), top + min(slope, 0) * .4), (at(1, .02), top + min(slope, 0))]
        edge += [(at(.5, 0), foot + h * .5)]
        cuts = []
        for k in range(int(h * .66 / 52)):  # fine resonator grooves, front and back
            t = .1 + k * 52 / h
            for front in (z + 22, z - 22):
                cuts += b.groove(sorted([(at(t, .2), foot + h * t), (at(t, .82), foot + h * t + 7)]), front, 12, 6 + k % 3)
        t = (.82, .84, .8, .84, .86, .6, .83, .8)[n]  # one crack through each slat
        cuts += b.cutter(lambda: b.plate("rubber", [(at(t, 1.2), foot + h * t - 30), (at(t, .74), foot + h * t - 22), (at(t, .5), foot + h * t + 16), (at(t, .3), foot + h * t + 2), (at(t, .52), foot + h * t + 34), (at(t, .76), foot + h * t - 6), (at(t, 1.2), foot + h * t - 12)][::s], z - 60, z + 60, edge=1))  # noqa: B023
        b.plate(paint, edge[::s], z - 20, z + 20, edge=11, cuts=cuts)
        b.screw((at(.05, .5), foot + h * .05, z + 20), 11)
        if broken:
            b.torn((at(1, .3), top - 60, z), (-.3, 1, 0), 9)
    # Two clamps hold the slats, the upper one sits askew.
    b.box("frame", (0, 1462, -246), (690, 62, 186), 8, taper=.94)
    b.box("frame", (-6, 1700, -246), (730, 34, 180), 6, (0, 0, .05))
    # The gap lights up between them: one slit, broken, the upper part out of line.
    b.box("seam", (0, 1920, -166), (26, 300, 16), 2)
    b.box("seam", (7, 2180, -166), (22, 160, 16), 2, (0, 0, -.09))
    b.box("glass", (4, 2350, -168), (20, 130, 14), 2)
    b.tube("ember", [(150, 1200, -200), (270, 1290, -190), (260, 1420, -210), (180, 1500, -190)], 15, 4, 5, ribbed=14)
    b.tube("rubber", [(-150, 1130, -210), (-300, 1260, -200), (-316, 1480, -220), (-236, 1640, -200)], 20, 4, 5, ribbed=18)


MODELS = {"support-carrier": carrier, "support-turret": turret, "support-repairer": repairer, "support-caller": caller}
