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
       "Four heavy open collars with long blades, each in its place, and no shaft that they could sit on.",
       ["The collars of the club hang in a row around an empty line"])
def collars(b, plug=None):
    handle(b)
    b.loft("rib", [(108, 0, 0, 17, 17, 2.6), (134, 0, 0, 24, 24, 2.6), (150, 0, 0, 13, 13, 2.4)], 7, 2, axis="y", bevel=1)
    b.tube(b.light, [(0, 148, 0), (0, 162, 0)], 6, 5, 1)

    def collar(r, h, paint, blade, seed, lit):
        """Open ring around the empty line: a dark core between two plates. blade: how far its spike stands out."""
        rnd = random.Random(seed)
        n = 9
        at = [radians(200 + 312 * i / n) for i in range(n + 1)]

        def shape(k, spike):
            out = []
            for i, a in enumerate(at):
                q = r * k * (1 + rnd.uniform(-.07, .1))
                if spike and i == 4:
                    out += [(q * cos(a - .16), q * sin(a - .16)), ((r + blade) * cos(a - .34), (r + blade) * sin(a - .34)), (q * 1.12 * cos(a + .1), q * 1.12 * sin(a + .1))]
                elif spike and i == 7:
                    out += [((r + blade * .42) * cos(a - .2), (r + blade * .42) * sin(a - .2)), (q * cos(a + .08), q * sin(a + .08))]
                else:
                    out.append((q * cos(a), q * sin(a)))
            return out + [(r * .5 * cos(a), r * .5 * sin(a)) for a in at[::-3]]
        with b.placed((0, 0, 0), spin((1, 0, 0), 90)):
            b.plate("rib", shape(.84, False), -h * .3, h * .3, edge=1, both=True)
            for z in (1, -1):
                rnd = random.Random(seed)
                cuts = b.nicks((-r, r * .4, z * h * .5), (r, r * .6, z * h * .5), (0, 0, z), 6, 6, seed + z)
                cuts += [c for i in (1, 3, 6) for c in b.trench((r * .68 * cos(at[i]), r * .68 * sin(at[i]), z * h * .5), (r * .68 * cos(at[i + 1]), r * .68 * sin(at[i + 1]), z * h * .5), (0, 0, z), r * .16, 4)]
                b.plate(paint if z > 0 else ("shell" if paint != "shell" else "gloss"), shape(1, z > 0), *sorted((z * h * .2, z * h * .5)), edge=2.4, both=True, cuts=cuts)
                b.screws([(r * .76 * cos(at[i]), r * .76 * sin(at[i])) for i in (2, 5)], h * .5, 3.4) if z > 0 else None
            if lit:
                b.ring(b.light, (0, 0, 0), r * .5, h * .5, 3, 214, 330 if r < 50 else 500, None, 12, 1, 0)

    # Four, no more: large, and with air between them that is seen at the distance of play.
    row = ((206, 82, 64, 40, "shell", 9), (330, 102, 68, 88, "bone", -12), (468, 124, 78, 118, "gloss", 10), (604, 104, 70, 96, "polish", -9))
    for i, (y, r, h, blade, paint, lean) in enumerate(row):
        def one():
            with b.placed(((0, 6, -5, 8)[i], y, (0, -4, 5, -3)[i]), spin((0, 0, 1), lean) @ spin((1, 0, 0), (6, -8, 9, -7)[i]) @ spin((0, 1, 0), i * 40)):
                collar(r, h, paint, blade, 30 + i, True)
        if i == 2:
            with b.moving((0, y, 0), (.1, 1, 0), "turn", .7):
                one()
        else:
            one()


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


@model("baton_helix", "baton", 6, "ice",
       "Two square bars climb around a middle that is missing and pass through each other at every corner. Three splinters wait ahead.",
       ["Two bars pass through one another at each corner", "They wind around an axis that does not exist and are held by nothing", "The splinters hang in the air before the end"])
def helix(b, plug=None):
    handle(b)
    b.loft("shell", [(108, 0, 0, 18, 18, 4), (126, 0, 0, 32, 28, 5), (156, 4, 0, 36, 32, 6), (172, 8, 0, 28, 26, 6)], 8, 3, axis="y", bevel=1.4, cuts=b.nicks((36, 120, 20), (36, 170, 20), (1, 0, 0), 5, 7, 2))
    b.box(b.light, (8, 173, 0), (38, 4, 34), 0)

    def climb(way, first, paints, seed, gone):
        """One bar: straight pieces, a quarter turn each, wider with every one."""
        def corner(i):
            r = 42 + i * 5.5
            a = radians(first + way * 90 * i)
            return Vector((r * cos(a), 196 + i * 51, r * sin(a)))
        for i in range(8):
            p, q = corner(i), corner(i + 1)
            d, out = (q - p).normalized(), ((p + q) / 2 * Vector((1, 0, 1))).normalized()
            w = 31 + i * 2
            if i == gone:
                b.beam(paints[i % 4], p - d * w * .3, p.lerp(q, .3), w, w, out, 3)
                b.box(b.light, tuple(p.lerp(q, .31)), (w * .5, w * .5, w * .5), 0)
                b.beam(paints[i % 4], p.lerp(q, .6) + out * 14, q + d * w * .3 + out * 14, w, w, out, 3)
                continue
            b.girder(paints[i % 4], p - d * w * .42, q + d * w * .42, w, w, out, seed + i * 3, lit=i % 2 == 0)
    with b.moving((0, 400, 0), (0, 1, 0), "turn", .5):
        climb(1, 20, ("shell", "polish", "gloss", "shell"), 100, 5)
    with b.moving((0, 400, 0), (0, 1, 0), "turn", -.35):
        climb(-1, 200, ("gloss", "bone", "shell", "iron"), 200, 3)
    # What waits ahead: three splinters of different length, never the same distance from each other.
    with b.moving((0, 620, 0), (1, 0, 0), "drift", .6, 9):
        for x, z, y0, y1, lean, paint in ((-34, 8, 596, 690, 9, "polish"), (6, -20, 566, 664, -3, "gloss"), (40, 16, 604, 646, -14, "bone")):
            with b.placed((x, 0, z), spin((0, 0, 1), 0)):
                k = lean * .8
                b.shard(paint, [(-13, y0 + 12), (4, y0), (15, y0 + 26), (11 - k, y1 - 24), (-k * 1.4, y1), (-12 - k, y1 - 34)], 22, 5)
        b.beam(b.light, (6, 580, -8), (4, 640, -8), 5, 5, (1, 0, 0), 0)
