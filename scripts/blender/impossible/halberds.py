"""Pole weapons. Right palm at the origin, left hand 360 above it, the head between 950 and 1300. The pole ends at -320."""
from fields import *
from kit import *


def pole(b, top):
    """Shaft from the foot to `top`: a hard core with grown sleeves, both hands free."""
    b.loft("shell", [(-324, 6, 0, 5, 9, 4), (-300, 0, 0, 22, 17, 5), (-236, -3, 0, 27, 21, 5), (-206, 0, 0, 14, 14, 3)], 8, 3, axis="y", bevel=1.4,
           cuts=b.cutter(lambda: [b.box("rubber", (0, -288 + i * 15, 20), (70, 5, 12), 0, (0, 0, .3)) for i in range(4)]))
    b.plate("bone", [(17, -304), (34, -286), (32, -214, 5), (14, -190)], -15, 15, edge=5, both=True)
    b.loft("steel", [(-230, 0, 0, 13, 13, 2.4), (top, 0, 0, 13, 13, 2.4)], 6, 1, axis="y")
    b.grip(-88, 92, 17)
    b.grip(276, 446, 17)
    b.tube("rib", [(12, -214, 5), (20, -150, 12), (14, -98, 8)], lambda t: 8 - 3 * t, 5, 4)
    # Between the hands: hard plates on one side, a hose on the other.
    b.loft("iron", [(100, 0, 0, 17, 17, 3), (120, 0, 0, 25, 22, 4.6), (246, 0, 0, 23, 21, 4.6), (268, 0, 0, 17, 17, 3)], 8, 3, axis="y", bevel=1,
           cuts=b.cutter(lambda: b.plate("rubber", [(-14, 136, 4), (14, 146, 4), (14, 232, 4), (-14, 222, 4)], 10, 40, edge=1)))
    b.box(b.light, (0, 184, 12), (5, 70, 3), 0)
    b.plate("shell", [(20, 110), (36, 128, 6), (34, 214), (28, 220), (33, 228), (31, 252, 5), (18, 262)], -15, 15, edge=5, both=True)
    b.tube("rubber", [(-18, 104, 10), (-33, 150, 14), (-33, 222, 12), (-18, 268, 8)], 5.5, 5, 6, ribbed=6)
    b.loft("shell", [(452, 0, 0, 17, 17, 3), (470, 2, 0, 27, 23, 5), (520, 3, 0, 25, 21, 5), (548, 0, 0, 15, 15, 3)], 8, 3, axis="y", bevel=1)
    if b.hi:
        for s in (1, -1):
            for x, y in ((-10, 124), (10, 244), (0, 484), (0, 510)):
                b.screw((x, y, s * 21), 3.4, "z", s)


@model("halberd_countersigned", "halberd", 5, "pale",
       "The hammer was split down the middle and the halves were pulled apart. Nothing holds the far one.",
       ["The far half of the head hangs beside the pole without any joint"])
def countersigned(b, plug=None):
    pole(b, 930)
    b.loft("shell", [(860, 0, 0, 15, 15, 3), (900, 8, 0, 24, 22, 3.4), (948, 16, 0, 27, 25, 3.6), (986, 14, 0, 13, 17, 3.4)], 8, 3, axis="y", bevel=1.4)

    def half(side):
        # One half: a tall slab with a slanted, bitten inner face and a heavy striking face outside.
        inner = b.torn_edge((26, 1300), (30, 920), 11, 7, 5)
        slots = b.cutter(lambda: [b.box("rubber", (118, 1010 + i * 30, 0), (60, 9, 300), 0, (0, 0, .5)) for i in range(7)])
        line = b.groove([(52, 960), (60, 1080), (108, 1190), (100, 1290)], 58, 3, 4) + b.groove([(52, 960), (60, 1080), (108, 1190), (100, 1290)], -58, 3, 4)
        b.plate("shell", [(26, 1300), *inner, (30, 920), (92, 944, 14), (158, 1002, 18), (168, 1090), (164, 1216, 30), (112, 1312, 10)], -58, 58, edge=15, both=True, cuts=slots + line)
        b.plate("bone", [(134, 1000, 8), (184, 1026, 10), (190, 1200, 14), (158, 1238, 8), (146, 1120, 30)], -72, 72, edge=11, both=True,
                cuts=b.cutter(lambda: [b.box("rubber", (188, 1046 + i * 24, 0), (12, 7, 160), 0) for i in range(7)]))
        for k in range(5):
            y = 972 + k * 62
            b.beam("rib", (44, y, 0), (150, y + 26, 0), 128 - k * 7, 13, (0, 1, 0), 2, .8)
        for s in (1, -1):
            b.tube("rib", [(60, 950, s * 46), (90, 1040, s * 70), (84, 1150, s * 72), (70, 1270, s * 48)], lambda t: 10 - 6 * abs(t - .5), 5, 6, ribbed=8)
        b.box(b.light, (30, 1108, 0), (5, 230, 20), 1)
        b.screws([(66, 976), (66, 1284), (120, 1286)], 58, 5)

    half(1)
    b.beam("iron", (0, 930, 0), (70, 984, 0), 46, 30, (0, 1, 0), 3)
    with b.moving((-94, 1120, 0), (0, 1, 0), "sway", .55, .16):
        with b.placed((-26, 26, 0), Matrix(((-1, 0, 0), (0, 1, 0), (0, 0, -1)))):
            half(-1)


