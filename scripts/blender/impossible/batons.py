"""One-handed clubs along +y, 780 long: palm at the origin, foot at -123, end at 651."""
from fields import *
from kit import *


def handle(b, top=112):
    b.loft("iron", [(-124, 0, 0, 7, 7, 2), (-112, 0, 0, 20, 18, 3), (-90, 0, 0, 22, 20, 3.2), (-76, 0, 0, 15, 15, 2.8)], 7, 3, axis="y", bevel=1)
    b.grip(-80, 74, 16)
    b.loft("shell", [(70, 0, 0, 16, 16, 2.6), (86, 0, 0, 30, 24, 3.4), (top - 6, 0, 0, 27, 22, 3.4), (top, 0, 0, 18, 16, 3)], 8, 3, axis="y", bevel=1.2)
    b.tube("rubber", [(-8, -108, 14), (-30, -88, 20), (-26, -20, 26), (-22, 60, 22), (-18, 92, 14)], 3.6, 4, 7)
    b.box(b.light, (0, 98, 23), (22, 6, 5), 1)


@model("baton_collars", "baton", 5, "teal",
       "A row of heavy collars, each in its place, and no shaft that they could sit on.",
       ["The collars of the club hang in a row around an empty line"])
def collars(b, plug=None):
    handle(b)
    b.loft("rib", [(108, 0, 0, 17, 17, 2.6), (134, 0, 0, 24, 24, 2.6), (150, 0, 0, 12, 12, 2.4)], 7, 2, axis="y", bevel=1)
    b.tube(b.light, [(0, 150, 0), (0, 160, 0)], 5, 5, 1)
    for i in range(8):
        if i == 5:
            continue
        y, r, h = 184 + i * 58, (34, 50, 37, 62, 44, 0, 72, 50)[i], (36, 26, 40, 24, 46, 0, 36, 30)[i]
        lean = (-.05, .13, -.04, .06, .2, 0, -.16, .1)[i]
        paint = ("shell", "gloss", "iron", "bone", "shell", "", "gloss", "shell")[i]

        def one():
            with b.placed(((0, 4, -3, 6, -4, 0, 10, -6)[i], y, 0), spin((0, 0, 1), lean * 57) @ spin((0, 1, 0), i * 25)):
                bite = b.torn_edge((r, -r * .5), (r * .5, r), 9, 4, i)
                bite = [(min(p, r), min(q, r)) for p, q in bite]
                with b.placed((0, 0, 0), spin((1, 0, 0), 90)):
                    notch = b.cutter(lambda: [b.box("rubber", (-r * .8 + k * r * .4, -r, 0), (4, 14, h * 1.4), 0) for k in range(5)])
                    b.shard(paint, [(-r, -r * .56), (-r * .56, -r), (r * .56, -r), (r, -r * .6), *bite, (r * .4, r), (-r * .5, r), (-r, r * .5)], h, h * .2, cuts=notch)
                b.loft("rib", [(-h * .62, 0, 0, r * .3, r * .3, 3), (-h * .4, 0, 0, r * .55, r * .5, 3), (h * .4, 0, 0, r * .55, r * .5, 3), (h * .62, 0, 0, r * .3, r * .3, 3)], 6, 3, axis="y")
                b.box("steel", (-r, 0, 0), (12, h * .6, r * .7), 2)
                if i in (3, 6):
                    b.box(b.light, (r * .1, 0, r * 1.0), (r * .8, h * .2, 3), 0)
        if i == 4:
            with b.moving((0, y, 0), (.1, 1, 0), "turn", .7):
                one()
        else:
            one()
    # What is left of the sixth: one splinter.
    b.plate("bone", [(30, 466), (62, 456, 5), (72, 492), (56, 512), (40, 500)], -13, 13, edge=4, both=True)


@model("baton_shadow", "baton", 5, "violet",
       "The club throws a shadow that has kept its own shape. It is black, solid, and slips out of place in rows.",
       ["The black shadow stands beside the club and is held by nothing"])
def shadow(b, plug=None):
    handle(b)
    path = [(0, 104, 0), (-16, 220, 0), (-22, 360, 0), (-12, 500, 0), (4, 636, 0)]
    b.spine(path, 9, 27, "shell", 21, (-1, 0, 0), (6,), .3, "bone")
    b.tube("steel", path, lambda t: 12 - 4 * t, 5, 9)
    b.tube("rubber", [(10, 110, 14), (-2, 200, 27), (-6, 300, 27), (4, 380, 20), (22, 430, 26)], 4.6, 4, 7, ribbed=6)
    b.torn((22, 430, 26), (.4, 1, .3), 4)
    b.wire([(14, 150, 0), (6, 230, 0), (2, 330, 0), (6, 430, 0)], 3, steps=4)
    with b.moving((70, 390, 0), (1, 0, 0), "drift", .5, 9):
        rnd = random.Random(5)
        y = 172
        for i in range(12):
            h = rnd.uniform(24, 50)
            t = (y - 172) / 470
            w = 22 + 66 * sin(min(1, t * 1.15) * pi) ** .7
            x0 = 40 + rnd.uniform(-9, 9) + 10 * t
            b.box("void", (x0 + w / 2, y + h / 2, 0), (w, h - 3, 24 - 6 * t), 1)
            if i in (3, 7, 8, 10):
                far = rnd.uniform(18, 46)
                b.box("gloss", (x0 + w + 7 + far / 2, y + h * .5, 0), (far, h * .3, 12), 0)
            y += h
            if y > 650:
                break


@model("baton_helix", "baton", 6, "ice",
       "Two bars wind around a middle that is missing and pass through each other at every turn. Three blunt stakes wait ahead.",
       ["Two bars pass through one another at each turn", "They wind around an axis that does not exist and are held by nothing", "The stakes hang in the air before the end"])
