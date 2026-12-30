"""Short guns along +x, 1060 long: from -356 to 704, bore at y 66."""
from math import atan

from fields import *
from guns import left_hand, stock_hand
from kit import *


def body(b, front=190):
    window = b.cutter(lambda: b.plate("rubber", [(0, 50, 8), (84, 50, 8), (104, 86, 10), (14, 86, 8)], -90, 90, edge=1))
    seams = [c for s in (52, -52) for c in b.groove([(-80, 40), (-30, 52), (-8, 100), (60, 112)], s)]
    b.loft("shell", [(-112, 70, 0, 22, 24, 3), (-70, 66, 0, 42, 40, 3.6), (0, 62, 0, 52, 47, 4), (120, 60, 0, 50, 46, 4), (front, 58, 0, 34, 34, 3)], 10, 5, bevel=1.5, cuts=window + seams)
    b.box("rib", (52, 68, 0), (110, 44, 80), 2)
    for s in (1, -1):
        b.box(b.light, (40, 60, s * 41), (40, 4, 5), 1)
    b.screws([(-84, 72), (-30, 32), (138, 32), (140, 88)], 45, 5)


def shoulder(b, drop=0):
    b.loft("rib", [(-90, 70, 0, 20, 20, 2.6), (-190, 72 - drop, 0, 13, 15, 2.6), (-300, 60 - drop, 0, 17, 18, 2.8)], 7, 4)
    b.tube("steel", [(-60, 30, 0), (-150, 6, 0), (-250, -14 - drop, 0), (-318, -20 - drop, 0)], lambda t: 11 - 3 * t, 5, 5)
    b.plate("rubber", [(-352, -52 - drop, 10), (-324, -58 - drop, 8), (-306, 10 - drop, 40), (-300, 88 - drop, 10), (-330, 98 - drop, 8), (-346, 30 - drop, 40)], -24, 24, edge=6, both=True)


@model("shotgun_elsewhere", "shotgun", 5, "sodium",
       "The gun was cut through at a slant. A hand's breadth higher it simply goes on.",
       ["The front of the gun stops and goes on in another place"])
def elsewhere(b, plug=None):
    body(b, 200)
    stock_hand(b)
    left_hand(b, 12)
    shoulder(b)
    low, high = Vector((352, 30, 0)), Vector((424, 128, 0))
    along = (high - low).normalized()
    ahead = Vector((along.y, -along.x, 0))

    def cut(way, seed):
        """The cut through the block: a glowing face, two bores and the machinery between them."""
        mid = (low + high) / 2
        b.beam(b.light, low + along * 7 + ahead * way * 1, high - along * 7 + ahead * way * 1, 84, 5, ahead, 0)
        for z in (24, -24):
            turn = spin((0, 0, 1), math_deg(-atan(along.x / along.y)))
            with b.placed(mid + ahead * way * 2 + Vector((0, 0, z)), turn):
                b.lathe("iron", (0, 0, 0), sorted([(-4 * way, 21), (3 * way, 21), (3.5 * way, 15)]), 8)
                b.lathe("void", (0, 0, 0), sorted([(-3 * way, 16), (4 * way, 16)]), 8)
        if b.hi:
            for s in (1, -1):
                b.beam("rib", low + along * 8 + ahead * way * 2 + Vector((0, 0, s * 43)), high - along * 8 + ahead * way * 2 + Vector((0, 0, s * 43)), 6, 8, ahead, 1)
            b.beam("rib", low + along * 8 + ahead * way * 2, high - along * 8 + ahead * way * 2, 7, 9, ahead, 1)

    def flank(x0, x1, y, wide, seed):
        for s in (1, -1):
            b.works((x0, y, s * 50), (x1, y, s * 50), (0, 0, s), wide, 7, seed + s, sink=8)

    def channel(x0, x1, y, wide):
        return [c for s in (1, -1) for c in b.trench((x0, y, s * 50), (x1, y, s * 50), (0, 0, s), wide + 5, 9)]

    # The near part of the block, up to the cut.
    b.plate("shell", [(146, 30), tuple(low.xy), tuple(high.xy), (196, 128, 6), (146, 104)], -50, 50, edge=7, both=True, cuts=channel(186, 350, 76, 34) + b.nicks((150, 30, 50), (350, 30, 50), (0, -1, 0), 6, 8, 3))
    flank(188, 348, 76, 32, 21)
    b.plate("bone", [(170, 122), (404, 122), (414, 136), (300, 138), (286, 148, 4), (190, 148, 8)], -19, 19, edge=4, both=True)
    b.plate("rib", [(180, 34), (346, 34), (330, 16), (206, 18, 10)], -30, 30, edge=4, both=True)
    cut(1, 1)
    # The same block, further on. It has slipped up and to the side with everything that was in it.
    with b.moving((560, 176, -16), (0, 1, 0), "drift", .55, 12):
        with b.placed((84, 126, -18)):
            end = b.torn_edge((606, 30), (640, 128), 12, 5, 8)
            b.plate("polish", [tuple(low.xy), (606, 30), *end, (640, 128), tuple(high.xy)], -50, 50, edge=7, both=True, cuts=channel(420, 586, 72, 40) + b.nicks((430, 128, 50), (636, 128, 50), (0, 1, 0), 7, 8, 5) + b.nicks((360, 30, -50), (600, 30, -50), (0, -1, 0), 7, 8, 6))
            flank(422, 584, 72, 38, 31)
            b.plate("bone", [(424, 122), (640, 122), (668, 138, 4), (560, 142), (548, 154, 4), (436, 150)], -19, 19, edge=4, both=True)
            for x, w, h, paint in ((474, 26, 18, "gloss"), (524, 18, 12, "iron"), (566, 34, 22, "gloss")):
                b.box(paint, (x, 30 - h / 2 + 3, 0), (w, h, 74), 2.5, (0, 0, -.2))
            for z in (24, -24):
                b.lathe("steel", (0, 82, z), [(610, 21), (654, 21), (658, 25), (682, 25), (686, 20), (640, 14)], 9, bevel=1)
                b.lathe("void", (0, 82, z), [(636, 15), (650, 15)], 8)
            for s in (1, -1):
                b.box(b.light, (514, 112, s * 50.5), (150, 5, 3), 0)
            cut(-1, 2)
            for y, z, l in ((52, 34, 42), (96, -6, 54), (70, -40, 30)):
                x = low.x + (y - low.y) * along.x / along.y
                b.tube("rubber", [(x + 12, y, z), (x - l * .5, y - 8, z * 1.1), (x - l, y - 26, z * 1.25)], lambda u: 5.5 - 1.5 * u, 4, 3)
                b.torn((x - l, y - 26, z * 1.25), (-1, -.6, 0), 4)