@model("halberd_undertow", "halberd", 5, "ice",
       "A block of black iron with a ball cut out of it. The shell of the ball still circles in the hole.",
       ["Shell plates circle an absent body and touch nothing"])
def undertow(b, plug=None):
    pole(b, 884)
    b.loft("shell", [(600, 0, 0, 15, 15, 3), (626, 0, 0, 24, 21, 5), (760, 2, 0, 21, 19, 5), (790, 0, 0, 15, 15, 3)], 8, 3, axis="y", bevel=1, cuts=b.cutter(lambda: [b.box("rubber", (0, 646 + i * 15, 20), (60, 6, 12), 0, (0, 0, .35)) for i in range(7)]))
    b.tube("rubber", [(14, 540, 10), (30, 620, 18), (28, 760, 18), (30, 890, 26)], 6, 5, 7, ribbed=6)
    c, R = Vector((14, 1100, 0)), 122
    b.loft("shell", [(842, 0, 0, 15, 15, 3), (876, 6, 0, 34, 30, 5), (922, 12, 0, 46, 40, 5)], 8, 2, axis="y", bevel=1.4)
    # The block: seven thick sheets, each with its own hole and its own slipped edge.
    for k in range(7):
        z = -66 + k * 22
        r = max(20, (R * R - z * z * 1.2) ** .5)
        rnd = random.Random(k + 3)
        off = rnd.uniform(-12, 12)
        n = 72 if b.hi else 14
        left, right, low, high = -170 + off, 178 + off, 916 + abs(k - 3) * 7, 1296 - abs(k - 3) * 6 + off * .4
        outer = [(left + 38, low), (right - 52, low), (right, low + 58), (right, 1040), (right - 22, 1048), (right - 22, 1092), (right, 1100), (right, high - 74), (right - 60, high), (left + 26, high), (left, high - 30), (left, 1180), (left + 30, 1168), (left + 30, 1118), (left, 1106), (left, low + 40)]
        if k in (4, 5):
            outer[7:9] = [(right, 1190), (right - 40, 1204), (right - 34, 1240), (right - 84, 1262), (right - 92, high)]

        def rim(i):
            """Point of the outline in the direction i of n, seen from the hole."""
            a = tau * i / n
            d = Vector((cos(a), sin(a)))
            best = 0
            for p, q in zip(outer, outer[1:] + outer[:1]):
                p, q = Vector(p) - c.xy, Vector(q) - c.xy
                e = q - p
                det = d.x * -e.y + e.x * d.y
                if abs(det) > 1e-9:
                    t, u = (p.x * -e.y + e.x * p.y) / det, (d.x * p.y - d.y * p.x) / det
                    if t > 0 and -1e-6 <= u <= 1 + 1e-6:
                        best = max(best, t)
            return c.xy + d * best
        bm = bmesh_new()
        half = 9.4
        loops = []
        for depth, inner in ((half, 0), (half, 1), (-half, 1), (-half, 0)):
            loops.append([bm.verts.new((*(c.xy + Vector((cos(tau * i / n), sin(tau * i / n))) * r if inner else rim(i)), z + depth)) for i in range(n)])
        for A, B in zip(loops, loops[1:] + loops[:1]):
            for j in range(n):
                bm.faces.new((A[j], A[(j + 1) % n], B[(j + 1) % n], B[j]))
        b.add(bm, ("shell", "gloss", "bone", "iron", "gloss", "shell", "gloss")[k], 1.6)
    # The casing burst outwards on both faces and froze (grown/rim_round.json); straps of iron hold it on the block.
    for s in (1, -1):
        turn = Matrix(((1, 0, 0), (0, 0, s), (0, s, 0)))
        fit = Matrix.Translation((c.x, c.y, s * (74 + 70))) @ turn.to_4x4() @ Matrix.Diagonal((205, 200, 205, 1)) @ Matrix.Rotation(0 if s > 0 else 2.2, 4, "Y")
        b.cast("rim_round.obj", "liquid", fit, 1000, planes=[((0, -.35, 0), (0, -1, 0)), ((.0, 0, .34), (-.35, 0, 1))], within=.86, warp=b.torn_rim(-.35, 2.6, .9, 7, 1.1 * s))
        for a in (.6, 2.3, 3.9, 5.4):
            d = Vector((cos(a), sin(a), 0))
            b.beam("iron", c + d * 178 + Vector((0, 0, s * 70)), c + d * 128 + Vector((0, 0, s * 98)), 26, 11, (0, 0, 1), 2)
            b.screw(c + d * 168 + Vector((0, 0, s * 82)), 6, "z", s)
    for s in (1, -1):
        b.plate("steel", [(-158, 1190), (-150, 1270, 10), (-60, 1282, 10), (-40, 1262), (-116, 1238, 20), (-128, 1180)], s * 74, s * 86, edge=5)
        b.plate("bone", [(150, 960), (160, 1036), (138, 1060), (120, 990, 20), (60, 940), (110, 930, 10)], s * 74, s * 88, edge=5)
    b.ring(b.light, (c.x, c.y, 0), R - 1, 5, 5, 200, 312, None, 26, 1, 0)
    b.box("shell", (14, 1306, 0), (190, 26, 104), 6)
    b.box("steel", (-60, 1322, 0), (70, 16, 60), 4)
    for s in (1, -1):
        b.tube("rib", [(-20, 880, s * 30), (-90, 900, s * 62), (-150, 960, s * 80), (-160, 1050, s * 78)], lambda t: 13 - 6 * t, 5, 6, ribbed=10)
        b.screws([(-120, 1270), (120, 1270), (-126, 960)], 76, 7) if s > 0 else None

    def shell(paint, lon, lat, w, h, r, thick, seed):
        """Piece of a hollow ball, broken at its rim."""
        rnd = random.Random(seed)
        n, m = (30, 24) if b.hi else (4, 3)
        bm, sheets = bmesh_new(), []
        rag = [rnd.uniform(.76, 1) for _ in range(24)]
        for depth in (0, -thick):
            grid = []
            for i in range(n + 1):
                row = []
                for j in range(m + 1):
                    s, t = i / n * 2 - 1, j / m * 2 - 1
                    k = rag[int((s + 1) * 5.9)] if abs(t) > abs(s) else rag[12 + int((t + 1) * 5.9)]
                    lo, la = lon + s * w * k, lat + t * h * k
                    rr = r + depth
                    row.append(bm.verts.new(c + Vector((rr * cos(la) * cos(lo), rr * sin(la), rr * cos(la) * sin(lo)))))
                grid.append(row)
            sheets.append(grid)
        for q, grid in enumerate(sheets):
            for i in range(n):
                for j in range(m):
                    f = (grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1])
                    bm.faces.new(f if q else f[::-1])
        rim = lambda g: [g[i][0] for i in range(n)] + [g[n][j] for j in range(m)] + [g[i][m] for i in range(n, 0, -1)] + [g[0][j] for j in range(m, 0, -1)]
        A, B = rim(sheets[0]), rim(sheets[1])
        for i in range(len(A)):
            k = (i + 1) % len(A)
            bm.faces.new((A[i], A[k], B[k], B[i]))
        b.add(bm, paint, 1.2)

    with b.moving(c, (.25, 1, .1), "turn", .5):
        for lon, lat, w, h, paint, s in ((.2, .15, .55, .5, "bone", 1), (2.0, -.35, .42, .42, "steel", 2), (3.6, .3, .56, .46, "gloss", 3), (5.0, -.4, .4, .4, "bone", 4), (2.6, 1.0, .5, .3, "shell", 5)):
            shell(paint, lon, lat, w, h, 84, 13, s)


