"""Two shells that hang from the ceiling of the Sanctuary and the Outposts, where a recorded person was: nobody is inside.

`witness`: a blank shell whose recording slipped, so it hangs in three slices far out of line, with nothing between. `trace`: the same shell burst
open round a stack of dark slats. No face, no bone. Origin in the middle, front towards +z, 1.7 m high.
"""
import bmesh
from bench import *
from mathutils import Matrix

HALF, MID = 455, -130  # half height of the shell and its middle


def girth(y):
    """Half width and half depth of the shell at a height, and how far its middle leans forward."""
    t = max(-1.0, min(1.0, (y - MID) / HALF))
    r = max(0.0, 1 - abs(t) ** 2.5) ** .5
    chin = 1 - .34 * max(0, -t) ** 1.3  # narrower below
    return 246 * r * chin + 8, 334 * r * (1 - .2 * max(0, -t)) + 8, 60 * (1 - t) * .5


def panel(b, paint, rows, thick, n=5, move=(0, 0, 0), turn=(0, 0, 0), grow=1.0, cuts=(), bevel=0.0, rims=None):
    """A shard of the shell. rows: (height, first and last angle in degrees; 0 is the front, 90 the right side).
    Both versions run through the same rows, so the broken outline is the same.
    rims: heights that the foot and the head are off at n + 1 places along the slice, for a slanted, broken edge."""
    between = 7 if b.hi else 1
    lines = [tuple(u + (v - u) * k / between for u, v in zip(p, q)) for p, q in zip(rows, rows[1:]) for k in range(between)] + [rows[-1]]
    m = n * (6 if b.hi else 1)
    bm, loops = bmesh.new(), []
    middle = Vector(move) + Vector((0, MID, 0))
    spin = Matrix.Rotation(turn[1], 3, "Y") @ Matrix.Rotation(turn[0], 3, "X") @ Matrix.Rotation(turn[2], 3, "Z")
    for row, (y, a0, a1) in enumerate(lines):
        up = row / max(1, len(lines) - 1)
        rx, rz, lean = girth(y)
        ring = []
        for d in (0, thick):
            line = []
            for i in range(m + 1):
                a = (a0 + (a1 - a0) * i / m) * pi / 180
                off = 0
                if rims:
                    at = min(i / m * n, n - 1e-6)
                    foot, head = (r[int(at)] + (r[int(at) + 1] - r[int(at)]) * (at % 1) for r in rims)
                    off = foot * (1 - up) + head * up
                p = Vector((max(4, rx * grow - d) * sin(a), y + off - MID, max(4, rz * grow - d) * cos(a) + lean))
                line.append(bm.verts.new(middle + spin @ p))
            ring += line if d == 0 else line[::-1]
        loops.append(ring)
    b._skin(bm, loops)
    return b.add(bm, paint, bevel, cuts=cuts)


def mount(b, askew=0.0):
    """Ceiling beam with clamps; the shell hangs from it on cables that have been spliced more than once."""
    b.solver = "MANIFOLD"
    b.box("frame", (0, 836, 0), (1040, 62, 190), 9, cuts=[c for i in range(6) for c in b.cutter(lambda: b.box("rubber", (-400 + i * 160, 836, 100), (96, 30, 40), 4))])  # noqa: B023
    b.box("plate", (-250, 788, 0), (270, 52, 230), 8)
    b.box("plate", (330, 792, 10), (190, 44, 210), 8, (0, 0, askew))
    b.box("seam", (-300, 788, 118), (96, 9, 8), 1)
    b.box("seam", (-196, 788, 118), (34, 9, 8), 1)
    for x in (-330, -170, 290, 372):
        b.screw((x, 806, 116), 10)


def hang(b, points, r=13, paint="rubber", ribbed=0.0):
    b.tube(paint, points, r, 6 if ribbed and r < 18 else 4, 4, ribbed=ribbed)


