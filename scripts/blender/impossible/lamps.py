"""Lamps and horns on a pole along +y, 1215 long: palm at the origin, foot at -123, head between 700 and 1092."""
from fields import *
from kit import *


def math_deg(a):
    return a * 180 / pi


def staff(b, top):
    b.loft("iron", [(-124, 0, 0, 7, 9, 4), (-108, 0, 0, 23, 21, 5), (-90, 0, 0, 17, 17, 3)], 8, 2, axis="y", bevel=1)
    b.loft("steel", [(-100, 0, 0, 12, 12, 2.4), (top, 0, 0, 12, 12, 2.4)], 6, 1, axis="y")
    b.grip(-82, 84, 17)
    b.loft("shell", [(88, 0, 0, 16, 16, 3), (108, 2, 0, 27, 23, 5), (190, 2, 0, 24, 21, 5), (214, 0, 0, 15, 15, 3)], 8, 3, axis="y", bevel=1,
           cuts=b.cutter(lambda: b.plate("rubber", [(-12, 122, 4), (15, 130, 4), (15, 180, 4), (-12, 172, 4)], 10, 40, edge=1)))
    b.box(b.light, (1, 150, 13), (5, 34, 3), 0)
    if top > 500:
        # One long sleeve of overlapping plates, open on one side.
        b.loft("iron", [(236, 0, 0, 15, 15, 3), (258, -2, 0, 23, 20, 5), (468, -4, 0, 20, 18, 5), (492, 0, 0, 14, 14, 3)], 8, 3, axis="y", bevel=1, cuts=b.cutter(lambda: [b.box("rubber", (0, 280 + i * 17, 20), (60, 7, 14), 0, (0, 0, .35)) for i in range(11)]))
        b.plate("shell", [(12, 244), (32, 262, 6), (30, 330), (22, 338), (27, 346), (25, 440), (34, 452), (30, 480, 5), (12, 492)], -16, 16, edge=5, both=True)
    b.plate("bone", [(18, 104), (35, 122, 6), (33, 196, 5), (17, 206)], -14, 14, edge=5, both=True)
    b.tube("rubber", [(-14, 196, 8), (-26, 260, 14), (-22, 360, 16), (-24, min(top, 500), 10)], 6, 5, 8, ribbed=6)


@model("lamp_eclipse", "proptool", 5, "sodium",
       "A bank of long lamps, and before it a black slab that is attached to nothing and always stands in the way.",
       ["The black slab hangs before the lamp and is held by nothing"])
def eclipse(b, plug=None):
    staff(b, 640)
    b.loft("shell", [(566, 0, 0, 15, 15, 3), (606, 0, -4, 34, 32, 5), (668, 0, -12, 40, 38, 6), (704, 0, -16, 28, 28, 6)], 8, 3, axis="y", bevel=1.4, cuts=b.cutter(lambda: [b.box("rubber", (0, 612 + i * 11, 30), (62, 4, 20), 0) for i in range(5)]))
    # Two columns at the back carry six louvres of unequal length. The light lies between them.
    for x, y1, seed in ((-46, 1072, 5), (52, 1010, 9)):
        b.girder("iron", (x * .5, 676, -26), (x, y1, -34), 30, 34, (1, 0, 0), seed)
    lean = -.2
    for i, (x0, x1, h, paint) in enumerate(((-96, 142, 34, "gloss"), (-168, 104, 42, "shell"), (-120, 196, 38, "bone"), (-206, 150, 46, "shell"), (-142, 116, 36, "polish"), (-92, 176, 32, "gloss"))):
        y = 748 + i * 58
        b.girder(paint, (x0, y - x0 * lean * .5, 0), (x1, y - x1 * lean * .5, 0), 62 - i * 3, h, (0, 1, 0), 20 + i * 5, taper=(.8, 1, .7, 1, .85, .6)[i])
        if i < 5:
            a, c = max(x0, -150) + 12, min(x1, 150) - 12
            b.beam(b.light, (a, y + 29 - a * lean * .5, -2), (c, y + 29 - c * lean * .5, -2), 24, 9, (0, 1, 0), 0)
    for z, x in ((-46, -70), (-50, 78)):
        b.tube("rubber", [(x * .3, 660, z + 14), (x * 1.2, 760, z), (x * 1.4, 880, z - 6), (x, 980, z + 8)], 7, 5, 7, ribbed=8)
    with b.moving((10, 890, 74), (1, .35, 0), "drift", .4, 18):
        with b.placed((8, 892, 76), spin((0, 0, 1), -8)):
            side = b.torn_edge((88, -96), (66, 150), 13, 7, 4)
            crack = b.groove([(-34, -200), (-8, -70), (-40, 30), (10, 120), (-6, 210)], 17, 5, 7) + b.trench((44, -80, 17), (34, 110, 17), (0, 0, 1), 26, 7)
            b.shard("gloss", [(-44, -236), (24, -196), (88, -96), *side, (66, 150), (14, 236), (-52, 168), (-80, 40), (-98, 22), (-86, -110)], 34, 9, cuts=crack + b.nicks((-86, -110, 17), (-52, 168, 17), (0, 0, 1), 6, 9, 5))
            b.works((44, -78, 17), (34, 108, 17), (0, 0, 1), 23, 6, 77, ("gloss", "iron", "rib"), sink=7)
            b.rows("void", (-128, -100, 40, 150, -13, 13), 4, 12, 5, 6)


