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
       "A black disc covers the lamp. It is attached to nothing and always stands in the way.",
       ["The black disc hangs before the lamp and is held by nothing"])
def eclipse(b, plug=None):
    staff(b, 640)
    c = (0, 880, 0)
    b.field("rib", lambda p: smin(limb(p, [(0, 560, 0), (0, 620, 0), (-60, 672, 0), (-110, 716, 0)], [13, 24, 17, 8], 14), limb(p, [(0, 600, 0), (62, 664, 0), (112, 720, 0)], [20, 15, 7], 14), 16) + noise(p, .08) * 1.8, (-140, 540, -40), (140, 750, 40), 2, 260)
    # Horseshoe of the lamp, open at the upper right.
    # The lamp: two thick jaws of different size around the glow, never a whole ring.
    grooves = b.cutter(lambda: [b.box("rubber", (c[0] + 200 * cos(a), c[1] + 200 * sin(a), 0), (30, 8, 60), 0, (0, 0, a)) for a in [radians(140 + i * 9) for i in range(26)]])
    b.ring("shell", c, 176, 104, 62, 128, 330, None, 18, .55, cuts=grooves)
    b.ring("gloss", c, 182, 84, 44, 12, 66, None, 6, .5)
    b.ring(b.light, c, 144, 46, 9, 136, 318, None, 16, .8, 0)
    b.ring("bone", c, 206, 70, 22, 150, 226, None, 8, .6)
    b.plate("steel", [(-96, 1030), (-40, 1066, 10), (8, 1064), (-30, 1096), (-104, 1070, 10)], -30, 30, edge=6, both=True)
    # Cooling block on one side, a torn cable on the other.
    b.box("shell", (204, 838, -14), (60, 150, 84), 8, (0, 0, -.16))
    for i in range(6):
        b.box("iron", (238 + i * 2, 782 + i * 22, -14), (44, 9, 92 - i * 6), 1.5, (0, 0, -.16))
    b.tube("rubber", [(-150, 760, -30), (-206, 800, -44), (-220, 880, -40), (-196, 950, -20)], 9, 5, 6, ribbed=9)
    with b.moving((16, 880, 30), (1, .4, 0), "drift", .4, 16):
        b.lathe("void", (44, 908, 62), [(-14, 60), (-11, 150), (-4, 158), (4, 158), (10, 146), (14, 40), (14, 1)], 20, axis="z", bevel=1)


@model("lamp_inward", "proptool", 5, "violet",
       "Two stacks of horns, one tall and one short, that shout at the same empty point between them.",
       ["The stacks hang to the left and right of the pole and touch nothing"])
def inward(b, plug=None):
    staff(b, 640)
    b.loft("shell", [(596, 0, 0, 15, 15, 3), (640, 0, 0, 38, 32, 5), (700, 0, 0, 44, 36, 5), (726, 0, 0, 24, 22, 4)], 8, 3, axis="y", bevel=1.4, cuts=b.cutter(lambda: [b.box("rubber", (0, 640 + i * 10, 40), (60, 4, 14), 0) for i in range(5)]))
    b.lathe(b.light, (0, 0, 0), [(724, 17), (734, 14), (738, 3)], 7, axis="y")
    b.tube("rib", [(-30, 660, 0), (-74, 690, 0), (-92, 744, 0)], lambda t: 13 - 7 * t, 5, 4, ribbed=8)
    b.tube("rib", [(30, 660, 0), (66, 700, 0), (70, 742, 0)], lambda t: 13 - 7 * t, 5, 4, ribbed=8)
    b.torn((-92, 744, 0), (-.2, 1, 0), 6)
    c = Vector((0, 906, 0))

    def horn(at, turn, w, h, paint, lit):
        """Wedge with an open mouth towards +x."""
        with b.placed(at, spin((0, 0, 1), turn)):
            mouth = b.cutter(lambda: b.loft("rubber", [(-w * .3, 0, 0, h * .1, 16, 6), (w * .5 + 4, 0, 0, h * .4, 50, 7)], 4, 1))
            b.loft(paint, [(-w * .5, 0, 0, h * .32, 34, 7), (-w * .3, 0, 0, h * .42, 48, 7), (w * .5, 0, 0, h * .49, 62, 8)], 8, 2, bevel=1.8, cuts=mouth)
            b.box("void", (w * .5 + .4, 0, 0), (1, h * .7, 98), 0) if not b.hi else None
            if lit:
                b.box(b.light, (w * .5 + 1.5, 0, 0), (3, h * .1, 70), 0)
            b.box("steel", (-w * .5, 0, 0), (12, h * .4, 40), 2)
    for i in range(6):
        a = radians(118 + i * 24.5)
        r = 158 + (6 if i % 2 else 0)
        horn((c.x + r * cos(a), c.y + r * sin(a) * 1.06, 0), math_deg(a) + 180, 74, 60, ("shell", "gloss", "bone", "shell", "gloss", "shell")[i], i in (1, 4))
    with b.moving((156, 900, 0), (0, 1, 0), "drift", .5, 16):
        for i in range(3):
            a = radians(-30 + i * 27)
            horn((c.x + 164 * cos(a), c.y + 164 * sin(a), 0), math_deg(a) + 180, 74, 66, ("gloss", "shell", "bone")[i], i == 1)


@model("lamp_bent_light", "proptool", 6, "teal",
       "Its light has set. The beam leaves the lamp as a glass bar, turns a corner twice and ends in mid air.",
       ["The light is solid", "It turns corners", "Its last part has slipped away and hangs beside it"])
