"""The weapon rack of the outpost and the rim of the inspection pad. The five bays between x -1.08 and 1.08 m stay free."""
from math import cos, pi, sin, tau

from bench import *

begin('rack_frame')
for s in (-1, 1):
    # Posts: a bowed spine with scales outside and a guide rail inside, not alike.
    o = [(-62, -120), (62, -120), (80, 20), (40, 112), (-40, 112), (-80, 20)]
    beam('shell', [[(s * (1141 - 0) + u * k, y, v * k) for u, v in o][::-1] for y, k in ((39, 1), (330, 1), (380, .8), (1500, .74), (1980, .9), (2076, .7))], wear=.7)
    for i in range(4 if s < 0 else 3):
        with at(s * 1141, 420 + 400 * i, 84, rx=-.05):
            plate('cover' if i % 2 else 'shell', [(78, 0), (70, 385), (-70, 385), (-78, 26)], 46, 11, .7, bend=lambda x, y: 20 * (1 - (x / 78) ** 2), most=130)
            bolt(0, 330, 62, 15, 10)
    tube('bare', [(s * 1062, 250, 60), (s * 1056, 1100, 72), (s * 1062, 1960, 60)], 17, 6)
    hose([(s * 1196, 60, -60), (s * 1214, 700, -40), (s * 1190, 1400, -70), (s * 1120, 1990, -80)], 22, 5, 3, 'rubber')
torn([(1130, 1960, 120), (1160, 1800, 160), (1120, 1650, 150)], 14, wires=3, steps=2, n=4)
# Lower and upper beam, the lower one with a cradle per weapon.
beam('shell', [[(x, 241 + v * 57 * k, z * k) for v, z in ((-1, -120), (-1, 90), (-.4, 135), (.5, 120), (1, 60), (1, -120))] for x, k in ((-1090, .9), (-620, 1), (580, 1), (1090, .9))], wear=.8, chips=(1, 2, 3, 4))
beam('ink', [[(x, 2010 + v * 60 * k, z * k) for v, z in ((-1, -120), (-1, 80), (0, 135), (1, 100), (1, -120))] for x, k in ((-1120, .8), (-960, 1), (300, 1), (1120, .84))], wear=.7, chips=(1, 2, 3))
for i in range(5):
    x = (i - 2) * 440
    for s in (-1, 1):
        # Padded jaws that hold the butt; one has lost its pad.
        with at(x + s * 122, 300, 50, rz=-s * .22):
            beam('rubber' if (i, s) != (3, 1) else 'bare', [[(u * k, y, v * k) for u, v in ((-20, -92), (20, -92), (24, 40), (0, 96), (-24, 40))][::-1] for y, k in ((-40, 1), (90, .9), (124, .55))], wear=.4)
    with at(x, 1960, 60):
        beam('bare', [[(u, v, z) for u, v in ((-34, -30), (34, -30), (20, 34), (-20, 34))] for z in (-20, 40)], wear=.2)

begin('rack_base')
beam('shell', [[(x * k, y, z * k) for x, z in ((-1244, -264), (1244, -264), (1244, 90), (1080, 250), (-1000, 250), (-1244, 130))][::-1] for y, k in ((0, 1), (76, 1), (122, .97), (146, .93))], wear=.85)
part('ink', [(-1108, 146, -150), (1108, 146, -150), (1108, 1950, -150), (-1108, 1950, -150)], [(0, 1, 2, 3)])
# Back wall: a padded slab per bay, bowed, each a little different, and one that shows the wiring.
for i in range(5):
    x = (i - 2) * 440
    if i == 3:
        for j in range(5):
            hose([(x - 130 + 62 * j, 160, -124), (x - 150 + 70 * j, 700, -112 + 8 * (j % 2)), (x - 110 + 52 * j, 1300, -118), (x - 130 + 60 * j, 1930, -124)], 17 - 2 * (j % 3), 4, 3, 'rubber' if j != 2 else 'bare')
        for y in (420, 980, 1500):
            with at(x, y, -112):
                box('cover', 400, 64, 50, 9, .6)
        continue
    top = 1920 - 40 * (i % 2)
    for a, b, k in ((160, 760 + 90 * (i % 2), 0), (780 + 90 * (i % 2), 1360, 1), (1380, top, 0)):
        with at(x, 0, -150):
            plate('cover' if (i + k) % 2 else 'shell', [(206, a), (206, b - 30), (170, b), (-206, b), (-206, a + 34), (-176, a)], 44, 11, .5, bend=lambda u, v: 14 * (1 - (u / 206) ** 2), most=0, sunk=9 if k else 0)
# Canopy with its light gutter and torn front lip.
beam('ink', [[(x, 2076 + v * 54 * k, z) for v, z in ((-1, -150), (-1, 250), (-.5, 326), (.3, 334), (1, 210), (1, -150))] for x, k in ((-1190, .7), (-1040, 1), (700, 1), (1190, .8))], wear=.7, chips=(1, 2, 3, 4))
for i in range(6):
    w = 330 if i != 4 else 210
    with at(-960 + 386 * i, 2064, 326, rx=-.12, rz=.04 if i == 4 else 0):
        plate('shell' if i % 2 else 'cover', [(w / 2, -44), (w / 2, 40), (-w / 2, 40), (-w / 2 + 24, -44)], 10, 5, .8, most=0)

begin('rack_bezel')
# The rim of the pad: twelve scales in a ring that lap over one another, each with a tooth to the middle.
n = 12
for i in range(n):
    a = tau * i / n
    b = tau * (i + 1.06) / n
    steps = 4
    rows = []
    wide = 1243 if i % 3 else 1228
    for k in range(steps + 1):
        t = a + (b - a) * k / steps
        lift = 6 - 6 * k / steps
        rows.append([(r * sin(t), y + (lift if y > -10 else 0), r * cos(t)) for r, y in ((wide, -15), (wide - 12, 8), (1196, 16), (1130, 12), (1108, -4))])
    beam('shell' if i % 2 else 'cover', [r[::-1] for r in rows], wear=.6, chips=(2, 3))
    if i % 2:
        with at(ry=(a + b) / 2):
            with at(0, 14, 1160, rx=-pi / 2):
                bolt(0, 0, 0, 16, 6, n=6)
