"""Lamp heads and the posts that carry them. A post is one metre high here and stretched to the height of its lamp."""
from math import cos, pi, sin, tau

from bench import *


def hood(w, y0, y1, depth, lamp_wear=.5, dead=2):
    """Flood lamp: a bent shell with cooling ribs over three tubes in a cage; one tube is dead behind cracked glass."""
    h = y1 - y0
    # Back shell, seen from above more than anything else.
    section = [(-.5, .10), (-.62, .42), (-.50, .80), (-.12, 1.0), (.34, .98), (.52, .86), (.52, .76), (.30, .84), (-.10, .86), (-.40, .70), (-.48, .40), (-.40, .10)]
    rows = []
    for k, (x, s) in enumerate(((-.5, .78), (-.44, 1), (-.02, 1), (.02, 1), (.44, 1), (.5, .78))):
        rows.append([(x * w, y0 + h * (.5 + (v - .5) * s), u * depth * s) for u, v in section])
    beam('shell', rows, wear=.7, chips=(1, 2, 3, 5))
    return h


def flood(name, w, y0, y1, depth, tubes, dead):
    begin(name)
    h = y1 - y0
    hood(w, y0, y1, depth)
    # Ribs on the back, unequal, one lost.
    n = 7
    for i in range(n):
        if i == 5:
            continue
        x = -w * .40 + w * .80 * i / (n - 1)
        high = 1.0
        p = [(-.50, .16), (-.74, .44), (-.62, .88), (-.16, 1.08), (.30, 1.03), (.30, .94), (-.5, .7)]
        rows = [[(x + s * 8, y0 + h * v, u * depth) for u, v in p] for s in (-1, 1)]
        grid('ink', rows)
    # Reflector and tubes behind the cage.
    z = depth * .30
    part('ink', [(-w * .46, y0 + h * .12, z - 40), (w * .46, y0 + h * .12, z - 40), (w * .46, y1 - h * .16, z - 24), (-w * .46, y1 - h * .16, z - 24)], [(0, 1, 2, 3)])
    for i in range(tubes):
        y = y0 + h * (.20 + .56 * (i + .5) / tubes)
        r = min(34, h * .2)
        if i == dead:
            tube('glass', [(-w * .42, y, z), (-w * .08, y, z)], r * .8, 6)
            tube('lamp', [(w * .16, y, z), (w * .42, y, z)], r, 6)
        else:
            tube('lamp', [(-w * .43, y, z), (w * .43, y, z)], r, 5)
        for s in (-1, 1):
            tube('ink', [(s * w * .44, y, z), (s * w * .49, y, z)], r * 1.35, 6)
    part('lamp', [(-w * .40, y0 + 6, z - 60), (w * .40, y0 + 6, z - 60), (w * .40, y0 + 6, z + 40), (-w * .40, y0 + 6, z + 40)], [(0, 1, 2, 3)])
    # Cage: a frame of flat bars, one bent outwards.
    zf = depth * .50
    for i in range(5):
        x = -w * .40 + w * .20 * i
        bow = 34 if i == 3 else 0
        tube('ink', [(x, y1 - h * .14, zf), (x + bow, y0 + h * .5, zf + 14 + bow), (x, y0 + h * .02, zf - 6)], 8, 4, (False, False))
    # Cheeks: discs with the hinge of the yoke.
    for s in (-1, 1):
        with at(s * w * .5, (y0 + y1) / 2, 0, ry=s * pi / 2):
            plate('cover', [(-depth * .40, -h * .44), (depth * .52, -h * .40), (depth * .58, h * .05), (depth * .22, h * .50), (-depth * .30, h * .46), (-depth * .52, 0)], 26, edge=9, wear=.6, most=0)
            bolt(0, 0, 26, 34, 20, 'bare', 8)
    # Yoke down to the post, and the cable that has come out of its clamp.
    for s in (-1, 1):
        hose([(s * 60, y0 - 20 if h > 250 else y0 - 4, -20), (s * w * .30, y0 - 16, -34), (s * w * .47, (y0 + y1) / 2 - 20, -10)], 15, 4, 2, 'ink')
    hose([(w * .30, y0 + h * .55, -depth * .58), (w * .43, y0 + h * .2, -depth * .62), (w * .22, y0 - 30, -depth * .40), (24, y0 + 6, -40)], 13, 4, 3, 'rubber')


flood('fixture_flood', 783, -309, 73, 300, 3, 0)
flood('fixture_sodium', 783, -71, 105, 300, 1, -1)

begin('pole_base')
# Three strands around a core, held by collars; the foot is a claw. Heights are shares of the lamp's height.
lathe('ink', [(0, 34), (1000, 26)], 6)
for k in range(3):
    a0 = tau * k / 3
    line = [((62 - 26 * t) * sin(a0 + 1.1 * t), 1000 * t, (62 - 26 * t) * cos(a0 + 1.1 * t)) for t in (0, .14, .3, .46, .62, .8, 1)]
    tube('shell' if k else 'rubber', line, lambda t: 25 - 9 * t if k else 13, 5)
for y, r in ((205, 74), (520, 66), (790, 56)):
    lathe('cover', [(y - 13, r * .86), (y - 9, r), (y + 7, r), (y + 12, r * .84)], 8, caps=(True, True))
    lathe('bare', [(y - 2, r * 1.05), (y + 1, r * 1.05)], 8, caps=(True, True))
for k in range(4):
    with at(ry=tau * k / 4 + pi / 4):
        beam('shell', [[(x, y, z) for x, z in ((-26, 30), (26, 30), (22, 118 - y * 1.2), (-22, 118 - y * 1.2))][::-1] for y in (0, 20, 48)], wear=.9, chips=(0, 1))
lathe('ink', [(0, 100), (14, 100), (24, 82), (30, 60)], 10)
