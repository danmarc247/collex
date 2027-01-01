"""Pressed shell fallback for the lean rig. Mirrored limbs share a pivot and a die.
The two distances use the same cuts at the visor, knees, heels and insignia."""
from math import cos, sin, tau

from bench import at, begin, grid, lathe, plate, tube


def shell(rows, count, finish='shell'):
    # A flattened face, with a narrower back. Keep the elbow and knee gaps open.
    angles = [(i + .5) * tau / count for i in range(count)]
    grid(finish, [[(w * sin(a) * (1 + .09 * cos(a)), y, z + d * cos(a))
                   for a in angles] for y, w, d, z in rows])


def blade(points, depth, finish='shell'):
    grid(finish, [[(x, y, z) for x, y in points] for z in (-depth, depth)])


def cast(near):
    def joint(name):
        begin(('frame_' if near else 'small_') + name, suspended=True)

    n = 8 if near else 5
    joint('helm')
    # The lower edge kicks forward into a chin cup below the glass.
    profile = [(-173, 64, 83, 53), (-101, 127, 145, 32), (21, 157, 162, -11),
               (114, 132, 141, -22), (164, 75, 96, -33)]
    shell(profile if near else profile[::2], 10 if near else 7)
    if near:
        for sign in (-1, 1):
            with at(144 * sign, 9, -17):
                lathe('ink', [(-29, 34), (0, 57), (29, 37)], 7, 'x', (True, True))
            with at(85 * sign, -82, 137, rz=-sign * .25):
                blade([(-19, -62), (19, -54), (25, 59), (-22, 68)], 22)
    joint('visor')
    if near:
        for s in (-1, 1):
            with at(59 * s, 2, 11, rz=.12 * s):
                blade([(-49, -10), (49, -6), (49, 7), (-49, 10)], 22, 'lamp')
    else:
        with at(0, 2, 11):
            blade([(-108, -7), (0, -13), (108, -7), (108, 9), (-108, 9)], 22, 'lamp')

    joint('torso')
    rows = [(-215, 136, 129, -6), (-102, 202, 156, -16), (119, 222, 222, -5),
            (207, 142, 135, 0), (219, 87, 78, 0), (287, 72, 71, -9)]
    shell(rows if near else [rows[i] for i in (0, 2, 3, 5)], 7 if near else 6, 'ink')
    joint('breast')
    for s in (-1, 1):
        with at(105 * s, 0, 12, rz=-s * .18, scale=(s, 1, 1)):
            rib = [(-91, -87), (0, -105), (94, 29), (83, 112), (-88, 98)]
            if near:
                with at(z=-113):
                    plate('shell', rib, 226, 15, .55, back=True)
                with at(0, 26, 113):
                    blade([(-72, -21), (58, -39), (73, 33), (-64, 27)], 18, 'cover')
            else:
                blade(rib, 113)
    joint('pelvis')
    shell([(-112, 121, 106, 0), (66, 197, 138, -7), (114, 161, 98, 0)], n, 'ink')
    for name, length, low, wide, high, kick in [
        ('waist', 212, 125, 168, 146, -11), ('upperArm', 152, 49, 81, 57, -8),
        ('forearm', 178, 51, 84, 55, 13), ('thigh', 155, 62, 98, 84, -13),
        ('shin', 142, 53, 78, 68, 23)
    ]:
        joint(name)
        rows = [(-length, low, low, 0), (-.6*length, low+7, low+8, -4),
                (.45*length, wide, wide+6, kick), (length, high, high, 0)]
        shell(rows if near else [rows[0], rows[2], rows[3]], 7 if near else 5)
        if near and name in ('forearm', 'shin', 'waist'):
            with at(0, 14, wide+kick):
                blade([(-.35*wide, -106), (.35*wide, -106), (.6*wide, 76),
                       (0, 104), (-.6*wide, 76)], 17, 'cover')

    joint('boot')
    rows = [(0, 74, 139, 43), (29, 78, 149, 49), (72, 74, 129, 42), (145, 54, 72, -2)]
    shell(rows if near else [rows[0], rows[2], rows[3]], n, 'rubber')
    joint('enforcerPauldron')
    for s in (-1, 1):
        with at(s*231, 49, 0, rz=-s*.32):
            cap = [(-110, -42), (109, -55), (86, 52), (-86, 75)]
            if near:
                with at(z=-159):
                    plate('shell', cap, 318, 16, .6, back=True)
                for i in range(2):
                    with at(s*(68+i*36), -33-i*54, 0):
                        blade([(-51, -29), (49, -33), (54, 5), (30, 39), (-51, 32)], 152-i*19)
            else:
                blade(cap, 159)
    joint('hereticCrest')
    for j in range(-2 if near else -1, 3 if near else 2):
        with at(j*(58 if near else 97), 0, 0, rz=-j*(.15 if near else .24)):
            blade([(-19, -202), (18, -202), (24, 151-47*abs(j)), (-8, 245-72*abs(j))], 39)
    joint('runnerCowl')
    for j in ((-1, 0, 1) if near else (-1, 1)):
        with at(j*78, 0, 0, rz=-j*.18):
            blade([(-51, -153), (43, -116), (12, 228-46*abs(j))], 38, 'ink')
    joint('bossCrown')
    for s in (-1, 1):
        if near:
            tube('shell', [(s*294*sin(i*.27), 307*cos(i*.27), 0) for i in range(1, 12)], 19, 5)
            for i in range(4):
                a = s*(.34+.57*i)
                with at(294*sin(a), 307*cos(a), 0, rz=-a):
                    blade([(-17, -33), (19, -31), (6, 49)], 31)
        else:
            # Keep the halo open in the centre at distance.
            grid('shell', [[(s*r*sin(.24+i*.67), r*cos(.24+i*.67), z)
                            for r, z in ((266, -15), (315, 0), (266, 15))]
                           for i in range(5)])


cast(True)
cast(False)

# Four light guides and a short registration mark at each gap on the inventory turntable.
begin('suit_inlay')
for i in range(4):
    angle = i * tau / 4
    section = [(462, 0), (464, 4), (468, 4), (470, 0)]
    rows = []
    for j in range(15):
        a = angle + .049 + (tau / 4 - .098) * j / 14
        rows.append([(r*sin(a), y, r*cos(a)) for r, y in section])
    grid('lamp', rows)
    with at(466*sin(angle), 2, 466*cos(angle), ry=angle):
        blade([(-3, -2), (3, -2), (2, 2), (-2, 2)], 9, 'lamp')