def math_deg(a):
    return a * 180 / pi


@model("shotgun_gape", "shotgun", 5, "ice",
       "The mouth is larger than the gun and deeper than it is long. Four plates keep it open without a hinge.",
       ["The funnel is deeper than the gun behind it, and its frames hang free"])
def gape(b, plug=None):
    body(b, 170)
    stock_hand(b)
    left_hand(b, 8)
    shoulder(b, 10)
    # Throat: grown around the barrel, with hoses that end before the first frame.
    b.field("rib", lambda p: smin(limb(p, [(140, 58, 0), (230, 62, 0), (330, 68, 0), (378, 70, 0)], [36, 25, 32, 14], 18), smin(limb(p, [(170, 30, 30), (260, 26, 42), (350, 36, 56), (398, 42, 66)], [10, 12, 9, 3], 10), limb(p, [(170, 86, -28), (270, 104, -38), (360, 116, -48), (404, 122, -58)], [10, 12, 9, 3], 10), 10), 12) + np.sin(p[..., 0] * .26) * 2 + noise(p, .08) * 2, (110, -6, -76), (412, 140, 76), 2, 560)
    b.lathe(b.light, (0, 70, 0), [(376, 20), (392, 17), (396, 4)], 8)
    # Square frames, one behind the other: small and deep inside, wide at the mouth. Their inner faces are polished.
    with b.moving((520, 72, 0), (1, 0, 0), "sway", .4, .35):
        for i in range(5):
            x, r, t, deep = 412 + i * 55, 36 + i * 29, 11 + i * 2.6, 36 + i * 5
            with b.placed((x, 72 + (0, 5, -8, 12, 0)[i], (0, -4, 9, -6, 4)[i]), spin((1, 0, 0), i * 9) @ spin((0, 0, 1), (0, 5, -6, 9, -4)[i])):
                for k in range(4):
                    if (i, k) in ((3, 1), (4, 3)):
                        continue
                    paint = ("gloss", "shell", "polish", "shell", "bone")[(i + (k == 2) * 3) % 5]
                    with b.placed((0, 0, 0), spin((1, 0, 0), 90 * k)):
                        out = r + t / 2
                        cuts = b.trench((0, -r * .74, out), (0, r * .74, out), (0, 0, 1), deep * .5, t * .45)
                        cuts += [c for s in (1, -1) for c in b.nicks((s * deep / 2, -r, out), (s * deep / 2, r, out), (0, 0, 1), 5, 7, 60 + i * 5 + k)]
                        over = ((4, 30), (38, 0), (0, 14), (22, 56))[(k + i) % 4]
                        b.beam(paint, (0, -r - over[0] * (.4 + i * .22), r), (0, r + over[1] * (.4 + i * .22), r), t * (1, 1.5, .8, 1.2)[(k + i) % 4], deep * (1, .7, 1.25, .85)[k], (1, 0, 0), 3, cuts=cuts)
                        b.works((0, -r * .72, out), (0, r * .72, out), (0, 0, 1), deep * .44, 6, 80 + i * 5 + k, sink=t * .45)
                        if (i + k) % 2:
                            b.box("polish", (4, 0, r - t * .62), (deep * .7, r * 1.5, 4), 1.4)
                        elif i:
                            b.box(b.light, (deep * .2, 0, r - t * .6), (6, r * 1.3, 3), 0)
        # Two corners of the mouth have torn off outwards.
        for y, z, paint in ((1, 1, "bone"), (-1, -1, "polish")):
            for a, c, w in ((0, .55, 34), (.62, .84, 27), (.92, 1, 18)):
                p, q = Vector((612, 72 + y * 136, z * 112)), Vector((702, 72 + y * 176, z * 146))
                b.beam(paint, p.lerp(q, a), p.lerp(q, c), w, w * .85, (0, 1, 0), 3, .8)


