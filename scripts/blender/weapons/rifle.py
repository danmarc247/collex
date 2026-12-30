"""Telephoto Rail-Rifle: two rails that end in an open fork, ribs beneath them, a hollow stock and a long lens on top.

The front shroud has lost its lower half, the cable of the lens is torn and patched. Palm at the origin, left hand at x 260."""
from bench import *


def ribs(b):
    """Cooling lamellae under the rails, swept back. They shrink towards the muzzle, two are missing."""
    for i in range(15):
        if i in (9, 10):
            continue
        x, k = 424 + i * 29, 1 - i * .042
        b.plate("rib" if i % 5 else "steel", [(x - 4, 40, 0), (x + 13, 40, 0), (x + 1, 40 - 34 * k, 5), (x - 14, 40 - 30 * k, 4)], -21 * k, 21 * k, edge=5, both=True, thin=True)
    b.tube("frame", [(410, 30, 0), (620, 27, 0), (846, 33, 0)], 6, 5, 2)


def rifle(b, plug):
    # Receiver: one long calm shell, cut open on the sides.
    window = b.cutter(lambda: b.plate("rubber", [(-4, 46, 8), (92, 46, 8), (118, 92, 10), (14, 92, 8)], -80, 80, edge=1))
    seam = b.groove([(-86, 58), (-22, 58), (2, 104), (30, 122)], 50) + b.groove([(-86, 58), (-22, 58), (2, 104), (30, 122)], -50) + b.groove([(150, 10), (150, 78), (172, 118)], 50) + b.groove([(150, 10), (150, 78), (172, 118)], -50)
    b.loft("shell", [(-122, 80, 0, 24, 24, 3), (-88, 74, 0, 40, 38, 3.6), (-20, 68, 0, 52, 45, 4), (90, 67, 0, 56, 48, 4.2), (170, 66, 0, 54, 47, 4), (222, 64, 0, 40, 38, 3)], 10, 6, bevel=1.6, cuts=window + seam)
    b.box("rib", (56, 69, 0), (126, 52, 76), 2)
    for s in (1, -1):
        b.plate("steel", [(-10, 40, 9), (96, 40, 9), (126, 97, 12), (10, 97, 9)], s * 40, s * 53, edge=3, cuts=b.cutter(lambda: b.plate("rubber", [(3, 49, 6), (88, 49, 6), (108, 88, 8), (20, 88, 6)], -90, 90, edge=1)))
        b.box("ice", (34, 60, s * 42), (30, 5, 6), 1, (0, 0, .0))
    # Carry spine: a keel on top that the lens stands on.
    b.plate("frame", [(-116, 98, 6), (-60, 126, 14), (238, 126, 10), (262, 108, 6), (200, 104)], -15, 15, edge=4, both=True, cuts=b.slots(-20, 122, 12, 19, (6, 12, 40), 0, .3))
    # Hollow stock: two bent struts, a shoulder shell, a hose in the gap.
    b.loft("shell", [(-96, 80, 0, 24, 23, 3), (-170, 91, 0, 17, 19, 3), (-262, 96, 0, 18, 21, 3), (-336, 88, 0, 21, 22, 3)], 8, 4, bevel=1.5)
    b.loft("frame", [(-62, 28, 0, 15, 17, 3), (-140, 8, 0, 11, 14, 3), (-232, -14, 0, 11, 14, 3), (-326, -14, 0, 17, 18, 3)], 6, 4, bevel=1.5)
    b.plate("rubber", [(-356, -58, 10), (-336, -66, 8), (-318, -40, 8), (-322, 30, 30), (-306, 104, 10), (-332, 112, 8), (-350, 60, 40)], -25, 25, edge=6, both=True, cuts=b.slots(-352, 10, 1, 1, (26, 5, 60), 0) + b.slots(-352, 28, 1, 1, (26, 5, 60), 0) + b.slots(-352, -8, 1, 1, (26, 5, 60), 0))
    b.plate("bone", [(-318, 98, 8), (-196, 101, 10), (-170, 112, 8), (-206, 125, 16), (-312, 122, 12)], -17, 17, edge=6, both=True)
    hose = b.tube("rubber", [(-92, 44, 8), (-150, 46, 13), (-214, 24, 6), (-262, 46, -5), (-318, 40, 0)], 8.5, 5, 5, ribbed=7)
    b.plate("steel", [(-250, 88, 5), (-226, 86, 5), (-216, -14, 5), (-240, -14, 5)], -7, 7, edge=2, both=True, thin=True)
    # Grip, trigger, guard.
    b.loft("rubber", [(-98, -51, 0, 26, 18, 3), (-84, -48, 0, 27, 22, 3), (-40, -30, 0, 23, 21, 2.8), (0, -16, 0, 25, 22, 2.8), (38, -4, 0, 33, 26, 3)], 8, 4, axis="y", cuts=[c for i in range(5) for c in b.cutter(lambda: b.box("rubber", (-34 + i * 7, -74 + i * 17, 0), (70, 3.6, 70), 0, (0, 0, -.14)))])
    b.plate("steel", [(-82, -106, 5), (-18, -96, 5), (-22, -84, 4), (-80, -92, 4)], -20, 20, edge=3, both=True)
    b.tube("frame", [(20, 14, 0), (24, -30, 0), (58, -44, 0), (96, -34, 0), (104, 12, 0)], 5.5, 4, 4)
    b.tube("steel", [(48, 14, 0), (56, -6, 0), (49, -25, 0)], lambda t: 5.5 - 2.5 * t, 4, 3)
    # Capacitor in front of the guard: a curved horn of lamellae.
    b.loft("frame", [(-94, 170, 0, 20, 22, 3), (-70, 160, 0, 29, 27, 3.4), (-10, 146, 0, 31, 29, 3.4), (30, 142, 0, 33, 32, 3.4)], 6, 4, axis="y", bevel=2)
    for i in range(5):
        y = -74 + i * 20
        b.loft("steel" if i != 3 else "ember", [(y - 4, 162 - i * 4.4, 0, 30, 31, 3.4), (y + 4, 161 - i * 4.4, 0, 33, 33, 3.4)], 6, 1, axis="y", bevel=1.5)
    # Front shroud. The right half is whole, of the left half only the root is left.
    b.loft("plate", [(196, 62, 0, 47, 45, 3.6), (240, 60, 0, 51, 47, 4), (330, 60, 0, 45, 43, 4), (420, 66, 0, 32, 32, 3.4)], 10, 4, bevel=1.6,
           cuts=b.slots(262, 44, 6, 21, (8, 54, 30), 44, -.35) + b.cutter(lambda: b.plate("rubber", [(286, -10), (300, 26), (322, 20), (336, 54), (360, 47), (374, 84), (460, 92), (460, -30)], -80, -8, edge=1)))
    b.tube("rib", [(214, 30, -14), (300, 34, -22), (380, 40, -20), (440, 44, -14)], 12, 4, 4, ribbed=9)
    b.box("rib", (320, 62, 0), (200, 50, 44), 2)
    b.plate("bone", [(206, 104, 6), (236, 92, 10), (352, 96, 10), (412, 100, 6), (384, 113, 10), (232, 118, 12)], 8, 41, edge=5, lean=.05)
    # The two rails with the lit gap.
    for y, h, end, paint in ((86, 11, 948, "steel"), (45, 9, 914, "frame")):
        b.loft(paint, [(384, y, 0, h, 27, 5), (640, y, 0, h * .9, 23, 5), (end, y, 0, h * .8, 20, 5)], 8, 2, bevel=1.6, cuts=b.slots(456, y + (h + 1) * (1 if y > 60 else -1), 9, 52, (22, 8, 26), 0))
    b.box("ice", (662, 65.5, 0), (498, 7, 16), 1)
    for s in (1, -1):
        b.box("rib", (640, 65.5, s * 14), (500, 16, 6), 1, cuts=b.slots(420, 65.5, 15, 32, (17, 9, 30), s * 14))
    # The line the player sees from above, in two uneven pieces.
    b.box("ice", (532, 97, 0), (112, 5, 12), 1)
    b.box("ice", (728, 96, 0), (186, 5, 11), 1)
    ribs(b)
    # Yokes that hold the rails together, at uneven distances.
    for x, w, k in ((456, 30, 1), (610, 20, .92), (842, 34, .84)):
        ring = b.cutter(lambda: b.box("rubber", (x, 65, 0), (w * 3, 58 * k, 44 * k), 0))
        b.loft("shell" if x != 610 else "steel", [(x - w * .7, 65, 0, 34 * k, 28 * k, 4), (x - w * .3, 65, 0, 41 * k, 34 * k, 4), (x + w * .5, 65, 0, 39 * k, 33 * k, 4), (x + w, 64, 0, 33 * k, 27 * k, 4)], 8, 3, bevel=1.6, cuts=ring if b.hi and w < 0 else ())
        b.screws([(x + w * .1, 65 + 22 * k), (x + w * .1, 65 - 22 * k)], 33.5 * k, 4)
    # Muzzle: an open fork, the upper jaw longer than the lower one.
    b.plate("shell", [(892, 104, 8), (930, 116, 14), (1010, 111, 20), (1050, 88, 6), (1040, 78, 5), (986, 86, 10), (930, 78, 6), (896, 80, 5)], -25, 25, edge=9, both=True)
    b.plate("frame", [(886, 48, 5), (930, 50, 6), (978, 42, 12), (1022, 47, 4), (1016, 34, 5), (964, 18, 20), (908, 20, 14)], -22, 22, edge=8, both=True)
    b.lathe("glass", (902, 65, 0), [(0, 21), (30, 19), (46, 12)], 8)
    b.lathe("ice", (930, 65, 0), [(0, 11), (28, 7)], 6)
    for s in (1, -1):
        b.tube("steel", [(880, 65, s * 24), (934, 65, s * 30), (980, 70, s * 24)], lambda t: 6 * (1 - .5 * t), 4, 2)
    # Long lens on two bent arms, set a little to the left.
    z = -7
    for x, foot in ((14, -10), (206, 24)):
        b.plate("frame", [(x + foot - 20, 118, 4), (x + foot + 24, 118, 4), (x + 18, 162, 14), (x + 20, 186, 6), (x - 18, 186, 6), (x - 12, 158, 14)], z - 13, z + 15, edge=4, both=True)
        b.lathe("steel", (x, 188, z), [(-13, 34), (-10, 39), (10, 39), (13, 34)], 12, bevel=1)
    b.lathe("shell", (0, 188, z), [(-94, 32), (-88, 41), (-38, 41), (-14, 30), (120, 30), (214, 31), (262, 47), (300, 53)], 10, bevel=1.4)
    # Hood, cut at a slant and bitten off below.
    bite = b.cutter(lambda: b.plate("rubber", [(372, 120), (430, 120), (430, 170), (404, 162), (398, 174), (380, 158), (366, 150)], -90, 90, edge=1))
    b.lathe("shell", (0, 188, z), [(298, 52), (306, 58), (352, 58, .3), (376, 61, 1), (373, 53, 1), (346, 49, .3)], 10, bevel=1, cuts=bite, slant=.36)
    b.lathe("glass", (0, 188, z), [(340, 49), (352, 44), (359, 24), (361, 2)], 10)
    b.lathe("ice", (-97, 188, z), [(0, 20), (-4, 17)], 8)
    b.lathe("frame", (0, 188, z), [(-100, 35), (-90, 37)], 12)
    b.lathe("steel", (92, 216, z), [(0, 21), (17, 21), (20, 17), (30, 17), (32, 14)], 8, axis="y", bevel=1)
    b.lathe("frame", (92, 192, z - 26), [(0, 17), (-20, 17), (-24, 13)], 8, axis="z", bevel=1)
    if b.hi:
        for x in range(236, 296, 9):
            b.lathe("rubber", (x, 188, z), [(-2.5, 44 + (x - 236) * .17), (-1.5, 48 + (x - 236) * .17), (1.5, 48 + (x - 236) * .17), (2.5, 44 + (x - 236) * .17)], 12)
        for i in range(22):
            a = tau * i / 22
            b.box("steel", (92 + 21 * cos(a), 224, z + 21 * sin(a)), (3, 14, 3), .6, (0, -a, 0))
    # Cable of the lens: patched once, torn once.
    b.tube("rubber", [(-60, 212, z - 22), (-96, 176, -34), (-104, 122, -44), (-66, 82, -47)], 6.5, 5, 4, ribbed=5)
    b.tube("ember", [(150, 210, z - 20), (190, 172, -44), (252, 150, -48), (290, 128, -56)], 5.5, 4, 4)
    b.torn((290, 128, -56), (.6, -.3, -.4), 5)
    b.lathe("steel", (-66, 80, -40), [(0, 11), (-10, 11)], 6, axis="z", bevel=1)
    # Fixings.
    b.screws([(-100, 78), (-56, 88), (-52, 40), (186, 40), (188, 92), (134, 24)], 46.5, 5)
    b.screws([(-300, 92)], 21, 5)
    b.screws([(-280, -14)], 14, 4)
    if plug:
        plug.greebles((8, 48, 38.5), (92, 40), 9, 5, 1, 6, ("rib", "steel", "frame"))
        plug.comb((-40, 80, 45), (52, 26), 6.5, "rubber")
        plug.wind(hose, 5, 1.5, ("rubber", "ember", "frame"))