def neck(b, y0, lean=0.0):
    """A bundle of cords where a neck would be, in one bent clamp."""
    for i in range(7):
        a = tau * i / 7 + .3
        r = 74 + 16 * (i % 3)
        low = y0 - 120 - 34 * (i * 5 % 7)
        hang(b, [(r * cos(a), y0 + 90, 30 + r * sin(a)), (r * .9 * cos(a + .5) + lean, y0 - 40, 24 + r * .9 * sin(a + .5)), (r * 1.1 * cos(a + .8) + lean, low, 16 + r * 1.1 * sin(a + .8))], 21 - 3 * (i % 3), "rubber" if i % 3 else "rib", 26 if i % 2 else 0)
        if i in (1, 4):
            b.torn((r * 1.1 * cos(a + .8) + lean, low, 16 + r * 1.1 * sin(a + .8)), (0, -1, 0), 12)
    b.lathe("frame", (lean * .8, 0, 24), [(y0 - 44, 104), (y0 - 36, 122), (y0 - 4, 118), (y0 + 4, 100)], 9, axis="y", bevel=4, slant=.2)


def witness(b, plug):
    mount(b)
    # Three thick slices of one shell, slipped far apart; between them is nothing. Each is open behind and on one side.
    # From below: height, thickness of the slice, first and last angle at its foot and head, how far it slipped, tilt.
    slices = [("bone", -560, 262, (-96, 150), (-120, 128), (-120, -120, 26), (.05, 0, .07)),
              ("plate", -210, 196, (-150, 92), (-134, 104), (214, 0, -34), (-.03, 0, -.05)),
              ("bone", 74, 268, (-88, 158), (-104, 96), (-76, 130, 52), (.04, 0, -.1))]
    # The broken edges run aslant: foot and head of each slice at ten places round it.
    rims = [((30, 0, 44, 10, -30, 20, -16, -40, 0, -20), (70, 66, 20, 34, 6, -44, -40, -74, -60, -90)),
            ((64, 20, 40, 6, 12, -30, -26, -60, -44, -80), (-66, -60, -16, -30, 14, 20, 62, 50, 84, 80)),
            ((-60, -70, -20, -34, 0, 30, 24, 70, 58, 80), (0, 10, -10, 0, 0, 10, -10, 0, 0, 0))]
    for k, (paint, y, high, foot, head, slip, tilt) in enumerate(slices):
        rows = [(y + high * i / 3, foot[0] + (head[0] - foot[0]) * i / 3 + (0, 16, -12, 0)[i], foot[1] + (head[1] - foot[1]) * i / 3 + (0, -22, 14, 0)[i]) for i in range(4)]
        # One upright split and one panel gap each, no holes.
        cuts = b.cutter(lambda: b.box("rubber", (30 - 80 * k, y + high * .5 - MID, 360), (15, high * .7, 200), 1, (0, 0, .1 - k * .12)))  # noqa: B023
        cuts += b.cutter(lambda: b.box("rubber", (-120 + 120 * k, y + high * .62 - MID, 340), (230, 14, 260), 1, (0, 0, .16 - k * .14)))  # noqa: B023
        panel(b, paint, rows, 58, 9, slip, tilt, bevel=7, rims=rims[k])
        for c in cuts:
            c.data.transform(Matrix.Translation(Vector(slip) + Vector((0, MID, 0))) @ Matrix.Rotation(tilt[0], 4, "X") @ Matrix.Rotation(tilt[2], 4, "Z"))
            m = b.parts[-1].modifiers.new("cut", "BOOLEAN")
            m.operation, m.object, m.solver = "DIFFERENCE", c, b.solver
        # Inside each slice its own block of dark slats, cut off where the slice ends.
        for i in range(4):
            b.box("rib", (slip[0] - 96 + i * 62, y + high * .5 + slip[1], slip[2] - 20), (17, high * (.92 - .08 * (i % 2)), 230 - 26 * abs(i - 1.5)), 3, (0, 0, tilt[2]))
    # What is left of the recording: one slit in three lengths, as far out of line as the slices.
    for x, y, z, high in ((-98, -540, 318, 150), (234, -112, 306, 92), (-50, 326, 330, 120)):
        b.box("seam", (x, y, z), (15, high, 16), 1, (0, 0, .06))
    # Two taut cables hold the lower slices; everything else hangs from the beam.
    for path in ([(-250, 770, 0), (-130, 470, -60)], [(330, 775, 0), (50, 460, -60)], [(-190, 220, -110), (70, -20, -120)], [(320, -200, -120), (10, -430, -100)]):
        b.tube("rubber", path, 12, 4, 1)
    hang(b, [(420, 800, 0), (600, 520, -60), (560, 160, -150), (330, -60, -170)], 17, ribbed=20)
    hang(b, [(-180, -640, -20), (-230, -790, -40), (-140, -880, -30)], 20, ribbed=20)
    b.torn((-140, -880, -30), (.5, -1, 0), 18)


