"""Two shells that hang from the ceiling of the Sanctuary and the Outposts, where a recorded person was: nobody is inside.

`witness`: a blank closed shell whose recording slipped, so it hangs in shifted slices. `trace`: the same shell burst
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


def panel(b, paint, rows, thick, n=5, move=(0, 0, 0), turn=(0, 0, 0), grow=1.0, cuts=(), bevel=0.0):
    """A shard of the shell. rows: (height, first and last angle in degrees; 0 is the front, 90 the right side).
    Both versions run through the same rows, so the broken outline is the same."""
    between = 7 if b.hi else 1
    lines = [tuple(u + (v - u) * k / between for u, v in zip(p, q)) for p, q in zip(rows, rows[1:]) for k in range(between)] + [rows[-1]]
    m = n * (6 if b.hi else 1)
    bm, loops = bmesh.new(), []
    middle = Vector(move) + Vector((0, MID, 0))
    spin = Matrix.Rotation(turn[1], 3, "Y") @ Matrix.Rotation(turn[0], 3, "X") @ Matrix.Rotation(turn[2], 3, "Z")
    for y, a0, a1 in lines:
        rx, rz, lean = girth(y)
        ring = []
        for d in (0, thick):
            line = []
            for i in range(m + 1):
                a = (a0 + (a1 - a0) * i / m) * pi / 180
                p = Vector((max(4, rx * grow - d) * sin(a), y - MID, max(4, rz * grow - d) * cos(a) + lean))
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
    # Slices from below: height, height of the slice, how far it slipped to the side and to the front.
    slices = [(-566, 262, 0, 0), (-294, 40, 96, 22), (-246, 58, -30, 6), (-180, 176, 0, 0), (4, 34, -88, 16), (46, 262, 14, 0)]
    for k, (y, high, dx, dz) in enumerate(slices):
        steps = 4 if high > 100 else 1
        rows = [(y + high * i / steps, -180, 180) for i in range(steps + 1)]
        if k == 0:  # the lower rim is bitten off on one side, so one looks into the dark inside
            rows = [(row[0], *bite) for row, bite in zip(rows, ((96, 372), (74, 384), (88, 402), (70, 418), (84, 424)))]
        if k == 5:
            rows = [(row[0], *bite) for row, bite in zip(rows, ((-180, 180), (-180, 180), (-178, 150), (-196, 124), (-184, 112)))]
        cuts = []
        if high > 100:
            cuts = b.cutter(lambda: b.box("rubber", (dx - 90, y + high * .62, 330), (190, 15, 260), 1, (0, 0, .22 - k * .1)))  # noqa: B023
            cuts += b.cutter(lambda: b.box("rubber", (dx + 40, y + high * .5, 360), (13, high * .8, 200), 1, (0, 0, .08)))  # noqa: B023
        panel(b, "bone" if high > 100 or k == 2 else "plate", rows, 30 if high > 100 else 150, 14, (dx, 0, dz), grow=1 - .02 * (k == 2), cuts=cuts, bevel=5)
    # The dark core shows in the gaps.
    b.loft("rib", [(-530, 0, 40, 60, 90, 2.2), (-380, 0, 36, 150, 220, 2.2), (-60, 0, 24, 196, 276, 2.2), (160, 0, 14, 176, 232, 2.2), (270, 0, 4, 60, 90, 2.2)], 10, 6, axis="y")
    # What is left of the recording: one slit, torn in three, out of line like the slices.
    for x, y, high in ((92, -274, 34), (-34, -217, 50), (4, -112, 120)):
        rx, rz, lean = girth(y)
        slipped = 24 if x == 92 else 6 if x < 0 else 0
        b.box("seam", (x, y, rz + lean + slipped - 1), (13, high, 14), 1)
    neck(b, -560)
    for path in ([(-250, 770, 0), (-300, 560, -60), (-170, 380, -90), (-90, 280, -40)], [(-190, 770, 40), (-150, 560, 60), (-60, 420, 20), (-30, 300, 10)], [(330, 775, 0), (330, 560, -40), (190, 400, -60), (80, 290, -30)]):
        hang(b, path)
    hang(b, [(420, 800, 0), (590, 520, -40), (560, 60, -90), (380, -380, -120), (120, -700, -40)], 17, ribbed=20)
    hang(b, [(-420, 800, -30), (-600, 460, -110), (-520, -40, -190), (-330, -240, -210)], 14, "rubber", 16)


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


MODELS = {"witness": witness, "trace": trace}