def horn(b, at, turn, w, h, deep, paint, seed, lit=True):
    """Wedge that opens towards +x, with a deep black throat and machinery on its flanks."""
    with b.placed(at, spin((0, 0, 1), turn)):
        mouth = b.cutter(lambda: b.loft("rubber", [(-w * .25, 0, 0, h * .1, 14, 5), (w * .5 + 4, 0, 0, h * .41, deep * .82, 7)], 4, 1))
        cuts = mouth + [c for s in (1, -1) for c in b.trench((-w * .36, 0, s * deep * .84), (w * .36, 0, s * deep * .97), (0, 0, s), h * .4, 6)]
        b.loft(paint, [(-w * .5, 0, 0, h * .24, deep * .6, 7), (-w * .32, 0, 0, h * .38, deep * .84, 7), (w * .3, 0, 0, h * .47, deep * .97, 8), (w * .5, 0, 0, h * .5, deep, 8)], 8, 2, bevel=1.8, cuts=cuts)
        for s in (1, -1):
            b.works((-w * .34, 0, s * deep * .86), (w * .34, 0, s * deep * .94), (0, 0, s), h * .34, 5, seed + s, sink=6)
        if not b.hi:
            b.box("void", (w * .5 + .4, 0, 0), (1, h * .74, deep * 1.5), 0)
        if lit:
            b.box(b.light, (w * .5 + 2, 0, 0), (4, h * .13, deep * 1.3), 0)
        b.box("steel", (-w * .54, 0, 0), (w * .16, h * .3, deep * .9), 3)
        for s in (1, -1):
            b.box("iron", (-w * .5, s * h * .26, 0), (w * .2, h * .09, deep * 1.05), 1.5)


@model("lamp_inward", "proptool", 5, "violet",
       "Two banks of horns, one tall and one short, that shout at each other across empty air.",
       ["Both banks hang to the left and right of the pole and touch nothing"])
def inward(b, plug=None):
    staff(b, 640)
    b.loft("shell", [(560, 0, 0, 15, 15, 3), (600, 0, 0, 40, 32, 5), (662, 0, 0, 46, 36, 5), (690, 0, 0, 25, 22, 4)], 8, 3, axis="y", bevel=1.4, cuts=b.cutter(lambda: [b.box("rubber", (0, 606 + i * 10, 38), (62, 4, 14), 0) for i in range(5)]))
    # Two tendons reach for the banks and end before them.
    b.field("rib", lambda p: smin(limb(p, [(0, 560, 0), (0, 640, 0), (-52, 684, 6), (-96, 700, 0), (-124, 742, 0)], [14, 30, 19, 12, 3], 14),
                                  limb(p, [(0, 600, 0), (50, 668, -6), (92, 676, 0), (120, 716, 0)], [26, 17, 11, 3], 14), 16) + noise(p, .08) * 2.2 + np.sin(p[..., 0] * .3) * 1.4, (-150, 530, -44), (140, 770, 44), 2, 380)
    # What the banks shout at: a line of light over the middle that ends in the air.
    b.lathe("steel", (0, 0, 0), [(686, 20), (700, 24), (712, 13), (716, 4)], 8, axis="y", bevel=1)
    b.tube(b.light, [(0, 714, 0), (0, 860, 0), (0, 1010, 0)], lambda t: 4.4 - 3.4 * t, 5, 2)
    # Left: five horns in a curve that leans in at the top.
    for i in range(5):
        t = i / 4
        horn(b, (-152 + 58 * t * t, 772 + i * 81, 0), -14 - 30 * t * t + 16 * (1 - t), 122 - 8 * i, 78, 70 - 4 * i, ("gloss", "shell", "bone", "shell", "gloss")[i], 20 + i * 3)
    for s in (1, -1):
        b.tube("steel", [(-216, 742, s * 40), (-226, 850, s * 42), (-218, 960, s * 38), (-190, 1050, s * 32), (-160, 1108, s * 24)], 7, 5, 6)
    b.plate("bone", [(-248, 790), (-224, 768, 6), (-218, 930), (-206, 996), (-226, 1010, 8), (-244, 930)], -26, 26, edge=6, both=True)
    b.tube("rubber", [(-214, 760, 0), (-262, 720, 10), (-250, 650, 16), (-212, 626, 8)], 8, 5, 7, ribbed=8)
    b.torn((-212, 626, 8), (1, -.3, 0), 7)
    # Right: three larger ones, and they move.
    with b.moving((150, 860, 0), (0, 1, 0), "drift", .5, 18):
        for i in range(3):
            horn(b, (146 - 10 * i, 762 + i * 104, 0), 180 + (-12, 4, 24)[i], 128, 98, 78, ("shell", "bone", "gloss")[i], 50 + i * 3)
        for s in (1, -1):
            b.tube("steel", [(212, 716, s * 46), (224, 850, s * 48), (204, 1006, s * 40)], 8, 5, 4)
        b.rows("iron", (206, 250, 780, 930, -30, 30), 5, 12, 5, 8)