def bmesh_new():
    import bmesh
    return bmesh.new()


@model("halberd_orrery", "halberd", 6, "violet",
       "Three rings share one place and pass through each other. The pole goes on above them without having gone through.",
       ["Three solid rings turn through one another", "A black slab stands inside the rings without support", "The pole stops below the rings and goes on above them"])
def orrery(b, plug=None):
    pole(b, 838)
    c = (0, 1086, 0)
    b.field("rib", lambda p: smin(limb(p, [(0, 720, 0), (0, 800, 0), (52, 862, 8), (96, 906, 0)], [13, 23, 13, 4], 16), limb(p, [(0, 790, 0), (-40, 850, -10), (-78, 880, 0)], [22, 13, 4], 16), 14) + noise(p, .09) * 1.6,
            (-110, 690, -44), (124, 930, 44), 2, 320)
    b.loft("shell", [(770, 0, 0, 17, 17, 3), (806, 0, 0, 29, 27, 3), (838, 0, 0, 22, 21, 3)], 8, 2, axis="y", bevel=1.2)
    with b.moving(c, (.2, 1, .1), "turn", .42):
        b.ring("shell", c, 196, 62, 40, 24, 318, spin((1, 0, 0), 12), 22, .55, cuts=b.cutter(lambda: [b.box("rubber", (c[0] + 196 * cos(a), c[1] + 196 * sin(a) * cos(.2), 196 * sin(a) * sin(.2)), (30, 9, 90), 0, (0, 0, a)) for a in [radians(36 + i * 13) for i in range(20)]]))
        b.ring(b.light, c, 175, 9, 5, 40, 214, spin((1, 0, 0), 12), 14, 1, 0)
        with b.placed((0, 0, 0)):
            b.box("bone", (188, 1140, 10), (66, 84, 70), 9, (0, 0, .42))
    with b.moving(c, (1, .3, 0), "turn", -.6):
        b.ring("bone", c, 146, 74, 26, -40, 236, spin((0, 1, 0), 64), 18, .4)
        b.ring("steel", c, 130, 14, 9, -30, 220, spin((0, 1, 0), 64), 14, .7, 0)
    with b.moving(c, (.4, .2, 1), "turn", .85):
        b.ring("gloss", c, 100, 40, 32, 0, 290, spin((1, 1, 0), 64), 14, .5)
    # The slab: black, slightly slipped in rows, no light on it.
    b.rows("void", (-46, 46, 966, 1214, -24, 24), 8, lambda t: 10 + 26 * t, 1.5, 11)
    # The rest of the pole.
    b.loft("steel", [(1262, 22, 0, 12, 12, 3), (1284, 22, 0, 24, 22, 5), (1330, 26, 0, 20, 18, 5), (1364, 34, 0, 5, 10, 4)], 7, 3, axis="y")


