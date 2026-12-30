"""Sonic Hammer: a sound driver with two open horns in a broken yoke, on a pole of two struts that wind around each other.

Palm at the origin, left hand at y 360, blow with the horns (z) and the back of the yoke (x)."""
from bench import *

CX, CY = 12, 1032


def ring(r, a0, a1, n, cx=CX, cy=CY):
    return [(cx + r * cos(a0 + (a1 - a0) * i / n), cy + r * sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def handle(b, y0, y1, r):
    """Moulded grip with deep slanted cuts."""
    cuts = [c for i in range(int((y1 - y0) / 17) - 1) for c in b.cutter(lambda: b.box("rubber", (0, y0 + 20 + i * 17, 0), (90, 4, 90), 0, (0, 0, .3)))]
    b.loft("rubber", [(y0, 0, 0, r * .86, r * .86, 2.6), (y0 + 18, 0, 0, r * 1.08, r, 2.8), ((y0 + y1) / 2, 2, 0, r * .96, r * .92, 2.6), (y1 - 14, 0, 0, r * 1.1, r, 2.8), (y1, 0, 0, r * .84, r * .84, 2.6)], 8, 4, axis="y", cuts=cuts)


def halberd(b, plug):
    # Pole: a steel core, two grips, collars at uneven distances.
    b.lathe("steel", (0, 0, 0), [(-236, 13), (470, 13)], 6, axis="y")
    handle(b, -96, 108, 23)
    handle(b, 268, 452, 24)
    for y, h, r in ((-112, 14, 25), (124, 18, 26), (250, 16, 26), (470, 22, 29)):
        b.lathe("frame" if y != 124 else "steel", (0, y, 0), [(-h * .5, r - 4), (-h * .3, r), (h * .3, r), (h * .5, r - 4)], 8, axis="y", bevel=1)
    # Between the grips: a sleeve with a split.
    b.loft("shell", [(140, 0, 0, 20, 20, 3), (166, 4, 0, 26, 22, 3), (220, 3, 0, 25, 22, 3), (240, 0, 0, 20, 20, 3)], 8, 3, axis="y", bevel=1.2, cuts=b.slots(4, 172, 1, 1, (8, 5, 70), 0) + b.slots(4, 190, 1, 1, (18, 5, 70), 0) + b.slots(4, 208, 1, 1, (12, 5, 70), 0))
    # Counterweight: a hooked shell with a coil inside.
    b.loft("shell", [(-320, 10, 0, 16, 19, 3), (-300, 6, 0, 37, 35, 3.4), (-236, 0, 0, 40, 38, 3.6), (-150, 0, 0, 24, 25, 3), (-122, 0, 0, 18, 18, 3)], 8, 4, axis="y", bevel=1.8, cuts=b.cutter(lambda: b.plate("rubber", [(-14, -290, 8), (16, -290, 8), (16, -186, 10), (-8, -178, 8)], -60, 60, edge=1)) + b.groove([(-40, -168), (40, -156)], 30) + b.groove([(-40, -168), (40, -156)], -30))
    b.tube("rib", [(1, -296, 0), (3, -240, 0), (3, -172, 0)], 28, 6, 2, ribbed=9)
    b.plate("bone", [(24, -296, 8), (42, -286, 8), (48, -226, 14), (34, -168, 8), (26, -178, 6), (34, -230, 10)], -18, 18, edge=4, both=True)
    # Two struts that wind around each other up to the head, a torn cable between them.
    for s, paint in ((1, "shell"), (-1, "frame")):
        path = [(470 + i * 65, s * 21 * sin(.55 + i * .62) + 2, s * 18 * cos(.55 + i * .62), 15 - i * .3, 14, 3) for i in range(7)]
        b.loft(paint, path, 6, 6, axis="y", bevel=1.4, cuts=b.slots(0, 560, 1, 1, (3, 26, 3), 0))
    b.lathe("steel", (2, 0, 0), [(470, 7), (880, 7)], 5, axis="y")
    for y in (590, 742):
        b.lathe("frame", (2, y, 0), [(-10, 30), (-6, 35), (6, 35), (10, 30)], 8, axis="y", bevel=1)
        b.screws([(2, y)], 34, 4)
    nerve = b.tube("rubber", [(10, 462, 22), (38, 540, 26), (34, 640, 40), (48, 760, 34), (40, 890, 40)], 7.5, 5, 8, ribbed=6)
    b.tube("ember", [(-14, 900, -36), (-52, 840, -40), (-58, 772, -34), (-44, 716, -30)], 5.5, 4, 5)
    b.torn((-44, 716, -30), (.4, -1, .1), 5.5)
    # Neck: a spread hand of tendons that carries the head.
    b.loft("shell", [(822, 2, 0, 26, 27, 3), (866, 4, 0, 46, 46, 3.4), (922, 10, 0, 72, 60, 3.8), (956, 12, 0, 66, 54, 3.8)], 8, 3, axis="y", bevel=1.8, cuts=b.slots(-26, 900, 4, 25, (9, 46, 110), 0, .12))
    # Driver: ribbed drum between the two horns.
    b.lathe("rib", (CX, CY, 0), [(-52, 64), (-46, 78), (46, 78), (52, 64)], 12, axis="z", bevel=1.5)
    if b.hi:
        for i in range(9):
            b.lathe("steel" if i % 4 else "frame", (CX, CY, -40 + i * 10), [(-2.6, 76), (-1.6, 84), (1.6, 84), (2.6, 76)], 12, axis="z")
    for s in (1, -1):
        f = lambda *rows: [(s * z, r) for z, r in rows]  # noqa: E731
        b.lathe("shell", (CX, CY, 0), f((46, 66), (62, 80), (88, 92), (106, 97), (112, 93), (108, 87), (84, 74), (70, 58)), 14, axis="z", bevel=1.2)
        b.lathe("rubber", (CX, CY, 0), f((66, 76), (78, 60), (74, 44)), 12, axis="z")
        if b.hi:
            for r, z in ((68, 82), (58, 79), (48, 77)):
                b.lathe("steel" if r != 58 else "teal", (CX, CY, 0), f((z - 6, r + 2.4), (z, r + 2.4), (z + 1.4, r), (z, r - 2.4), (z - 6, r - 2.4)), 12, axis="z")
            for i in range(18):
                a = tau * i / 18
                b.box("frame", (CX + 90 * cos(a), CY + 90 * sin(a), s * 107), (5, 3, 6), .6, (0, 0, a))
        b.lathe("steel", (CX, CY, 0), f((72, 40), (88, 34), (98, 20)), 10, axis="z", bevel=1)
        b.lathe("teal", (CX, CY, 0), f((94, 21), (104, 15), (108, 6)), 8, axis="z")
    # Yoke: a heavy crescent at the back, broken off at the front.
    back = ring(131, -1.35, 1.5, 9) + ring(94, 1.42, -1.25, 7)
    b.plate("shell", back, -66, 66, edge=16, both=True, cuts=b.cutter(lambda: b.plate("rubber", ring(119, -.75, .8, 8) + ring(105, .75, -.7, 8), -90, 90, edge=1)))
    b.plate("rib", ring(121, -.8, .85, 5) + ring(100, .8, -.75, 5), -30, 30, edge=2)
    b.plate("frame", ring(116, 1.45, 2.55, 4) + [(CX - 88, CY + 62), (CX - 78, CY + 60)] + ring(92, 2.35, 1.5, 3), -52, 52, edge=13, both=True, cuts=b.cutter(lambda: b.plate("rubber", [(-110, 1086), (-92, 1098), (-84, 1086), (-70, 1100), (-60, 1080), (-120, 1060)], -80, 80, edge=1)))
    b.plate("frame", ring(114, 3.75, 4.75, 4) + ring(92, 4.7, 3.85, 3), -52, 52, edge=13, both=True)
    b.plate("bone", ring(135, -.42, .62, 5) + ring(124, .55, -.36, 4), -71, 26, edge=6, both=True)
    b.plate("steel", ring(131, -1.12, -.6, 3) + ring(123, -.64, -1.08, 3), -71, 71, edge=5, both=True)
    b.plate("teal", ring(133, .74, 1.3, 4) + ring(124, 1.26, .78, 4), -9, 9, edge=2)
    b.plate("teal", ring(133, -.56, -.46, 1) + ring(124, -.46, -.56, 1), -30, 30, edge=2)
    # Tuning fork on top: the outer tine is whole, the inner one is short.
    b.plate("steel", [(26, 1140, 6), (58, 1136, 10), (54, 1196, 24), (40, 1240, 20), (46, 1308, 4), (34, 1306, 5), (24, 1236, 22), (34, 1190, 16)], -17, 17, edge=5, both=True)
    b.plate("frame", [(-34, 1132, 8), (4, 1140, 8), (-4, 1186, 18), (6, 1226, 12), (2, 1262, 2), (-6, 1250, 2), (-11, 1258, 2), (-16, 1226, 14), (-24, 1186, 18)], -16, 16, edge=5, both=True)
    b.tube("teal", [(20, 1146, 0), (16, 1196, 0), (24, 1246, 0)], lambda t: 7 - 3 * t, 5, 3)
    b.loft("shell", [(1112, 14, 0, 74, 48, 4), (1142, 14, 0, 62, 40, 4), (1160, 14, 0, 36, 28, 3)], 8, 2, axis="y", bevel=2)
    # Fixings.
    b.screws([(CX + 112 * cos(a), CY + 112 * sin(a)) for a in (-1.1, -.95, 1.0, 1.25)], 66, 6)
    b.screws([(CX + 104 * cos(a), CY + 104 * sin(a)) for a in (1.7, 4.1, 4.5)], 52, 5)
    b.screws([(-26, 890), (34, 890)], 50, 4.5)
    if plug:
        plug.comb((6, -138, 22), (22, 30), 6, "rubber")
        plug.wind(nerve, 5, 1.4, ("rubber", "ember", "frame"))
