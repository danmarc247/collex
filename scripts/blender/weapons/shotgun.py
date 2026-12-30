"""Twin-Chamber Pneumatic Shotgun: two wide barrels over two pressure flasks, short, heavy and broad.

The left barrel has lost the front of its jacket, one hose hangs loose. Palm at the origin, left hand at x 250."""
from bench import *


def shotgun(b, plug):
    # Receiver: a hunched shell with a breech window.
    gap = [(-70, 66), (-18, 60), (-4, 108), (40, 122)]
    window = b.cutter(lambda: b.plate("rubber", [(8, 58, 6), (112, 58, 6), (128, 98, 10), (22, 98, 8)], -46.5, -97, edge=1))
    b.loft("gloss", [(-116, 70, 0, 26, 28, 3), (-78, 68, 0, 42, 46, 3.4), (0, 72, 0, 53, 58, 3.6), (100, 74, 0, 54, 62, 4), (168, 74, 0, 46, 58, 3.6)], 10, 5, bevel=1.8, cuts=window + b.groove(gap, 58) + b.groove(gap, -58))
    b.box("rib", (66, 76, 0), (116, 44, 96), 2)
    # Left: an open breech in a steel frame. Right: a closed hatch with a lit slit.
    b.plate("steel", [(0, 50, 8), (118, 50, 8), (138, 105, 12), (16, 105, 10)], -54, -68, edge=4, cuts=b.cutter(lambda: b.plate("rubber", [(12, 60, 5), (108, 60, 5), (122, 95, 8), (26, 95, 6)], -45, -99, edge=1)))
    b.box("pale", (50, 70, -55), (44, 7, 6), 1)
    b.plate("plate", [(0, 50, 8), (118, 50, 8), (138, 105, 12), (16, 105, 10)], 54, 69, edge=5, cuts=b.slots(34, 88, 5, 15, (6, 18, 14), 70, -.3) + b.cutter(lambda: b.box("rubber", (58, 65, 70), (76, 8, 10), 1)))
    b.box("pale", (58, 65, 68.5), (74, 7, 5), 1)
    # Stock: a heavy shoulder with a deep cut, a bone plate on the cheek.
    b.loft("shell", [(-92, 66, 0, 26, 27, 3), (-160, 52, 0, 29, 25, 3.4), (-250, 36, 0, 41, 27, 3.8), (-326, 24, 0, 55, 30, 4)], 8, 4, bevel=1.8,
           cuts=b.cutter(lambda: b.plate("rubber", [(-300, -8, 10), (-190, 32, 10), (-206, 58, 12), (-300, 46, 14)], -60, 60, edge=1)))
    b.plate("steel", [(-296, -4, 8), (-196, 32, 8), (-210, 54, 10), (-296, 42, 12)], -12, 12, edge=2, both=True, cuts=b.slots(-280, 24, 6, 15, (6, 70, 40), 0, -.3))
    b.plate("rubber", [(-356, -36, 12), (-322, -40, 6), (-318, 82, 6), (-344, 84, 14)], -33, 33, edge=7, both=True, cuts=b.slots(-356, -12, 1, 1, (24, 5, 80), 0) + b.slots(-356, 10, 1, 1, (24, 5, 80), 0) + b.slots(-356, 32, 1, 1, (24, 5, 80), 0) + b.slots(-356, 54, 1, 1, (24, 5, 80), 0))
    b.plate("bone", [(-312, 66, 6), (-170, 72, 10), (-140, 88, 10), (-196, 97, 12), (-308, 92, 12)], -21, 21, edge=6, both=True)
    # Grip, trigger, guard.
    b.loft("rubber", [(-94, -50, 0, 27, 20, 3), (-80, -47, 0, 28, 24, 3), (-36, -28, 0, 24, 23, 2.8), (4, -14, 0, 26, 24, 2.8), (36, -4, 0, 34, 28, 3)], 8, 4, axis="y",
           cuts=[c for i in range(5) for c in b.cutter(lambda: b.box("rubber", (-32 + i * 7, -72 + i * 17, 0), (74, 3.6, 74), 0, (0, 0, -.14)))])
    b.plate("steel", [(-80, -95, 5), (-20, -88, 5), (-22, -76, 4), (-78, -82, 4)], -22, 22, edge=3, both=True)
    b.tube("frame", [(16, 20, 0), (22, -26, 0), (56, -40, 0), (92, -30, 0), (104, 20, 0)], 6.5, 4, 5)
    b.tube("steel", [(46, 24, 0), (55, -2, 0), (47, -22, 0)], lambda t: 6 - 2.5 * t, 4, 3)
    # Two pressure flasks below.
    for s in (1, -1):
        z = s * 34
        b.lathe("gloss", (0, 34, z), [(150, 20), (162, 30), (182, 34), (398, 34), (424, 27), (438, 13)], 10, bevel=1.4, cuts=b.cutter(lambda: b.box("rubber", (386, 34, z + s * 32), (52, 13, 24), 2)))
        b.box("pale", (386, 34, z + s * 29.5), (48, 10, 12), 1)
        b.lathe("steel", (438, 34, z), [(0, 14), (18, 14), (22, 9), (32, 9)], 6, bevel=1)
        for x in (170, 412):
            b.lathe("frame", (x, 34, z), [(-7, 36), (-4, 38.5), (4, 38.5), (7, 36)], 10, bevel=1)
    # Pump: ribbed shells around both flasks, held in the left hand.
    ribs = [c for i in range(8) for c in b.cutter(lambda: b.box("rubber", (206 + i * 17, 6, 0), (6, 34, 170), 1, (0, 0, .22)))]
    b.loft("rubber", [(188, 24, 0, 28, 66, 4), (206, 20, 0, 37, 74, 4.4), (320, 18, 0, 36, 74, 4.4), (344, 24, 0, 25, 66, 4)], 10, 3, bevel=2, cuts=ribs)
    b.pair("frame", [(196, 34, 6), (336, 34, 6), (352, 50, 8), (190, 52, 8)], 66, 80, edge=4)
    # Two barrels. The left one has lost the front half of its jacket.
    for s in (1, -1):
        z = s * 31
        b.lathe("steel", (0, 98, z), [(150, 21), (612, 19), (640, 19)], 8, bevel=1)
        end = 560 if s > 0 else 402
        holes = b.slots(214, 98, 11 if s > 0 else 6, 30, (15, 9, 200), z)
        tear = () if s > 0 else b.cutter(lambda: b.plate("rubber", [(372, 60), (384, 84), (368, 96), (392, 112), (380, 150), (460, 150), (460, 60)], -80, 0, edge=1))
        b.lathe("shell", (0, 98, z), [(160, 24), (172, 30), (end - 12, 29), (end, 26)], 10, bevel=1.2, cuts=holes + b.slots(229, 126, 10 if s > 0 else 5, 30, (15, 24, 9), z) + list(tear))
    # What the jacket covered: a cooling coil, lit from inside.
    b.tube("rib", [(396, 98, -31), (480, 98, -31), (566, 98, -31)], 24, 6, 3, ribbed=11)
    b.plate("frame", [(180, 118, 6), (560, 116, 6), (596, 128, 6), (548, 138, 10), (200, 138, 12)], -8, 8, edge=3, both=True, cuts=b.slots(222, 129, 15, 22, (10, 7, 40), 0))
    # The mark of the class: two short lines side by side, one per barrel. The damaged barrel keeps half of its line.
    b.box("pale", (446, 126, 31), (190, 8, 20), 1)
    b.box("pale", (356, 126, -31), (70, 8, 20), 1)
    # Muzzle block: one broad brake over both mouths.
    vents = b.slots(618, 98, 3, 22, (9, 50, 260), 0, -.3)
    b.loft("shell", [(584, 92, 0, 27, 56, 4), (606, 92, 0, 40, 72, 4.4), (672, 92, 0, 41, 76, 4.4), (704, 92, 0, 34, 70, 4)], 10, 3, bevel=2.2, cuts=vents + b.cutter(lambda: [b.lathe("rubber", (0, 98, s * 31), [(660, 25), (740, 31)], 10) for s in (1, -1)]))
    for s in (1, -1):
        b.lathe("rubber", (0, 98, s * 31), [(690, 26), (705, 27)], 8)
        b.lathe("steel", (0, 98, s * 31), [(688, 24), (703.5, 24.5), (703.5, 27), (704.5, 28)], 8, bevel=.6)
    b.plate("bone", [(596, 128, 6), (690, 128, 8), (700, 137, 6), (612, 138, 8)], 12, 62, edge=4)
    b.plate("ember", [(610, 57, 5), (668, 57, 5), (660, 50, 5), (620, 50, 5)], -40, 40, edge=2)
    # Gauge on the right, its glass cracked; valve and hoses on the left.
    b.lathe("steel", (148, 44, 58), [(0, 28), (14, 28), (18, 25)], 10, axis="z", bevel=1.2)
    b.lathe("glass", (148, 44, 74), [(0, 23), (3, 20)], 10, axis="z")
    if b.hi:
        b.box("pale", (152, 50, 77.4), (3, 24, 1.6), .3, (0, 0, -.7))
        for a in (.3, 1.5, 2.6, 4.4):
            b.box("pale", (148 + 8 * cos(a), 44 + 8 * sin(a), 77.2), (15, .7, 1), 0, (0, 0, a))
        for i in range(9):
            a = 3.8 + i * .55
            b.box("bone", (148 + 17 * cos(a), 44 + 17 * sin(a), 77), (5, 1.4, 1.4), 0, (0, 0, a))
    hose = b.tube("rubber", [(20, 30, -58), (60, 4, -78), (128, 4, -84), (172, 34, -70)], 9, 5, 6, ribbed=7)
    b.tube("ember", [(150, 66, -58), (196, 72, -86), (232, 56, -92), (252, 26, -88)], 6, 4, 5)
    b.torn((252, 26, -88), (.4, -1, -.2), 6)
    b.lathe("steel", (20, 32, -48), [(0, 15), (-16, 15), (-20, 11)], 6, axis="z", bevel=1)
    b.tube("rib", [(-96, 98, 14), (-40, 126, 16), (60, 134, 14), (180, 130, 10)], 6, 4, 5, ribbed=6)
    # Fixings.
    b.screws([(-92, 80), (-50, 50), (146, 100), (154, 52)], 52, 5.5)
    b.screws([(-150, 48), (-316, 60), (-316, 0)], 27, 5)
    b.screws([(606, 80), (686, 72)], 75, 5)
    if plug:
        plug.greebles((16, 60, 48), (90, 32), 9, 5, 2, 7, ("rib", "steel", "frame"), (-1,))
        plug.comb((-44, 84, 52), (44, 26), 6.5, "rubber")
        plug.wind(hose, 5, 1.6, ("rubber", "ember", "frame"))
