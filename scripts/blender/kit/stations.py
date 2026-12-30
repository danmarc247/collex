"""The exit lift and the gate of a Zone."""
from math import cos, pi, sin, tau

from bench import *


def ring(finish, r, y, w, h, n, a0=0.0, a1=tau):
    """A flat band on the floor, sloped on both sides, open below."""
    rows = []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        rows.append([((r + u) * sin(a), y + v, (r + u) * cos(a)) for u, v in ((w / 2, 0), (w * .34, h), (-w * .34, h), (-w / 2, 0))])
    grid(finish, [r_[::-1] for r_ in rows], closed=False)


def rib(side, end, height, broken=False):
    """One of the four horns round the lift: a curved spine, scales on its back, tendons inside."""
    x, z = 1326 * side, 1326 * end
    path = [(x, 90, z), (x * 1.045, 700, z * 1.045), (x * 1.05, 1500, z * 1.05), (x * .99, 2350, z * .99), (x * .82, 2960, z * .82), (x * .6, 3230, z * .6)]
    line = curve(path, 3)
    if broken:
        line = line[:11]
    out = Vector((side, 0, end)).normalized()
    across = Vector((-end, 0, side)).normalized()
    last = 15

    def size(i):
        t = i / last
        return 158 * (1 - .60 * t), 128 * (1 - .58 * t)
    rows = []
    for i, p in enumerate(line):
        d = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        back = (out - d * out.dot(d)).normalized()
        w, k = size(i)
        rows.append([p + across * u * w + back * v * k for u, v in ((-.5, -.9), (.5, -.9), (.9, .1), (.45, .8), (-.45, .8), (-.9, .1))])
    grid('ink', rows[::2] if len(rows) % 2 else [*rows[::2], rows[-1]])
    # Scales: each one starts under the one above it.
    for i in range(1, len(line) - 1, 2):
        p, q = line[i], line[min(i + 2, len(line) - 1)]
        d = (q - p).normalized()
        back = (out - d * out.dot(d)).normalized()
        w, k = size(i)
        reach = 1.18 if (i // 2) % 2 else 1.05
        low, high = p - d * 34 + back * 30, q + d * 26 - back * 4
        a = [low + across * u * w * reach + back * v * k for u, v in ((-1.14, -.3), (-.6, .98), (.6, .98), (1.14, -.3))]
        b = [high + across * u * w * .96 + back * v * k for u, v in ((-1.0, -.1), (-.52, .88), (.52, .88), (1.0, -.1))]
        thick = [v - back * 20 + (p - v) * .05 for v in a]
        sheet = [*a, *b, *thick]
        f = [(j, j + 1, j + 5, j + 4) for j in range(3)] + [(j + 1, j, j + 8, j + 9) for j in range(3)]
        u, v, s = sheet[1] - sheet[0], sheet[5] - sheet[0], 1
        if u.cross(v).dot(back) < 0:
            f = [t[::-1] for t in f]
        part('shell' if i % 4 == 1 else 'cover', sheet, f)
        # The lower lip of a scale is where boots and crates hit it.
        lip = [v + back * 2.5 for v in a] + [v.lerp(w_, .07) + back * 2.5 for v, w_ in zip(a, b)]
        g = [(j, j + 1, j + 5, j + 4) for j in range(3) if chance(side, end, i, j) < .5]
        if u.cross(v).dot(back) < 0:
            g = [t[::-1] for t in g]
        if g:
            _strip('bare', lip, g)
    inner = [p - out * 158 * (1 - .5 * i / last) for i, p in enumerate(line)]
    tube('bare', inner[1:-1:3], 19, 3, (False, False))
    return line, out, across


def _strip(finish, verts, faces):
    used = sorted({i for f in faces for i in f})
    k = {i: n for n, i in enumerate(used)}
    part(finish, [verts[i] for i in used], [tuple(k[i] for i in f) for f in faces])


begin('station_exit')
# Sunken deck: a chamfered frame in four overlapping corners around a round pit with radial treads.
deck = [(1557, -1290), (1557, 1290), (1290, 1557), (-1290, 1557), (-1557, 1290), (-1557, -1290), (-1290, -1557), (1290, -1557)]
with at(rx=-pi / 2):
    plate('ink', deck, 62, edge=26, wear=.5, most=640)
for k in range(4):
    with at(ry=k * pi / 2 + pi / 4):
        with at(z=1545, y=60, rx=-pi / 2):
            plate('shell', [(-420, -60), (-250, -330), (250, -330), (420, -60), (300, 215), (-300, 215)], 40, edge=12, wear=.6, most=0)
        with at(z=1545, y=100, rx=-pi / 2):
            plate('cover', [(-190, -20), (190, -20), (262, 50), (205, 170), (-205, 170), (-262, 50)], 30, edge=9, wear=.45, most=0, sunk=9)
        for s in (-1, 1):
            bolt_at = (s * 318, 100, 1560)
            with at(*bolt_at, rx=-pi / 2):
                bolt(0, 0, 0, 24, 16, n=5)
    # Flat flank between two corners, one of them torn open.
    with at(ry=k * pi / 2):
        if k != 1:
            with at(z=1250, y=62, rx=-pi / 2):
                plate('cover' if k % 2 else 'shell', [(-1000, -285), (1000, -285), (820, -110), (440, 10), (-440, 10), (-820, -110)], 30, edge=10, wear=.5, most=700)
            with at(z=1420, y=93, rx=-pi / 2):
                louvres(560, 120, 3, 15, 'ink', 'rubber')
        else:
            for j in range(3):
                hose([(-430 + j * 60, 70, 1270 + 40 * j), (-150, 92 - 8 * j, 1330 + 45 * j), (160 + 20 * j, 78, 1290 + 60 * j), (440, 72, 1330 + 30 * j)], 28 - 3 * j, 4, 1, 'rubber')
# The pit.
ring('shell', 1236, 62, 150, 58, 22)
for k in range(15):
    a = tau * k / 15
    if k in (3, 4):
        continue
    with at(ry=a):
        w0, w1 = 164, 82
        lift = 6 * (k % 3)
        verts = [(-w0, 92 + lift, 1062), (w0, 92 + lift, 1062), (w1, 104 + lift, 520), (-w1, 104 + lift, 520), (-w0, 60, 1062), (w0, 60, 1062), (w1, 60, 520), (-w1, 60, 520)]
        part('ink' if k % 2 else 'cover', verts, [(0, 1, 2, 3), (5, 6, 2, 1), (7, 4, 0, 3)])
lathe('ink', [(60, 520), (116, 500), (126, 440), (92, 370), (84, 170), (122, 60)], 10)
for k in range(5):
    with at(ry=tau * k / 5 + .3):
        with at(y=92, z=290, rx=-pi / 2):
            plate('bare' if k == 2 else 'shell', [(-120, -84), (120, -84), (74, 96), (-74, 96)], 26, edge=8, wear=.3, most=0)
# The lit rings stay where they were: 1119 and 734 round the middle, 156 above the floor.
ring('lift', 1119, 126, 64, 60, 28)
for j in range(4):
    a = j * pi / 2 + .18
    ring('lift', 734, 140, 34, 34, 7, a, a + 1.21)
for side, end in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
    torn_off = (side, end) == (1, 1)
    line, out, across = rib(side, end, 3230, torn_off)
    foot = line[0]
    # Knuckle at the foot, and hoses that grow from the deck into the spine.
    yaw = __import__('math').atan2(side, end)
    with at(foot.x, 60, foot.z, ry=yaw):
        beam('shell', [[(x * k, y, z * k + s) for x, z in ((-210, -150), (210, -150), (235, 40), (120, 150), (-120, 150), (-235, 40))][::-1] for k, y, s in ((1, 0, 0), (1, 90, 0), (.74, 250, 10), (.6, 300, 10))], wear=.6)
        for s in (-1, 1) if side != end else (1,):
            hose([(s * 250, 20, -160), (s * 250, 220, -130), (s * 150, 420, -40), (s * 95, 660, 30)], 36, 4, 1, 'rubber')
        bolt(0, 150, 128, 40, 26, 'bare', 6)
    if torn_off:
        tip = line[-1]
        for j in range(2):
            torn([tip - Vector((0, 60, 0)), tip + Vector((-40 * j, 130, -60)), tip + Vector((-190 - 50 * j, 60 - 140 * j, -40 + 90 * j)), tip + Vector((-230 - 40 * j, -180 - 160 * j, 90 * j))], 22 - 3 * j, wires=1, steps=2, n=4)
    else:
        tip = line[-1]
        with at(tip.x, tip.y - 24, tip.z, ry=yaw):
            lathe('ink', [(-60, 46), (-20, 62), (40, 40)], 7)