@model("lamp_bent_light", "proptool", 6, "teal",
       "Its light has set. The beam leaves the lamp as a bar, turns three corners, passes in front of itself and falls apart in mid air.",
       ["The light is solid", "It turns corners", "Its end has slipped into rows that hang in the air"])
def bent(b, plug=None):
    staff(b, 520)
    b.loft("iron", [(478, 0, 0, 15, 15, 3), (512, 6, 0, 38, 36, 3.6), (590, 14, 0, 50, 46, 4.4), (650, 18, 0, 50, 48, 5), (668, 18, 0, 40, 38, 5)], 9, 4, axis="y", bevel=1.6)
    b.field("rib", lambda p: smin(smin(limb(p, [(-6, 470, 0), (-44, 540, 26), (-52, 620, 44), (-34, 700, 56), (-20, 742, 50)], [12, 19, 16, 11, 3], 12), limb(p, [(-6, 470, 0), (-34, 530, -30), (-46, 610, -46), (-26, 690, -58), (4, 736, -52)], [12, 18, 15, 11, 3], 12), 10),
                                  limb(p, [(6, 480, 0), (58, 550, 10), (78, 640, 18), (78, 716, 34), (60, 760, 48)], [12, 18, 14, 10, 3], 12), 12) + noise(p, .09) * 2.4 + np.sin(p[..., 1] * .26) * 1.6, (-90, 450, -80), (110, 780, 80), 2, 620)
    b.plate("shell", [(40, 520), (74, 548, 10), (84, 640), (66, 668), (48, 640)], -34, 34, edge=8, both=True, cuts=b.nicks((78, 550, 30), (84, 640, 30), (1, 0, 0), 8, 8, 3))

    def bar(p, q, w, seed, gaps=((.4, .5),)):
        """The set light between p and q: a glowing core behind four black rails that are broken in places."""
        p, q, rnd = Vector(p), Vector(q), random.Random(seed)
        d = (q - p).normalized()
        u = (Vector((0, 0, 1)) - d * d.z).normalized()
        v = d.cross(u)
        b.beam(b.light, p, q, w * .62, w * .62, u, 0)
        for k, (s, t) in enumerate(((1, 1), (1, -1), (-1, -1), (-1, 1))):
            off = (u * s + v * t) * w * .32
            last = 0.0
            for g0, g1 in (*[(a + rnd.uniform(-.14, .14), c + rnd.uniform(-.1, .16)) for a, c in gaps], (1, 1)):
                if g0 - last > .06:
                    a, c = p.lerp(q, last) + off, p.lerp(q, g0) + off * rnd.uniform(1, 1.12)
                    cuts = [x for f, e in ((u * s, v * t), (v * t, u * s)) for x in b.nicks(a + (f + e) * w * .17, c + (f + e) * w * .17, f, 5, w * .09, seed + k)]
                    b.beam(("gloss", "void", "shell", "gloss")[k], a, c, w * .35, w * .35, u, w * .05, cuts=cuts)
                last = g1

    def corner(at, turn, w, paint, seed):
        """Where the light turns: two broken plates clamp it from the front and the back."""
        for s in (1, -1):
            with b.placed(at, spin((0, 0, 1), turn)):
                h = w * .62
                line = [(-h, -h * 1.5, 5), (h * .3, -h * 1.2), (h * .1, -h * .55), (h * .75, -h * .1), (h * 1.5, -h * .2), (h * 1.3, h * .9, 6), (h * .2, h * 1.25, 9), (-h * 1.15, h * .5, 6)]
                z = s * w * .56
                cuts = b.trench((-h * .5, -h * .7, z + s * w * .1), (h * .2, h * .7, z + s * w * .1), (0, 0, s), h * .8, 6)
                b.plate(paint if s > 0 else "iron", line, *sorted((z - s * w * .08, z + s * w * .1)), edge=5, both=True, cuts=cuts)
                b.works((-h * .48, -h * .68, z + s * w * .1), (h * .18, h * .68, z + s * w * .1), (0, 0, s), h * .72, 6, seed + s, sink=6)
                b.screws([(-h * .8, -h * 1.1), (h * 1.1, h * .5), (-h * .8, h * .3)], z + s * w * .1, 4.5)

    A, B, C, D, E = (18, 660, 0), (18, 800, 0), (-196, 862, 34), (-150, 1058, 70), (150, 984, 96)
    bar(A, B, 92, 3, ())
    corner(B, 0, 90, "bone", 20)
    with b.moving(B, (0, 1, 0), "sway", .45, .3):
        bar(B, C, 86, 5, ((.45, .56),))
        corner(C, -78, 82, "shell", 40)
        bar(C, D, 78, 7, ((.5, .62),))
        corner(D, 196, 76, "bone", 60)
        bar(D, E, 70, 9, ((.3, .38), (.7, .82)))
    # The end: rows that no longer follow.
    with b.moving((200, 970, 96), (1, 0, 0), "drift", .7, 22):
        with b.placed((206, 968, 96), spin((0, 0, 1), -14)):
            b.rows("gloss", (-40, 26, -42, 42, -30, 30), 6, 22, 4, 7, lit=(1, 4))
            b.rows("void", (44, 78, -26, 24, -18, 18), 3, 16, 5, 3)