@model("shotgun_absence", "shotgun", 6, "pale",
       "A stack of black sheets, burst open in the shape of a gun. The hole is what shoots.",
       ["The gun is a hole", "The sheets around it are held by nothing", "The rim has burst outwards and stands still, still liquid"])
def absence(b, plug=None):
    stock_hand(b)
    left_hand(b, -4)
    b.loft("rib", [(-60, 6, 0, 17, 18, 2.8), (60, 0, 0, 15, 17, 2.8), (180, -6, 0, 16, 17, 2.8), (330, -2, 0, 13, 14, 2.6)], 7, 5)
    # Outline of the hole: a gun, drawn once and cut through every sheet.
    hole = [(-300, 100), (-300, 34), (-120, 46), (-96, 30), (150, 30), (176, 44), (640, 44), (640, 92), (330, 92), (300, 116), (-60, 116), (-110, 92)]
    b.tube(b.light, [(x, y, 0) for x, y in ((-300, 100), (-300, 34))], 2.4, 3, 1)
    for p, q in zip(hole, hole[1:] + hole[:1]):
        b.beam("steel", (*p, 0), (*q, 0), 9, 5, (0, 0, 1), 0)
        b.beam(b.light, (*p, 6), (*q, 6), 2.5, 7, (0, 0, 1), 0)

    def height(x):
        return 84 + 84 * abs(sin((x + 340) / 1040 * pi)) ** .7

    def sheets(first, step, paint_of, z, wide):
        for i in range(first, 33, step):
            x = -340 + i * 32
            rnd = random.Random(i * 7)
            top, low = 72 + height(x) * rnd.uniform(.72, 1.12), 72 - height(x) * rnd.uniform(.5, 1)
            if -120 < x < 330:
                low = 22
            up, down = (120, 26) if x < 310 else (96, 40)
            if x < -100:
                up, down = 104, 30
            if x > 640 or x < -304:
                b.box(paint_of(i), (x, (top + low) / 2, z), (15, top - low, wide * .7), 1.5, (0, 0, .13))
                continue
            b.box(paint_of(i), (x, (top + up) / 2, z), (15, top - up, wide), 1.5, (0, 0, .13), .8)
            if down - low > 12:
                b.box(paint_of(i), (x, (down + low) / 2, z), (15, down - low, wide), 1.5, (0, 0, .13))
    # The rim is metal that burst outwards and froze (grown/rim_long.json). Iron clamps tie it to the grip rail.
    for s in (1, -1):
        turn = Matrix(((s, 0, 0), (0, 0, 1), (0, s, 0))) if s > 0 else Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))
        fit = Matrix.Translation((168, 70, s * (43 + 65))) @ turn.to_4x4() @ Matrix.Diagonal((362, 190, 150, 1))
        b.cast("rim_long.obj", "liquid", fit, 1000, planes=[((0, -.34, 0), (0, -1, 0)), (((.62, 0, 0), (1, .0, .55)) if s > 0 else ((-.78, 0, 0), (-1, 0, .4)))], warp=b.torn_rim(-.34, 3.0, 1.0, 11, .4 * s, 2.6))
        for x, y in ((-196, 6), (62, 2), (326, 2)):
            b.beam("iron", (x, y, s * 12), (x + 10, y + 6, s * 62), 26, 13, (0, 1, 0), 2)
            b.beam("shell", (x + 10, y - 2, s * 60), (x + 14, y + 38, s * 82), 24, 12, (0, 0, 1), 2)
            b.screw((x + 13, y + 24, s * 82), 5, "z", s)
    with b.moving((180, 72, 0), (1, 0, 0), "drift", .5, 9):
        sheets(0, 2, lambda i: "bone" if i in (8, 20) else "gloss", 0, 86)
    with b.moving((180, 72, 0), (1, 0, 0), "drift", .5, -9, .8):
        sheets(1, 2, lambda i: "shell" if i % 4 == 1 else "void", 0, 70)


