"""A low projector well: a broken ring of heavy plates around a sunken lens. For rows of machines (machine_row.py)."""
from math import cos, pi, sin, tau

from mathutils import Euler, Matrix, Vector


def turned(o, a, at=(0, 0, 0)):
    """Turns a part that was built towards the front around the upright axis."""
    o.matrix_world = Matrix.Translation(at) @ Euler((0, 0, a)).to_matrix().to_4x4() @ o.matrix_world
    return o


def dais(b, r, h, n, gone, light, lens=.34):
    """r: radius of the foot, h: height, n: plates in the ring, gone: the plate that is missing, light: colour of the slit."""
    k = r / 1.05
    ring = lambda rad, z, m=n, off=0.0: [(rad * cos(tau * (i + off) / m - pi / 2), rad * sin(tau * (i + off) / m - pi / 2), z) for i in range(m)]
    # A dark core with a well in it, on a foot that is wider on one side.
    b.loft([[(x * (1.03 if y < 0 else .95), y, z) for x, y, z in ring(r * .93, z0)] for z0 in (0, h * .12)], "ink", .01, caps=(False, True))
    b.drum([(h * .1, r * .66), (h * .84, r * .60), (h * .84, r * lens * 1.35), (h * .60, r * lens * 1.05)], "ink", n=16, bevel=.006)
    b.drum([(h * .58, r * lens * .98), (h * .66, r * lens * .80), (h * .70, r * lens * .30)], "gloss", n=14, bevel=0)
    half = pi / n
    for i in range(n):
        a = tau * i / n
        if i == gone:
            # The bay behind the missing plate: hoses, a cut bundle, small gear.
            for j in range(3):
                x = (.10 * j - .10) * k
                turned(b.tube([(x, -r * .60, h * .78), (x * 1.7, -r * .86, h * .66), (x * .4 + .05 * k, -r * .84, h * .3), (x * 2.1, -r * .97, .03)], (.034 - .007 * j) * k, "rubber", 4, 5, 12), a)
            if b.hi:
                turn = Euler((0, 0, a)).to_matrix()
                b.greebles(r * .42, h * .6, 6, 4, .004, .04, lambda x, y, z: turn @ Vector((x, -r * .62 - z, h * .46 + y)))
                b.strands(turn @ Vector((.12 * k, -r * .84, h * .3)), turn @ Vector((.3, -1, -.3)), 9, .010 * k)
            continue
        high = h * b.rnd.uniform(.80, 1.0) if i not in (1, n - 2) else h
        out = r * (1 if i % 3 else .95)
        # One plate has broken off halfway, its neighbour leans away from the ring.
        if i == (gone + n - 2) % n:
            high = h * .56
        wide = sin(half) * out * .93
        slip = b.rnd.uniform(-.05, .05)
        rows = []
        for y, z, w in ((-out, 0, 1), (-out, h * .20, 1), (-out * .90, h * .34, .95), (-out * .82, high * .80, .86), (-out * .76, high, .74), (-out * .58, high, .60), (-out * .52, high * .84, .56)):
            rows.append((y, z, wide * w))
        # A folded plate: its profile runs from the foot over the brow into the well.
        under = [(y + .05 * k, z - .055 * k) for y, z, w in rows]
        face = [[(-w * (1 if s else 1), y, z), (w, y, z), (w * .96, yy, max(zz, 0)), (-w * .96, yy, max(zz, 0))] for (y, z, w), (yy, zz), s in zip(rows, under, range(9))]
        o = b.loft(face, ("hull", "second", "hull")[i % 3], .010 * k)
        if i == (gone + 2) % n:
            o.matrix_world = Matrix.Translation((0, -out, 0)) @ Euler((.13, 0, .10)).to_matrix().to_4x4() @ Matrix.Translation((0, out, 0))
        turned(o, a + slip)
        if b.hi and high > h * .6:
            o = b.scale(wide * 1.1, h * .30, .02 * k, "second" if i % 3 != 1 else "metal", (0, -out * .885, h * .40), (-.22, 0, 0), thick=.02, lip=.004, bevel=.003)
            turned(o, a + slip)
            for s in (-1, 1):
                b.bolt(Euler((0, 0, a + slip)).to_matrix() @ Vector((s * wide * .72, -out * 1.0, h * .13)), .020 * k, (pi / 2, 0, a + slip))
        if i % 3 == 1:
            # Clamp over the brow.
            turned(b.loft([[(-.035 * k + x, y, z) for x in (0,)] + [(.035 * k, y, z), (.030 * k, y + .05 * k, z - .05 * k), (-.030 * k, y + .05 * k, z - .05 * k)] for y, z in ((-out * .93, h * .30), (-out * .87, high * .86), (-out * .72, high * 1.0 - .004), (-out * .50, high * .92))], "metal", .005 * k), a + slip + half * .8)
    # The slit around the well is lit on one side only and stutters before it dies.
    for i, (a0, a1, on) in enumerate(((-1.25, -.35, 1), (-.26, .42, 1), (.52, .66, 1), (.80, .88, 1), (1.05, 1.9, 0), (2.1, 3.2, 0))):
        m = 5 if not b.hi else 14
        rad = r * lens * 1.36
        rows = [[(q * sin(a), -q * cos(a), z) for q, z in ((rad, h * .846), (rad + .030 * k, h * .846), (rad + .030 * k, h * .862), (rad, h * .862))] for a in (a0 + (a1 - a0) * j / m for j in range(m + 1))]
        b.loft(rows, light if on else "ink", 0)
    # Three arms of unequal length hold what the well throws up.
    for i, (a, reach) in enumerate(((.55, .74), (2.5, .88), (4.4, .52))):
        turned(b.loft([[(x * w, y, z) for x, y, z in ((-.035 * k, y0, z0), (.035 * k, y0, z0), (.03 * k, y0 - .035 * k, z0 - .045 * k), (-.03 * k, y0 - .035 * k, z0 - .045 * k))] for y0, z0, w in ((-r * .58, h * .88, 1.5), (-r * .52, h * 1.0 - .002, 1.3), (-r * (.58 - .22 * reach), h * (.92 + .07 * reach), .9), (-r * (.56 - .30 * reach), h * .80, .5))], "metal" if i else "forged", .004 * k), a)
