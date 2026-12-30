"""Short guns along +x, 1060 long: from -356 to 704, bore at y 66."""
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
       "Both barrels end in the air. A hand's breadth higher they simply go on.",
       ["The barrels stop and go on in another place"])
def elsewhere(b, plug=None):
    body(b)
    stock_hand(b)
    left_hand(b)
    shoulder(b)
    for s in (1, -1):
        z = s * 25
        b.lathe("steel", (0, 64, z), [(170, 22), (356, 22), (360, 25), (392, 25), (396, 22)], 10, bevel=1)
        b.lathe(b.light, (0, 64, z), [(394, 20), (398, 20), (398, 15), (386, 12)], 10)
        b.lathe("void", (0, 64, z), [(390, 15), (397, 15)], 8)
    b.loft("shell", [(196, 34, 0, 26, 50, 3.6), (300, 34, 0, 27, 50, 4), (372, 40, 0, 16, 44, 3.6)], 8, 3, bevel=1.4, cuts=b.slots(224, 22, 8, 17, (6, 30, 130), 0, .4))
    with b.moving((560, 172, 0), (0, 1, 0), "drift", .55, 12):
        for s in (1, -1):
            z = s * 25 - 14
            b.lathe(b.light, (0, 170, z), [(398, 12), (396, 15), (396, 20), (402, 20)], 10)
            b.lathe("void", (0, 170, z), [(398, 15), (404, 15)], 8)
            b.lathe("steel", (0, 170, z), [(400, 22), (404, 25), (440, 25), (446, 22), (640, 22), (646, 30), (694, 32), (700, 27), (690, 21), (640, 14)], 10, bevel=1)
        b.loft("bone", [(446, 178, -14, 34, 54, 3.6), (520, 182, -14, 38, 57, 4), (600, 180, -14, 32, 53, 3.8), (628, 176, -14, 20, 46, 3)], 9, 4, bevel=1.6,
               cuts=b.slots(478, 196, 6, 20, (8, 60, 160), 0, -.4) + b.cutter(lambda: b.plate("rubber", [(560, 120), (590, 160), (612, 150), (640, 190), (660, 100)], -100, -18, edge=1)))
        for i in range(5):
            b.loft("rib", [(456 + i * 34, 138, -14, 14 - i, 40 - i * 4, 2.6), (468 + i * 34, 126, -14, 9 - i, 27 - i * 4, 2.6)], 6, 1, bevel=1)
        b.tube("rubber", [(470, 160, 44), (440, 128, 48), (412, 138, 40)], 5, 4, 5)
        b.torn((412, 138, 40), (-1, -.4, 0), 5)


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
       ["The barrels turn back on themselves and aim at their own middle", "The black stone hangs in front of them", "A ring turns through all of the barrels at once"])
def crown(b, plug=None):
    body(b, 160)
    stock_hand(b)
    left_hand(b, 14)
    shoulder(b, 4)
    c = Vector((500, 78, 0))
    b.field("rib", lambda p: smin(smin(cone(p, (130, 60, 0), (300, 72, 0), 34, 26), egg(p, (356, 76, 0), (48, 44, 44)), 24), cone(p, (170, 40, 0), (330, 44, 0), 16, 8), 12) + noise(p, .07) * 2.4 + np.sin(p[..., 0] * .28) * 1.8,
            (96, 8, -62), (416, 130, 62), 2.2, 420)
    # Four folded barrels with hard corners: out, forward, back in. No two are alike.
    for i, (a, far, long, back) in enumerate(((100, 118, 690, 40), (14, 104, 640, 62), (-74, 132, 668, 34), (188, 96, 600, 70))):
        m = spin((1, 0, 0), a)
        put = lambda x, r, side=0: Vector((x, 78, 0)) + m @ Vector((0, r, side))
        paint, w = ("shell", "bone", "gloss", "shell")[i], (44, 38, 48, 34)[i]
        b.beam(paint, put(352, 24), put(404, far + w * .1), w, w * .8, m @ Vector((1, 0, 0)), 3)
        b.beam(paint, put(388, far), put(long, far), w, w * .8, m @ Vector((0, 1, 0)), 3)
        b.beam("steel" if i % 2 else paint, put(long - w * .45, far + w * .34), put(long - w * .45, back + 26), w * .96, w * .8, (1, 0, 0), 3)
        b.beam("steel", put(long - w * .3, back + 14), put(long - w - 26, back + 8), w * .7, w * .6, m @ Vector((0, 1, 0)), 2)
        b.beam(b.light, put(long - w - 25, back + 8), put(long - w - 30, back + 7), w * .5, w * .42, m @ Vector((0, 1, 0)), 0)
        for s in (1, -1):
            b.beam("rib", put(410, far + w * .28, s * w * .5), put(long - w, far + w * .28, s * w * .5), 7, 8, m @ Vector((0, 1, 0)), 0)
        if b.hi:
            for k in range(int((long - 450) / 17)):
                b.beam("iron", put(420 + k * 17, far + w * .3), put(427 + k * 17, far + w * .3), w * 1.1, w * .35, m @ Vector((0, 1, 0)), 1)
        b.tube("rubber", [put(372, 40, 20), put(420, far - w * .5, 20), put(520, far - w * .62, 10), put(570, far - w * .4, 8)], 5, 4, 5)
    with b.moving((536, 78, 0), (1, .1, 0), "turn", .5):
        b.ring("gloss", (536, 78, 0), 116, 34, 20, 20, 300, spin((0, 1, 0), 90), 20, .55)
    with b.moving(c, (.5, 1, .3), "turn", .7):
        with b.placed(c, spin((1, 1, 0), 24)):
            b.shard("void", [(-52, -20), (-20, -46), (34, -38), (58, 6), (22, 44), (-30, 38)], 62, 17)
