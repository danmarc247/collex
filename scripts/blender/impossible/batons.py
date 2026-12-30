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
       "A pale club, and beside it its shadow: black, solid, and the shadow of another, far worse weapon.",
       ["The black shadow stands beside the club, has another shape, and is held by nothing"])
def shadow(b, plug=None):
    handle(b)
    # Turned round: the shadow stands on the side away from the body, above the club when it is raised.
    with b.placed((0, 0, 0), spin((0, 1, 0), 180)):
        # The club: a plain pale bar of three shells on an iron core, open towards the shadow.
        b.beam("iron", (0, 104, 0), (0, 640, 0), 26, 30, (1, 0, 0), 2)
        core = (13, 118, 0), (13, 626, 0)
        b.works(*core, (1, 0, 0), 22, 5, 11, ("steel", "iron", "rib"))
        for k, (y0, y1, w, paint) in enumerate(((112, 286, 33, "bone"), (294, 452, 37, "shell"), (460, 646, 42, "bone"))):
            line = [(-w, y0 + 8), (-w * .7, y0), (6, y0), (2, y0 + 30), (9, y0 + 46), (4, y1 - 38), (12, y1 - 24), (8, y1), (-w * .6, y1), (-w - 5, y1 - 22), (-w - 2, (y0 + y1) / 2)]
            cuts = [c for s in (1, -1) for c in b.trench((-w * .5, y0 + 30, s * (w * .62)), (-w * .5, y1 - 34, s * (w * .62)), (0, 0, s), 13, 6)]
            cuts += b.nicks((-w, y0, w * .6), (-w - 3, y1, w * .6), (0, 0, 1), 7, 6, 30 + k) + b.nicks((-w, y0, -w * .6), (-w - 3, y1, -w * .6), (0, 0, 1), 7, 6, 40 + k)
            b.plate(paint, line, -w * .62, w * .62, edge=6, both=True, cuts=cuts)
            for s in (1, -1):
                b.works((-w * .5, y0 + 32, s * w * .62), (-w * .5, y1 - 36, s * w * .62), (0, 0, s), 11, 5, 50 + k * 2 + s, sink=6)
                b.screws([(-w * .84, y0 + 20), (-w * .84, y1 - 30), (-4, y1 - 10)], s * w * .62, 3.4)
        b.loft("iron", [(640, -14, 0, 26, 24, 4), (654, -14, 0, 33, 29, 5), (676, -14, 0, 28, 25, 5), (684, -14, 0, 16, 16, 4)], 8, 2, axis="y", bevel=1.4)
        for z in (13, -13):
            b.tube("rubber", [(-14, 104, z * 1.4), (-32, 190, z * 1.9), (-41, 300, z * 1.7), (-44, 420, z * 1.9), (-30, 470, z * 2)], 4.4, 5, 8, ribbed=8)
        b.torn((-30, 470, 26), (.3, 1, .3), 5)
        b.torn((-30, 470, -26), (.2, 1, -.4), 5)
        # The shadow: a black mass, larger than the club, whose far side stutters: every few finger widths the outline has
        # jumped to another place. Its near edge is lit where it left the club, and rows have come off its far side.
        blocks = (  # near edge at the bottom and top, half thickness, then steps from the bottom: height, how far they reach
            ((46, 140), (40, 312), 19, "gloss", ((26, 96), (17, 172), (40, 118), (12, 238), (31, 150), (46, 92))),
            ((62, 322), (46, 560), 29, "polish", ((20, 150), (52, 212), (15, 306), (38, 236), (22, 128), (56, 258), (35, 176))),
            ((40, 570), (74, 716), 22, "gloss", ((36, 142), (14, 270), (30, 196), (25, 98), (41, 164))),
        )
        swept = lambda x, y: (x, y - .62 * (x - 46))  # rows lean back to the hand, or the steps would look like houses
        with b.moving((-100, 420, 0), (1, 0, 0), "drift", .5, 11):
            for i, (n0, n1, t, paint, steps) in enumerate(blocks):
                scale, y, far = (n1[1] - n0[1]) / sum(h for h, _ in steps), n0[1], []
                for h, x in steps:
                    x = 46 + (x - 46) * .78
                    far += [swept(x, y), swept(x - 34, y + h * scale)]
                    y += h * scale
                y0, y1 = n0[1] + 18, n1[1] - 18
                cuts = [c for s in (1, -1) for c in b.trench((n0[0] + 28, y0, s * t), (n1[0] + 28, y1, s * t), (0, 0, s), 22, 8)]
                b.plate(paint, [n0, *far, n1], -t, t, edge=(4, 6, 4)[i], both=True, cuts=cuts)
                for s in (1, -1):
                    b.works((n0[0] + 28, y0 + 2, s * t), (n1[0] + 28, y1 - 2, s * t), (0, 0, s), 19, 7, 70 + i * 2 + s, ("gloss", "iron", "rib"), sink=8)
                b.beam(b.light, (n0[0] - 2, n0[1] + 4, 0), (n1[0] - 2, n1[1] - 4, 0), t * .9, 9, (1, 0, 0), 0)
                for k in ((1, 4), (2, 5), (1, 2))[i]:
                    (x, a), (z, c) = far[2 * k], far[2 * k + 1]
                    b.beam(b.light, (x, a + 4, 0), (z, c - 2, 0), t * 1.1, 6, (1, 0, 0), 0)
            for x, y, w, h in ((292, 263, 40, 12), (356, 378, 52, 15), (322, 398, 30, 9), (316, 492, 34, 18), (330, 624, 58, 12), (262, 676, 30, 20)):
                b.box("void" if w > 42 else "gloss", (*swept(46 + (x - 46) * .78, y), 0), (w * .85, h, 24), 2, (0, 0, -.55))