@model("halberd_quarry", "halberd", 6, "sodium",
       "A frame of three beams that each lie in front of the next. The pole breaks off twice and carries on beside itself.",
       ["Three beams form a closed frame that cannot be closed", "The pole is broken in two places and the pieces stand beside each other", "Slabs of the head hang in rows that have slipped out of the body"])
def quarry(b, plug=None):
    def bar(y0, y1, x, z, w, paint, seed, sunk=True):
        """A piece of the pole, square like the beams of the head, broken off at both ends."""
        o, up = Vector((x, 0, z)), Vector((0, 1, 0))
        sides = [Vector(v) for v in ((0, 0, 1), (0, 0, -1), (1, 0, 0), (-1, 0, 0))]
        p, q, h = o + up * y0, o + up * y1, w / 2
        cuts = [c for f in sides for c in b.trench(p + up * 12 + f * h, q - up * 12 + f * h, f, w * .42, 5)] if sunk else []
        cuts += [c for f in sides[:2] for s in (1, -1) for c in b.nicks(p + f * h + Vector((s * h, 0, 0)), q + f * h + Vector((s * h, 0, 0)), f, 4, 6, seed)]
        b.beam(paint, p, q, w, w, (1, 0, 0), 3, cuts=cuts)
        for i, f in enumerate(sides if sunk else ()):
            b.works(p + up * 13 + f * h, q - up * 13 + f * h, f, w * .37, 5, seed + i, sink=5)

    def ends(x, z, y, w, way):
        """Broken face that glows, and tendons that reach out of it into nothing."""
        b.box(b.light, (x, y, z), (w, 3, w), 0)
        for i, (u, v, l) in enumerate(((-.3, .25, 30), (.28, -.1, 44), (.02, -.34, 22))):
            b.tube("rib", [(x + u * w, y, z + v * w), (x + u * w * 1.2, y + way * l * .5, z + v * w * 1.3), (x + u * w * .7, y + way * l, z + v * w * 1.9)], lambda t: 4.6 - 3 * t, 4, 3)

    # Foot: a stack that has slipped, then the shaft. The hands close on round sleeves.
    b.rows("iron", (-23, 23, -324, -222, -23, 23), 5, lambda t: 13, 4, 9, lit=(3,))
    bar(-216, -92, 0, 0, 27, "steel", 70, False)
    b.tube("rib", [(16, -230, 9), (24, -160, 15), (15, -96, 8)], lambda t: 8 - 3 * t, 5, 4, ribbed=6)
    b.grip(-88, 92, 17)
    bar(96, 272, 8, 0, 40, "shell", 80)
    for y in (94, 274):
        b.box(b.light, (4, y, 0), (30, 3, 30), 0)
    b.grip(276, 446, 17)
    bar(450, 590, 0, 0, 44, "shell", 90)
    ends(0, 0, 592, 36, 1)
    bar(612, 786, 54, 9, 44, "gloss", 100)
    ends(54, 9, 610, 36, -1)
    ends(54, 9, 788, 36, 1)
    bar(806, 934, -26, -8, 44, "shell", 110)
    ends(-26, -8, 804, 36, -1)
    # Three beams, each turned a little so that it passes in front of the next at one end and behind at the other.
    c, R, W = Vector((0, 1108, 0)), 204, 66
    with b.moving(c, (0, 1, 0), "sway", .5, .3):
        corners = [c + Vector((R * cos(radians(a)), R * sin(radians(a)), 0)) for a in (196, 316, 76)]
        for i in range(3):
            p, q = corners[i], corners[(i + 1) % 3]
            d = (q - p).normalized()
            p, q = p - d * 40 + Vector((0, 0, -37)), q + d * 40 + Vector((0, 0, 37))
            n = Vector((-d.y, d.x, 0))
            axis = (q - p).normalized()
            faces = [(axis.cross(n) * s).normalized() for s in (1, -1)]
            ends = [(p.lerp(q, .2 + .04 * k), p.lerp(q, .8 - .05 * k)) for k in (0, 1)]
            cuts = [c for f, (u, v) in zip(faces, ends) for c in b.trench(u + f * 33, v + f * 33, f, 30, 9)]
            for f in faces:
                cuts += b.nicks(p + f * 33 + n * 33, q + f * 33 + n * 33, f, 7, 8, 7 + i) + b.nicks(p + f * 33 - n * 33, q + f * 33 - n * 33, f, 7, 8, 17 + i)
            b.beam(("shell", "gloss", "bone")[i], p, q, W, W, (0, 0, 1), 5, cuts=cuts)
            for k, (f, (u, v)) in enumerate(zip(faces, ends)):
                b.works(u + f * 33, v + f * 33, f, 27, 8, 40 + i * 2 + k, sink=9)
                for t in (.1, .9):
                    b.works(p.lerp(q, t - .05) + f * 33, p.lerp(q, t + .05) + f * 33, f, 40, 3, 60 + i + k, (("shell", "gloss", "bone")[i],) * 3)
            for s in (1, -1):
                b.beam("rib", p.lerp(q, .16) + n * s * 34, p.lerp(q, .84) + n * s * 34, 22, 8, (0, 0, 1), 1)
            if b.hi:
                for k in range(9):
                    at = p.lerp(q, .18 + k * .08)
                    b.beam("steel", at - Vector((0, 0, 30)), at + Vector((0, 0, 30)), 6, 56, n, 1)
        b.wire([c + Vector((-46, -40, 0)), c + Vector((54, -30, 0))], 2.4)
    with b.moving(c, (1, 0, 0), "drift", .7, 26):
        b.rows("iron", (-236, -150, 980, 1236, -34, 34), 7, lambda t: 34, 5, 23, lit=(3,))
    with b.moving(c, (1, 0, 0), "drift", .45, -20, 1):
        b.rows("void", (156, 226, 1010, 1210, -26, 26), 5, lambda t: 30, 6, 31)