@model("lamp_frames", "proptool", 6, "pale",
       "Four window frames stand inside each other, each seen from another side. Behind the last one it is night.",
       ["Four frames stand inside each other at angles that contradict each other", "None of them is held", "The black pane in the middle shows no other side"])
def frames(b, plug=None):
    staff(b, 610)
    b.field("rib", lambda p: smin(limb(p, [(0, 520, 0), (0, 590, 0), (0, 636, 0)], [12, 24, 9], 14), smin(limb(p, [(0, 580, 0), (50, 634, 20), (96, 652, 10)], [18, 12, 4], 14), limb(p, [(0, 580, 0), (-58, 618, -20), (-84, 664, -6)], [18, 13, 4], 14), 10), 14) + noise(p, .09) * 1.6, (-110, 500, -50), (120, 680, 50), 2, 220)
    b.plate("polish", [(20, 548), (44, 574, 8), (46, 618, 8), (24, 634), (16, 600)], -15, 15, edge=5, both=True)
    c = Vector((0, 884, 0))

    def frame(w, h, t, deep, paints, seed, broken=-1, lit=()):
        """Four girders around the origin that overlap at the corners like a drawing done too quickly."""
        w, h = w / 2, h / 2
        P = [Vector(p) for p in ((-w, -h, 0), (w, -h, 0), (w, h, 0), (-w, h, 0))]
        for i in range(4):
            p, q = P[i], P[(i + 1) % 4]
            d, out = (q - p).normalized(), ((p + q) / 2).normalized()
            over = t * (.5 + (.9 if (i + seed) % 3 == 0 else 0))
            paint = paints[i % len(paints)]
            if i == broken:
                b.girder(paint, p - d * t * .5, p.lerp(q, .38), deep, t, out, seed + i)
                b.box(b.light, tuple(p.lerp(q, .39)), (t * .5, t * .5, deep * .5), 0)
                b.girder(paint, p.lerp(q, .58) + out * t * .7 + Vector((0, 0, deep * .4)), q + d * over + out * t * .7 + Vector((0, 0, deep * .4)), deep, t * .9, out, seed + i + 9)
                continue
            b.girder(paint, p - d * t * .5, q + d * over, deep, t, out, seed + i * 5, lit=i in lit)
    with b.moving(c, (0, 1, 0), "sway", .4, .35):
        with b.placed(c, spin((0, 0, 1), 8)):
            frame(292, 380, 38, 60, ("shell", "gloss", "shell", "bone"), 11, 2, (0, 3))
    with b.moving(c, (1, .2, 0), "turn", -.3):
        with b.placed(c + Vector((14, 8, 0)), spin((0, 1, 0), 38) @ spin((0, 0, 1), -19)):
            frame(218, 278, 29, 44, ("polish", "shell"), 23, 1)
    with b.moving(c, (.3, 1, .4), "turn", .45):
        with b.placed(c + Vector((-10, 12, 0)), spin((1, 0, 0), 32) @ spin((0, 0, 1), 31)):
            frame(150, 196, 22, 34, ("gloss", "bone"), 37, 3, (1,))
    with b.moving(c, (1, 0, .3), "turn", -.65):
        with b.placed(c + Vector((6, -6, 0)), spin((0, 1, 0), -28) @ spin((0, 0, 1), -40)):
            frame(100, 134, 16, 26, ("steel", "shell"), 51)
    with b.placed(c, spin((0, 0, 1), -8)):
        b.rows("void", (-30, 30, -52, 52, -8, 8), 6, 9, .8, 19)
