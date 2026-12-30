"""Lamps with a body of their own: the sign on legs, the dead-channel monitor, the hung tube, the alarm lamp, the fire drum."""
from math import cos, pi, sin, tau

from bench import *

begin('fixture_sign')
# A curved light box that has slipped on its two unequal legs; half of its strokes no longer burn.
for s, r in ((-1, 34), (1, 27)):
    x = 640 * s
    tube('ink', [(x + s * 40, 0, -20), (x + s * 14, 900, -10), (x, 1700, 0), (x - s * 6, 2700, -20)], r, 6, (False, True))
    with at(x + s * 38, 0, -20):
        beam('shell', [[(a * k, y, b * k) for a, b in ((-110, -150), (110, -150), (130, 60), (0, 170), (-130, 60))][::-1] for y, k in ((0, 1), (34, 1), (190, .5), (250, .42))], wear=.9)
    for y in (520, 1240):
        lathe_y = [(y, r * 1.5), (y + 46, r * 1.5)]
        with at(x + s * (40 - 26 * y / 900), 0, -14):
            lathe('cover', lathe_y, 6, caps=(True, True))
with at(0, 2330, 0, rz=.035):
    o = [(-760, -400), (690, -400), (760, -300), (760, 400), (-700, 400), (-760, 330)]
    beam('ink', [[(x * k, y * k, z) for x, y in o] for z, k in ((-150, .72), (-110, .92), (40, 1), (120, 1))], wear=.8)
    with at(z=112):
        plate('shell', [(-770, 250), (770, 250), (742, 410), (-710, 410)], 40, 9, .6, most=500)
        plate('gloss', [(-690, -360), (650, -360), (690, -290), (690, 236), (-690, 236)], 20, 8, .3, most=0)
    # The strokes: a bar and a stack that narrows, as before, with gaps and a fallen one.
    part('lamp', [(-372, -330, 138), (-250, -330, 138), (-250, 222, 138), (-372, 222, 138)], [(0, 1, 2, 3)])
    for i in range(7):
        w = 280 + 52 * i
        y = -330 + 78 * i
        a, b = 220 - w / 2, 220 + w / 2
        if i == 2:
            part('glass', [(a, y, 138), (b, y, 138), (b, y + 40, 138), (a, y + 40, 138)], [(0, 1, 2, 3)])
            continue
        if i == 5:
            b = 220 + 90
        with at(220, y, 138, rz=-.16 if i == 4 else 0):
            part('lamp', [(a - 220, 0, 0), (b - 220, 0, 0), (b - 220 + 14, 60, 0), (a - 234, 60, 0)], [(0, 1, 2, 3)])
    # Small seal column at the left, a brow above it all.
    for i in range(4):
        with at(-560, -250 + 130 * i, 132):
            box('cover' if i != 1 else 'mark', 120, 74, 24, 6, .4)
    rows = []
    # The brow is torn back in the middle, so the strokes show from above.
    for x, k, d in ((-860, .7, .7), (-780, 1, 1), (-470, 1.05, .5), (560, 1.05, .46), (780, 1, .8), (862, .62, .62)):
        rows.append([(x, 400 + v * 210 * k, u * (d if u > 0 else k)) for u, v in ((-190, 0), (330, -.14), (372, .06), (60, .8), (-150, .92))])
    beam('shell', rows[::-1], wear=.8, chips=(1, 2, 3))
    for x in (-500, 60, 480):
        with at(x, 380, -190):
            box('ink', 50, 220, 50, 6, .5)
hose([(-560, 1980, -120), (-420, 1420, -40), (60, 1130, 60), (420, 1500, -20), (600, 1900, -110)], 17, 5, 4)
torn([(620, 1960, -60), (700, 1640, 90), (690, 1290, 150)], 14, wires=2, steps=3, n=4)

begin('fixture_crt')
# A monitor without a face, held by a bent neck; its ribs show where the shell is gone.
beam('shell', [[(x * k, y, z * k) for x, z in ((-300, -240), (300, -240), (330, 80), (180, 270), (-210, 270), (-330, 60))][::-1] for y, k in ((0, 1), (60, 1), (170, .8), (260, .42))], wear=.8)
with at(20, 130, 226, rx=-.62):
    louvres(250, 110, 3, 14)
tube('ink', curve([(0, 220, -30), (26, 800, -90), (-10, 1400, -60), (0, 1960, 0)], 2), 58, 7, (False, False))
for i, y in enumerate((330, 520, 710, 900, 1090, 1280, 1470, 1660)):
    if i == 4:
        continue
    t = (y - 220) / 1740
    with at(26 * sin(pi * t), y, -30 - 66 * sin(pi * min(1, t * 1.15)), rx=.1 * cos(pi * t)):
        lathe('cover' if i % 3 else 'bare', [(-34, 74), (-20, 96), (28, 86), (36, 70)], 7, caps=(True, True))