@model("baton_cage", "baton", 6, "sodium",
       "A cube of girders whose far edges pass in front of the near ones. A black thing stands inside it and glows at its cracks.",
       ["The far girders of the cube cross in front of the near ones", "A black block stands in the cube without support", "One corner has come off in rows and stays where it is"])
def cage(b, plug=None):
    handle(b)
    # Neck: a hard stem in a grown cup that reaches for the cube and does not touch it.
    b.loft("iron", [(106, 0, 0, 17, 17, 2.6), (170, 0, 0, 18, 16, 4), (240, 0, 0, 24, 21, 5), (286, 0, 0, 30, 27, 5), (302, 0, 0, 18, 18, 3)], 8, 4, axis="y", bevel=1.2)
    for z in (1, -1):
        b.works((0, 124, z * 17), (0, 268, z * 25), (0, 0, z), 20, 6, 31 + z)
    arms = [[(18, 150, 0), (44, 236, 8), (74, 300, 16), (86, 356, 22)], [(-16, 170, 6), (-46, 250, 12), (-70, 300, 4), (-92, 338, -8)], [(4, 160, -16), (10, 250, -44), (-6, 312, -66), (6, 360, -78)], [(-4, 180, 16), (-12, 260, 42), (12, 306, 58), (20, 334, 64)]]
    b.field("rib", lambda p: smin(smin(limb(p, arms[0], [9, 16, 10, 3], 10), limb(p, arms[1], [8, 15, 10, 3], 10), 12), smin(limb(p, arms[2], [8, 14, 9, 3], 10), limb(p, arms[3], [7, 12, 8, 3], 10), 12), 12) + noise(p, .1) * 1.8 + np.sin(p[..., 1] * .3) * 1.2, (-110, 130, -95), (105, 375, 85), 1.8, 620)
    b.plate("polish", [(20, 176), (46, 206, 8), (58, 286, 8), (36, 300), (26, 250)], -15, 15, edge=5, both=True)
    c, e, w = Vector((0, 516, 0)), 88, 31

    def girder(p, q, paint, seed, up=(.3, .5, .8)):
        """Square girder: smooth on two sides, machinery sunk into the other two."""
        d = (q - p).normalized()
        u = (Vector(up) - d * d.dot(Vector(up))).normalized()
        cuts = [x for f in (u, -u) for x in b.trench(p + d * 18 + f * w / 2, q - d * 18 + f * w / 2, f, w * .5, 6)]
        v = d.cross(u)
        cuts += [x for s in (1, -1) for x in b.nicks(p + (u + v * s) * w / 2, q + (u + v * s) * w / 2, u, 5, 6, seed)]
        b.beam(paint, p - d * w * .5, q + d * w * .5, w, w, up, 4, cuts=cuts)
        for k, f in enumerate((u, -u)):
            b.works(p + d * 20 + f * w / 2, q - d * 20 + f * w / 2, f, w * .44, 5, seed + k, sink=6)

    with b.moving(c, (0, 1, 0), "turn", .4):
        with b.placed(c, spin((1, 0, 0), 24) @ spin((0, 0, 1), 38)):
            P = lambda x, y, z: Vector((x * e, y * e, z * e))
            edges = [((-1, -1, 1), (1, -1, 1)), ((1, -1, 1), (1, 1, 1)), ((-1, 1, 1), (-1, -1, 1)),
                     ((-1, -1, -1), (1, -1, -1)), ((1, 1, -1), (-1, 1, -1)), ((-1, 1, -1), (-1, -1, -1)),
                     ((-1, -1, 1), (-1, -1, -1)), ((1, -1, 1), (1, -1, -1)), ((-1, 1, 1), (-1, 1, -1))]
            for i, (p, q) in enumerate(edges):
                girder(P(*p), P(*q), ("shell", "polish", "shell", "bone", "gloss", "polish", "shell", "gloss", "bone")[i], 100 + i * 3)
            # The contradiction: edges of the back that stand before the front.
            girder(P(1, 1.16, -1.1), P(1, -1.1, 1.46), "bone", 140, (1, 0, 0))
            girder(P(-1.1, 1, 1.46), P(1.2, 1, .3), "polish", 150, (0, 1, 0))
    # What stands inside: a cracked block, lit from its cracks.
    with b.moving(c, (.3, 1, 0), "turn", -.7):
        b.box(b.light, tuple(c), (40, 92, 40), 0)
        for k, (x, y, z, sx, sy, sz) in enumerate(((-15, -31, 13, 32, 44, 30), (17, -26, 14, 30, 54, 26), (-14, -28, -17, 30, 50, 30), (16, -32, -16, 28, 42, 30), (-17, 24, 14, 30, 60, 28), (15, 32, 16, 32, 56, 26), (-14, 31, -16, 32, 54, 28), (18, 22, -15, 28, 58, 32))):
            b.box("void" if k % 3 else "gloss", (x * 1.12, c.y + y * 1.06, z * 1.12), (sx, sy, sz), 3, (0, 0, (.04, -.05)[k % 2]))
    with b.moving(c, (1, 0, 0), "drift", .6, 12):
        b.rows("shell", (92, 152, 592, 676, -28, 28), 6, 24, 4, 14, lit=(2,))
        b.rows("bone", (-160, -112, 410, 460, -20, 20), 4, 18, 4, 15)