def bent(b, plug=None):
    staff(b, 560)
    b.loft("shell", [(520, 0, 0, 15, 15, 3), (560, 6, 0, 40, 36, 3.6), (640, 14, 0, 56, 50, 4.4), (700, 18, 0, 60, 54, 5), (724, 18, 0, 48, 44, 5)], 9, 4, axis="y", bevel=1.6, cuts=b.cutter(lambda: [b.box("rubber", (18, 590 + i * 15, 52), (90, 6, 24), 0) for i in range(6)]))
    for s in (1, -1):
        b.tube("rib", [(-10, 520, s * 20), (-48, 590, s * 46), (-46, 680, s * 50), (-20, 726, s * 40)], lambda t: 9 - 4 * t, 5, 6, ribbed=9)

    def bar(p, q, w, first, n):
        """Stack of glass sheets between p and q, every few with a lit seam."""
        p, q = Vector(p), Vector(q)
        d = (q - p) / n
        for i in range(n):
            a, e = p + d * i, p + d * (i + .8)
            k = first + i
            b.beam("glass" if k % 3 else "shell", a, e, w * (.92 if k % 2 else 1), w * (.92 if k % 2 else 1), (0, 0, 1), 1.5)
            b.beam(b.light, e, p + d * (i + 1), w * .66, w * .66, (0, 0, 1), 0)
    bar((18, 730, 0), (18, 856, 0), 92, 0, 5)
    b.beam("bone", (-26, 892, 0), (66, 892, 0), 100, 84, (0, 1, 0), 5)
    with b.moving((-100, 890, 0), (1, 0, 0), "sway", .5, .2):
        bar((-34, 892, 0), (-170, 892, 0), 84, 1, 5)
        b.beam("bone", (-216, 846, 0), (-216, 940, 0), 90, 92, (1, 0, 0), 5)
    with b.moving((-214, 1010, 0), (0, 1, 0), "drift", .7, 18):
        bar((-206, 958, 14), (-206, 1050, 14), 76, 2, 4)
    with b.moving((-160, 1080, 0), (1, 0, 0), "drift", .5, 22):
        b.rows("void", (-210, -96, 1064, 1112, -24, 24), 4, 24, 3, 7, lit=(1,))
        b.shard("steel", [(66, 1010), (94, 1024), (100, 1088), (72, 1068)], 16, 4)
        b.shard("shell", [(96, 930), (128, 950), (118, 1000), (100, 976)], 14, 4)


@model("lamp_frames", "proptool", 6, "pale",
       "Four window frames stand inside each other, each seen from another side. Behind the last one it is night.",
       ["Four frames stand inside each other at angles that contradict each other", "None of them is held", "The black pane in the middle shows no other side"])
def frames(b, plug=None):
    staff(b, 610)
    b.field("rib", lambda p: smin(limb(p, [(0, 520, 0), (0, 590, 0), (0, 636, 0)], [12, 24, 9], 14), smin(limb(p, [(0, 580, 0), (50, 634, 20), (96, 652, 10)], [18, 12, 4], 14), limb(p, [(0, 580, 0), (-58, 618, -20), (-84, 664, -6)], [18, 13, 4], 14), 10), 14) + noise(p, .09) * 1.6, (-110, 500, -50), (120, 680, 50), 2, 240)
    c = Vector((0, 880, 0))

    def frame(w, h, t, deep, paint, broken=None):
        """Frame of four mitred beams around the origin."""
        w, h = w / 2, h / 2
        corners = [(-w, -h), (w, -h), (w, h), (-w, h)]
        for i in range(4):
            p, q = Vector((*corners[i], 0)), Vector((*corners[(i + 1) % 4], 0))
            d = (q - p).normalized()
            if broken == i:
                m = p.lerp(q, .42)
                b.beam(paint, p - d * t / 2, m, t, deep, (0, 0, 1), 3)
                b.beam(paint, p.lerp(q, .6) + Vector((9, 14, 8)), q + Vector((9, 14, 8)), t, deep, (0, 0, 1), 3)
                continue
            b.beam(paint, p - d * t / 2, q + d * t / 2, t, deep, (0, 0, 1), 3)
            if b.hi:
                n = int((q - p).length / 26)
                for k in range(1, n):
                    b.screw(p.lerp(q, k / n) + Vector((0, 0, deep / 2)), 3, "z", 1)
        for i in (0, 2):
            p, q = Vector((*corners[i], 0)) * .9, Vector((*corners[i + 1], 0)) * .9
            b.beam(b.light, p.lerp(q, .1), p.lerp(q, .9), 3, 5, (0, 0, 1), 0)
    with b.moving(c, (0, 1, 0), "turn", .32):
        with b.placed(c, spin((0, 0, 1), 8)):
            frame(300, 392, 34, 50, "shell", 2)
    with b.moving(c, (1, .2, 0), "turn", -.45):
        with b.placed(c, spin((0, 1, 0), 40) @ spin((0, 0, 1), -19)):
            frame(214, 280, 25, 38, "bone")
    with b.moving(c, (.3, 1, .4), "turn", .6):
        with b.placed(c, spin((1, 0, 0), 32) @ spin((0, 0, 1), 31)):
            frame(142, 190, 19, 30, "gloss", 1)
    with b.placed(c, spin((0, 0, 1), -8)):
        b.rows("void", (-38, 38, -62, 62, -9, 9), 6, 7, .8, 19)