hose([(120, 150, -190), (200, 700, -230), (90, 1300, -210), (150, 1950, -200)], 24, 5, 3)
torn([(-150, 1960, -160), (-230, 1640, -120), (-190, 1330, -10)], 20, wires=2, steps=3, n=4)
with at(0, 2190, 0, rz=-.05, rx=.05):
    o = [(-360, -240), (330, -240), (372, -170), (360, 240), (-330, 262), (-376, 190)]
    beam('ink', [[(x * k, y * k, z) for x, y in o] for z, k in ((-285, .42), (-250, .60), (-60, .80), (60, 1), (190, 1))], wear=.7)
    with at(z=186):
        # The hood round the glass, thicker above.
        for a, b, c, d in (((-352, 168), (352, 190), (352, 250), (-330, 264)), ((-346, -244), (330, -244), (330, -186), (-346, -176)), ((-376, -200), (-300, -190), (-300, 176), (-376, 190)), ((306, -196), (370, -170), (360, 210), (306, 196))):
            plate('shell', [a, b, c, d], 66 if a[1] > 0 else 44, 9, .7, most=0)
        part('gloss', [(-304, -190, 8), (310, -190, 8), (310, 190, 8), (-304, 180, 8)], [(0, 1, 2, 3)])
        # What is left of the picture: torn lines, a dead corner.
        for i, (y, a, b, h) in enumerate(((-160, -280, 60, 34), (-108, -280, 214, 44), (-46, -246, 290, 44), (16, -280, 290, 44), (78, -120, 290, 34), (128, -280, 180, 26))):
            part('lamp', [(a, y, 14), (b, y, 14), (b + (24 if i % 2 else -18), y + h, 14), (a, y + h, 14)], [(0, 1, 2, 3)])
    with at(-377, 20, -40, ry=-pi / 2):
        louvres(170, 260, 4, 18)
    for i in range(4):
        with at(0, 200, -220 + 62 * i, rx=-pi / 2):
            box('cover', 420 - 40 * (3 - i), 20, 44, 5, .5)

begin('fixture_tube')
# Hung on two wires: a gutter with torn end caps, one length of tube burning, one broken.
rows = [[(x, y * k + 6, z * k) for y, z in ((-10, -74), (34, -52), (52, 0), (34, 60), (-10, 88), (6, 40), (14, 0), (4, -40))] for x, k in ((-590, .9), (-560, 1), (560, 1), (590, .9))]
beam('ink', rows[::-1], wear=.7, chips=(1, 3, 4))
for s in (-1, 1):
    beam('shell', [[(x, y, z) for y, z in ((-36, -44), (30, -58), (50, 10), (24, 66), (-39, 40))] for x in ((s * 555, s * 651) if s > 0 else (-651, -555))][::-1], wear=.8)
    tube('ink', [(s * 520, 44, 0), (s * 536, 430, 0), (s * 520, 799, 0)], 4, 3, (False, False))
tube('lamp', [(-550, -8, 0), (170, -8, 0)], 25, 6)
tube('glass', [(300, -8, 0), (552, -8, 0)], 25, 6)
tube('lamp', [(516, -8, 0), (556, -8, 0)], 27, 6)
for x in (-260, 60, 380):
    with at(x, 46, 0, rx=-pi / 2):
        box('cover', 90, 130, 30, 6, .6)
hose([(420, 60, -20), (300, 110, -60), (80, 70, -80), (-300, 130, -40), (-520, 320, 0)], 9, 4, 3)

begin('fixture_emergency')
lathe('ink', [(-105, 116), (-88, 136), (-66, 136), (-52, 104)], 10, caps=(False, True))
lathe('lamp', [(-52, 78), (70, 74), (96, 50)], 8, caps=(False, True))
for k in range(6):
    if k == 2:
        continue
    a = tau * k / 6 + .2
    tube('shell', [(112 * sin(a), -66, 112 * cos(a)), (122 * sin(a), 10, 122 * cos(a)), (96 * sin(a), 100, 96 * cos(a)), (40 * sin(a), 140, 40 * cos(a))], 11, 4, (False, False))
lathe('cover', [(12, 128), (30, 128)], 10, caps=(True, True))
lathe('shell', [(108, 74), (126, 84), (152, 56), (170, 20)], 8, caps=(True, True))
hose([(-100, -76, -60), (-128, -20, -110), (-70, 80, -118), (-10, 146, -50)], 12, 4, 2)

begin('fixture_barrel_fire')
# A pressure drum cut open on top; the flames stay the old cards.
rows = []
for y, r, bent in ((0, 270, 0), (40, 284, 0), (60, 268, 0), (300, 262, 14), (330, 288, 10), (356, 262, 14), (600, 262, 20), (628, 286, 8), (654, 260, 14), (800, 268, 26)):
    rows.append([((r - bent * max(0, sin(3 * a + y * .01))) * sin(a), y, (r - bent * max(0, sin(3 * a + y * .01))) * cos(a)) for a in [tau * i / 14 for i in range(14)]])
grid('shell', rows, caps=(False, False))
# Torn rim, bent outwards tongue by tongue.
for i in range(14):
    if i in (3, 9):
        continue
    a, b = tau * i / 14, tau * (i + 1) / 14
    h = 60 + 90 * chance(i, 5)
    lean = 268 + 24 * chance(i, 6)
    part('bare' if i % 4 == 0 else 'shell', [(262 * sin(a), 796, 262 * cos(a)), (262 * sin(b), 796, 262 * cos(b)), (lean * sin(b - .1), 796 + h, lean * cos(b - .1)), (lean * sin(a + .12), 796 + h * .8, lean * cos(a + .12))], [(0, 1, 2, 3), (3, 2, 1, 0)])
lathe('ink', [(700, 40), (700, 250)][::-1], 10, caps=(False, False))
# Air holes with the glow behind them.
for i in range(7):
    a = tau * i / 7 + .2
    with at(ry=a):
        with at(0, 180 + 20 * (i % 3), 266):
            w, h = 62, 96
            part('lamp', [(-w / 2, -h / 2, 5), (w / 2, -h / 2 + 12, 5), (w / 2 - 8, h / 2, 5), (-w / 2 + 6, h / 2 - 10, 5)], [(0, 1, 2, 3)])
for k in range(3):
    with at(ry=tau * k / 3 + .7):
        with at(0, 468, 262):
            box('cover', 170, 180, 34, 10, .8)
        bolt(-60, 520, 278, 12, 10, n=5)
