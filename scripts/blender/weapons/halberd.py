"""Sonic Hammer: a sledge head with a sound horn on either side, on a pole of two struts that wind around each other.

Palm at the origin, left hand at y 360, blow with the faces (x)."""
from bench import *

CX, CY = 14, 1032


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
    b.loft("gloss", [(-320, 10, 0, 16, 19, 3), (-300, 6, 0, 37, 35, 3.4), (-236, 0, 0, 40, 38, 3.6), (-150, 0, 0, 24, 25, 3), (-122, 0, 0, 18, 18, 3)], 8, 4, axis="y", bevel=1.8, cuts=b.cutter(lambda: b.plate("rubber", [(-14, -290, 8), (16, -290, 8), (16, -186, 10), (-8, -178, 8)], -60, 60, edge=1)) + b.groove([(-40, -168), (40, -156)], 30) + b.groove([(-40, -168), (40, -156)], -30))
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
    # Neck: narrow, so that the head stands off the pole.
    b.loft("shell", [(822, 2, 0, 24, 25, 3), (862, 5, 0, 36, 34, 3.4), (930, CX, 0, 44, 42, 3.8), (978, CX, 0, 40, 40, 3.8)], 8, 3, axis="y", bevel=1.8, cuts=b.slots(-10, 900, 3, 22, (9, 46, 110), 0, .12))
    # Head: a sledge twice as wide as tall. The front face is whole, the back face is split.
    b.loft("gloss", [(-70, CY, 0, 46, 44, 4), (-46, CY, 0, 57, 55, 4.4), (74, CY, 0, 57, 55, 4.4), (100, CY, 0, 46, 44, 4)], 10, 3, bevel=2.4,
           cuts=b.groove([(-30, CY + 60), (-14, CY - 4), (-26, CY - 60)], 55, 4, 4) + b.groove([(-30, CY + 60), (-14, CY - 4), (-26, CY - 60)], -55, 4, 4))
    b.loft("steel", [(98, CY, 0, 52, 50, 4.6), (110, CY, 0, 68, 66, 5), (138, CY, 0, 68, 66, 5), (149, CY, 0, 60, 58, 5)], 10, 3, bevel=2.4)
    bite = b.cutter(lambda: b.plate("rubber", [(-140, CY + 90), (-90, CY + 90), (-98, CY + 50), (-86, CY + 34), (-102, CY + 14), (-140, CY + 22)], -90, 14, edge=1))
    b.loft("plate", [(-68, CY, 0, 50, 48, 4.6), (-80, CY, 0, 64, 62, 5), (-102, CY, 0, 64, 62, 5), (-111, CY, 0, 57, 55, 5)], 10, 3, bevel=2.4, cuts=bite)
    # The mark of the class: a lit band behind each face and a line along the top.
    b.loft("teal", [(86, CY, 0, 61, 59, 4.6), (102, CY, 0, 61, 59, 4.6)], 10, 1)
    b.loft("teal", [(-72, CY, 0, 58, 56, 4.6), (-60, CY, 0, 58, 56, 4.6)], 10, 1)
    b.box("teal", (14, CY + 58, 0), (104, 8, 18), 1)
    # A sound horn on either side.
    for s in (1, -1):
        f = lambda *rows: [(s * z, r) for z, r in rows]  # noqa: E731
        b.lathe("frame", (CX, CY, 0), f((50, 34), (62, 38), (92, 50), (106, 53), (111, 49), (106, 43), (74, 28)), 12, axis="z", bevel=1.2)
        b.lathe("rubber", (CX, CY, 0), f((76, 36), (84, 24), (80, 10)), 10, axis="z")
        b.lathe("teal", (CX, CY, 0), f((82, 14), (98, 10), (102, 3)), 8, axis="z")
        if b.hi:
            for i in range(14):
                a = tau * i / 14
                b.box("steel", (CX + 48 * cos(a), CY + 48 * sin(a), s * 107), (4, 3, 6), .6, (0, 0, a))
    b.plate("bone", [(-40, CY + 50, 6), (70, CY + 50, 8), (62, CY + 64, 6), (-34, CY + 64, 6)], 14, 46, edge=5)
    b.plate("bone", [(-20, CY + 50, 6), (70, CY + 50, 8), (62, CY + 64, 6), (-12, CY + 64, 6)], -46, -14, edge=5)
    # Tuning fork on top: the outer tine is whole, the inner one is short.
    b.plate("steel", [(26, 1088, 6), (48, 1088, 8), (46, 1190, 20), (38, 1240, 18), (42, 1308, 4), (33, 1306, 5), (26, 1236, 18), (32, 1186, 14)], -11, 11, edge=5, both=True)
    b.plate("frame", [(-16, 1088, 6), (6, 1088, 6), (0, 1186, 14), (6, 1214, 10), (2, 1232, 2), (-4, 1224, 2), (-10, 1230, 2), (-12, 1186, 14)], -11, 11, edge=5, both=True)
    # Fixings.
    b.screws([(x, CY + y) for x in (-44, 74) for y in (-36, 36)], 56, 6)
    b.screws([(-12, 890), (22, 890)], 38, 4.5)
    if plug:
        plug.comb((6, -138, 22), (22, 30), 6, "rubber")
        plug.wind(nerve, 5, 1.4, ("rubber", "ember", "frame"))