@model("shotgun_crown", "shotgun", 6, "violet",
       "Four barrels fold back at hard corners until they aim at one black stone between them.",
       ["The barrels turn back on themselves and aim at their own middle", "The black stone hangs between them and is held by nothing", "A broken frame turns through all of the barrels at once"])
def crown(b, plug=None):
    body(b, 170)
    stock_hand(b)
    left_hand(b, 12)
    shoulder(b, 4)
    c = Vector((520, 78, 0))
    # Neck: grown, under two hard plates.
    b.field("rib", lambda p: smin(smin(cone(p, (130, 60, 0), (300, 72, 0), 32, 24), egg(p, (346, 76, 0), (36, 40, 40)), 24), cone(p, (170, 40, 0), (330, 44, 0), 16, 8), 12) + noise(p, .07) * 2.4 + np.sin(p[..., 0] * .28) * 1.8,
            (96, 8, -62), (404, 130, 62), 2.2, 380)
    b.plate("shell", [(176, 92), (190, 122, 6), (338, 128, 8), (372, 112), (352, 96), (300, 104)], -30, 30, edge=6, both=True, cuts=b.nicks((180, 124, 28), (350, 126, 28), (0, 1, 0), 6, 8, 3))
    for s in (1, -1):
        b.plate("gloss", [(196, 48), (318, 54), (352, 80, 6), (330, 92), (212, 88)], s * 30, s * 44, edge=4, cuts=b.trench((220, 70, s * 44), (318, 74, s * 44), (0, 0, s), 17, 6))
        b.works((222, 70, s * 44), (316, 74, s * 44), (0, 0, s), 15, 5, 70 + s, sink=5)
    for i, (a, far, long, back, first) in enumerate(((104, 124, 716, 44, 0), (12, 108, 648, 60, 14), (-76, 142, 690, 40, -8), (192, 98, 606, 72, 6))):
        m = spin((1, 0, 0), a)
        put = lambda x, r, side=0: Vector((x, 78, 0)) + m @ Vector((0, r, side))
        side, out = m @ Vector((0, 0, 1)), m @ Vector((0, 1, 0))
        paint, w = ("shell", "polish", "gloss", "bone")[i], (48, 40, 54, 36)[i]
        b.beam("iron", put(346 + first, 22), put(410 + first, far + w * .1), w * .9, w * .8, side, 3)
        b.girder(paint, put(388 + first, far), put(long, far), w * .86, w, out, 20 + i * 7, lit=i == 2)
        b.girder("shell" if paint == "polish" else paint, put(long - w * .45, far + w * .42), put(long - w * .45, back + 30), w * .84, w * .96, (1, 0, 0), 50 + i * 7, ends=.24)
        b.beam("steel", put(long - w * .3, back + 14), put(long - w - 30, back + 6), w * .62, w * .66, out, 2)
        b.beam(b.light, put(long - w - 29, back + 6), put(long - w - 34, back + 5), w * .44, w * .48, out, 0)
        b.beam("void", put(long - w - 33, back + 5), put(long - w - 36, back + 5), w * .2, w * .22, out, 0)
        b.tube("rubber", [put(372, 40, 20), put(420, far - w * .5, 20), put(520, far - w * .62, 10), put(570, far - w * .4, 8)], 5, 4, 5, ribbed=6)
    # The frame that turns through them all.
    with b.moving((560, 78, 0), (1, .1, 0), "turn", .5):
        R = 128
        P = [Vector((560, 78 + R * cos(tau * k / 5), R * sin(tau * k / 5))) for k in range(5)]
        for k in range(4):
            p, q = P[k], P[k + 1]
            d = (q - p).normalized() * 10
            b.girder(("gloss", "shell", "polish", "gloss")[k], p - d, q + d if k < 3 else p.lerp(q, .46), 30, 24, (p + q) / 2 - Vector((560, 78, 0)), 90 + k * 3)
    with b.moving(c, (.5, 1, .3), "turn", .7):
        with b.placed(c, spin((1, 1, 0), 24)):
            b.box(b.light, (0, 0, 0), (58, 44, 34), 0)
            for k, line in enumerate(([(-54, -20), (-20, -48), (4, -40), (-6, -8), (2, 38), (-32, 40)], [(10, -40), (38, -38), (62, 6), (24, 46), (8, 38), (2, -8)])):
                b.shard("void", line, 66 - k * 10, 17, z=(-1, 1)[k] * 4)