def helix(b, plug=None):
    handle(b)
    b.field("rib", lambda p: smin(limb(p, [(0, 100, 0), (8, 140, 0), (40, 176, 0)], [20, 16, 4], 10), limb(p, [(0, 100, 0), (-10, 146, 4), (-36, 164, 8)], [20, 15, 4], 10), 10) + noise(p, .11) * 1.4, (-60, 74, -30), (64, 196, 30), 1.6, 200)
    for k, (paint, second, way) in enumerate((("shell", "bone", 1), ("gloss", "steel", -1))):
        with b.moving((0, 340, 0), (0, 1, 0), "turn", .55 * way):
            def at(t, r=0.0):
                a = t * 7.4 * way + k * pi
                q = 25 + 22 * t + r
                return Vector((cos(a) * q, 172 + t * 372, sin(a) * q))
            n = 20
            for i in range(n):
                if (k, i) in ((0, 14), (1, 6)):
                    continue
                t0, t1 = i / n, (i + 1.04) / n
                out = at((t0 + t1) / 2, 10) - at((t0 + t1) / 2)
                b.beam(paint if i % 4 else "rib", at(t0), at(t1), 36 - 8 * t0, 24 - 4 * t0, out, 2)
                if i % 3 == 1:
                    b.beam(second, at(t0, 18), at(t1, 22), 40 - 10 * t0, 11, out, 2, .7)
            b.tube(b.light, [at(j / 10, -14) for j in range(1, 10)], 2.6, 3, 9)
    with b.moving((0, 610, 0), (0, 1, 0), "turn", -.9):
        for i in range(3):
            a = tau * i / 3
            low, long = (548, 574, 560)[i], (118, 92, 70)[i]
            with b.placed((cos(a) * 30, low, sin(a) * 30), spin((0, 1, 0), -a * 57.3)):
                b.loft(("gloss", "bone", "shell")[i], [(0, 0, 0, 7, 8, 5), (12, 0, 0, 13, 15, 5), (long - 14, -3, 0, 11, 13, 5), (long, -5, 0, 4, 11, 5)], 6, 3, axis="y", bevel=.8)
    b.tube(b.light, [(0, 572, 0), (0, 640, 0)], lambda t: 5 * (1 - .7 * t), 4, 2)


@model("baton_cage", "baton", 6, "sodium",
       "A cube of bars whose far edges pass in front of the near ones. Something black stands inside it.",
       ["The far bars of the cube cross in front of the near ones", "A black slab stands in the cube without support", "One corner has come off in rows and stays where it is"])
def cage(b, plug=None):
    handle(b)
    b.loft("shell", [(106, 0, 0, 17, 17, 2.6), (170, 0, 0, 17, 15, 4), (246, 0, 0, 22, 19, 5), (290, 0, 0, 36, 30, 5), (318, 0, 0, 22, 22, 3)], 8, 4, axis="y", bevel=1.2, cuts=b.cutter(lambda: [b.box("rubber", (0, 140 + i * 13, 18), (50, 4, 9), 0) for i in range(8)]))
    b.plate("bone", [(20, 200), (40, 220, 6), (50, 288, 8), (30, 304)], -17, 17, edge=5, both=True)
    b.tube("rubber", [(16, 112, -8), (30, 170, -16), (24, 240, -20), (30, 300, -12)], 5, 4, 6, ribbed=6)
    c = Vector((0, 476, 0))
    e, w = 78, 25
    with b.moving(c, (0, 1, 0), "turn", .4):
        with b.placed(c, spin((1, 0, 0), 24) @ spin((0, 0, 1), 38)):
            P = lambda x, y, z: Vector((x * e, y * e, z * e))
            edges = [((-1, -1, 1), (1, -1, 1)), ((1, -1, 1), (1, 1, 1)), ((-1, 1, 1), (-1, -1, 1)),
                     ((-1, -1, -1), (1, -1, -1)), ((1, 1, -1), (-1, 1, -1)), ((-1, 1, -1), (-1, -1, -1)),
                     ((-1, -1, 1), (-1, -1, -1)), ((1, -1, 1), (1, -1, -1)), ((-1, 1, 1), (-1, 1, -1))]
            for i, (p, q) in enumerate(edges):
                p, q = P(*p), P(*q)
                d = (q - p).normalized()
                b.beam(("shell", "gloss", "shell", "bone", "shell", "gloss", "shell", "shell", "bone")[i], p - d * w * .5, q + d * w * .5, w, w, (.3, .5, .8), 3)
            # The contradiction: an edge of the back that stands before the front.
            b.beam("bone", P(1, 1.16, -1.1), P(1, -1.1, 1.42), w, w, (1, 0, 0), 3)
            b.beam("gloss", P(-1.1, 1, 1.4), P(1.2, 1, .3), w, w, (0, 1, 0), 3)
            for p, q in (((-1, -.7, .84), (-1, .7, .84)), ((-.7, -.84, -1), (.7, -.84, -1))):
                b.beam(b.light, P(*p), P(*q), 4, 4, (1, 0, 0), 0)
    with b.moving(c, (.3, 1, 0), "turn", -.7):
        b.rows("void", (-26, 26, 424, 530, -26, 26), 5, 9, 1.2, 3)
    with b.moving(c, (1, 0, 0), "drift", .6, 12):
        b.rows("shell", (70, 124, 540, 612, -22, 22), 5, 20, 4, 14, lit=(2,))
        b.rows("bone", (-134, -98, 380, 424, -16, 16), 3, 14, 4, 15)