def trace(b, plug):
    mount(b, .09)
    # Shards of the shell, burst outwards.
    panel(b, "bone", [(-470, -84, -20), (-330, -112, -8), (-190, -104, -26), (-60, -126, -10), (90, -118, -30), (230, -100, -22), (296, -84, -40)], 30, 6, (-128, 0, 36), (0, -.2, .07), bevel=5, cuts=b.cutter(lambda: b.box("rubber", (-300, -60, 250), (300, 16, 300), 1, (0, 0, .3))))
    panel(b, "bone", [(-300, 24, 118), (-200, 8, 110), (-40, 30, 124), (60, 12, 106), (180, 26, 116)], 30, 6, (150, 26, 30), (.04, .22, -.09), bevel=5)
    panel(b, "plate", [(-540, 6, 96), (-440, 18, 112), (-350, 2, 92)], 30, 4, (112, -34, 40), (0, .1, -.16), bevel=5)
    panel(b, "plate", [(-500, 138, 226), (-300, 128, 240), (-60, 142, 222), (150, 132, 234), (280, 150, 214)], 30, 5, (0, 0, -86), bevel=5)
    panel(b, "bone", [(214, 20, 150), (270, 4, 138), (318, 34, 120)], 26, 5, (84, 92, 10), (-.1, .3, -.24), bevel=5)
    panel(b, "bone", [(-130, -12, 14), (-70, -20, 9), (-20, -10, 16)], 24, 2, (26, 30, 150), (.2, .3, .3), bevel=4)
    panel(b, "plate", [(120, -40, -8), (170, -48, -14), (226, -36, -20)], 24, 2, (-40, 70, 132), (-.2, -.2, -.3), bevel=4)
    # Inside: slats like the leaves of a file, one pulled out.
    for i in range(7):
        x = -138 + i * 46
        k = (1 - (x / 262) ** 2) ** .5
        out = 70 if i == 4 else 0
        b.loft("rib" if i % 2 else "shell", [(MID - 330 * k, x, 20 + out, 11, 90 * k, 5), (MID - 180 * k, x, 26 + out, 13, 196 * k, 5), (MID + 150 * k, x, 14 + out, 13, 204 * k, 5), (MID + 310 * k, x, 0 + out, 11, 110 * k, 5)], 6, 3, axis="y", bevel=4)
    for x, y, high in ((-23, -210, 210), (-23, 20, 60), (23, -40, 120), (69, -260, 90)):
        b.box("seam", (x, y, 208 if x != 69 else 190), (15, high, 16), 1)
    neck(b, -540, 20)
    for path in ([(-280, 770, 0), (-360, 540, -20), (-330, 300, 0), (-240, 130, -20)], [(-200, 770, 30), (-120, 560, 20), (-60, 380, -20), (-20, 170, -30)], [(330, 770, 0), (400, 560, -20), (330, 330, -20), (200, 210, -10)]):
        hang(b, path)
    hang(b, [(440, 800, 0), (610, 480, -60), (560, 0, -130), (360, -330, -160), (60, -600, -80)], 17, ribbed=20)
    hang(b, [(-430, 800, -40), (-590, 520, -80), (-560, 200, -60), (-470, 60, 0)], 14, "rubber", 16)
    b.torn((-470, 60, 0), (.5, -1, .3), 14)


# Large shells in few facets lie up to 10 mm below the round master: the bake has to start further out.
CAGE = .016
MODELS = {"witness": witness, "trace": trace}
