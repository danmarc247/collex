"""Floor devices drawn from the kit: the field map bench of a wrecked control desk (`table`), the map projector of
Outpost-04, the light under the tall arches and the turning beacon of the gate console.
The larger devices of Sectors II and III have baked maps: assets-src/machines/devices_*.py."""
from math import cos, pi, sin, tau

import paints
from bench import *
from forms import lit, lump, pair, rod

paints.PAINTS['violet'] = ('Diode', 0xb088ff, 1.52, .23, .1)

TOP = [(700, -300), (636, -150), (668, -40), (540, 60), (600, 170), (700, 240), (700, 395), (-640, 395), (-700, 330), (-700, -330), (-600, -405), (470, -405), (520, -372), (610, -405)]


def table(v, far):
    # Half of the old desk still stands, the other end hangs on a welded trestle.
    lump('cover', -470, 4, -10, 370, 690, 640, far, sunk=14, cut=.16)
    lump('ink', -470, 4, 0, 420, 80, 700, far, cut=.3)
    if not far:
        with at(-470, 470, 318):
            louvres(230, 170, 4, 20, missing=(1,))
        # A drawer slot stands empty, its rail bent out.
        with at(-470, 230, 312):
            box('ink', 270, 160, 20, 5, .4)
        rod('bare', [(-580, 200, 318), (-560, 196, 380), (-440, 180, 392)], 9, far, 4, 2)
        with at(-664, 420, 0, ry=-pi / 2):
            plate('shell', [(250, -290), (270, 210), (120, 270), (-260, 250), (-220, -290)], 26, 9, .8, most=0)
    for s in (-1, 1):
        rod('shell', [(330, 21, 330 * s), (470, 380, 60 * s), (560, 740, -180 * s)], 27, far, 6, 2)
    rod('bare', [(250, 300, 236), (560, 330, -190)], 15, far, 5, 2)
    if not far:
        for s in (-1, 1):
            with at(330, 4, 330 * s):
                beam('ink', [[(x * k, y, z * k) for x, z in ((-70, -46), (60, -52), (74, 40), (-60, 52))][::-1] for y, k in ((0, 1), (24, .8))], wear=.7)
    # The desk top lies tilted, one corner broken away.
    with at(0, 742, 0, rx=-pi / 2, ry=0):
        if far:
            part('shell', [(x, y, 46) for x, y in TOP], [tuple(range(len(TOP)))])
        else:
            plate('shell', TOP, 52, 13, .85, most=0)
            for x, y in ((620, 330), (-630, 330), (-630, -330), (430, -350)):
                bolt(x, y, 52, 15, 9)
        # The map pane, sunk into a dark tray and cracked; its lines still burn in places.
        with at(-120, 30, 48):
            if far:
                part('ink', [(-470, -290, 6), (470, -290, 6), (470, 290, 6), (-470, 290, 6)], [(0, 1, 2, 3)])
            else:
                plate('ink', [(480, -250), (480, 300), (-440, 300), (-480, 260), (-480, -300), (430, -300)], 26, 8, .5, most=0, sunk=12)
                cracked(880, 540, 11 + v, gone=2, finish='gloss', z=17, cells=11)
            # Height lines of a floor plan, broken off at the crack.
            for i, (r, a, b) in enumerate(((70, .3, 5.2), (128, 1.0, 4.3), (190, 1.5, 3.9), (244, 1.9, 3.3))[:2 if far else 4]):
                n = 3 if far else 7
                p = [(-150 + 1.35 * r * cos(a + (b - a) * k / n) * (1 + .10 * sin(3 * k + i)), 10 + r * sin(a + (b - a) * k / n)) for k in range(n + 1)]
                for (x0, y0), (x1, y1) in zip(p, p[1:]):
                    q = Vector((y0 - y1, x1 - x0)).normalized() * (9 if far else 5)
                    part('signal', [(x0 - q.x, y0 - q.y, 21), (x1 - q.x, y1 - q.y, 21), (x1 + q.x, y1 + q.y, 21), (x0 + q.x, y0 + q.y, 21)], [(0, 1, 2, 3)])
            if not far:
                lit('signal', 210, -190, 330, -178, 21)
                lit('signal', 246, -160, 256, -90, 21)
                lit('danger', 300, 60, 330, 90, 21)
    # The old key panel stands up at the back, burnt out on the right.
    with at(-60, 786, -320, rx=-.42):
        lump('ink', -60, 0, 0, 1020, 150, 90, far, sunk=0, cut=.2)
        if not far:
            for i in range(9):
                if i in (5, 7, 8):
                    continue
                with at(-480 + 96 * i, 82 + (i % 2) * 8, 46):
                    box('rubber' if i % 4 else 'bare', 62, 44, 24, 6, .3)
            lit('signal', -520, 28, -330, 38, 47)
            lit('signal', -310, 28, -290, 38, 47)
    if v:
        # A screen on a bent neck: its right half is dead.
        rod('bare', [(120, 780, -320), (190, 900, -350), (90, 1010, -300)], 26, far, 6, 3)
        with at(50, 1130, -230, rx=-.16, rz=.07):
            lump('shell', 0, -168, -40, 590, 340, 130, far, cut=.10, sunk=0)
            lit('gloss', -260, -136, 262, 140, 27)
            for i in range(2 if far else 6):
                y = -108 + (110 if far else 38) * i
                lit('signal', -232, y, (-20, 40, -90, 10, -140, 90)[i], y + (50 if far else 14), 29)
            if not far:
                plate('cover', [(300, 120), (270, 186), (-310, 170), (-300, 130)], 92, 8, .8, most=0)
        if not far:
            hose([(80, 1080, -300), (-90, 1020, -390), (-260, 900, -380), (-420, 780, -360)], 17, 5, 3, rings=5)
    else:
        # A pointer arm with a lens reaches over the map; the box of a survey set hums beside it.
        rod('shell', [(-420, 770, -330), (-470, 960, -290), (-330, 1062, -160)], 24, far, 6, 3)
        rod('bare', [(-330, 1060, -160), (-160, 1010, -40), (-110, 930, 20)], 15, far, 5, 2)
        with at(-104, 900, 30, rx=.5, rz=-.3):
            lathe('ink', [(-22, 40), (0, 74), (26, 74), (40, 50)], 5 if far else 11, caps=(True, True))
        lump('cover', 420, 794, 250, 300, 150, 210, far, ry=-.25, sunk=12)
        if not far:
            with at(420, 850, 356, ry=-.25):
                lit('pilot', -90, 20, -20, 30, 14)
            rod('bare', [(500, 940, 220), (540, 1010, 190), (520, 1082, 200)], 7, far, 4, 2)
    if not far:
        # Cable torn out of the broken corner.
        torn([(520, 760, -60), (640, 700, -90), (670, 560, -40), (640, 430, 20)], 19, wires=3, steps=3, n=5)
        torn([(500, 740, 20), (600, 650, 60), (590, 520, 110)], 14, wires=2, steps=3, n=5)
        hose([(-280, 640, 180), (-120, 520, 260), (60, 560, 220), (260, 720, 120)], 24, 5, 4, rings=7)
        hose([(-280, 560, -160), (0, 420, -220), (280, 700, -180)], 18, 5, 3)


pair('table', table)

# ---- the projector of Outpost-04: a broken ring of plates around a sunken lens (see ../machine_dais.py)
begin('d4_pedestal')
R, H, N, GONE = 1071, 310, 11, 1
with at(y=-H):
    lathe('ink', [(0, 1000), (74, 1000), (74, 690), (520, 640), (520, 440), (390, 360), (390, 0)], 18, caps=(False, False))
    lathe('gloss', [(360, 350), (420, 280), (442, 90)], 16, caps=(False, True))
    for i in range(N):
        with at(ry=tau * i / N + .03 * sin(5 * i)):
            if i == GONE:
                for j in range(3):
                    hose([(100 * j - 90, 500, 640), (130 * j - 150, 390, 860), (60 * j - 40, 200, 860), (150 * j - 160, 24, 1010)], 34 - 7 * j, 6, 3, rings=6 if j < 2 else 0)
                for j in range(4):
                    with at(-150 + 100 * j, 300 - 50 * (j % 2), 650):
                        box('bare' if j == 2 else 'ink', 70, 120, 50, 6, .5)
                continue
            broken = i == GONE + N - 2
            high = 350 if broken else 620 - 45 * (i % 3)
            w = sin(pi / N) * R * .93
            lean = .11 if i == GONE + 2 else 0
            with at(0, 0, 1040, rx=lean, ry=lean * .6):
                rows = [(0, 0, 1), (0, 120, 1), (-105, 215, .95), (-190, high * .82, .86), (-255, high, .74), (-430, high, .6), (-490, high * .86, .55)]
                skin = [[(-w * k, y, z), (w * k, y, z), (w * k * .96, max(y - 50, 0), z - 50), (-w * k * .96, max(y - 50, 0), z - 50)] for z, y, k in rows]
                beam('shell' if i % 3 else 'ink', skin, wear=.7, chips=(0, 1))
                if not broken:
                    with at(0, 300, -128, rx=-.36):
                        plate('ink' if i % 3 else 'shell', rounded(w * 1.05, 150, 26), 26, 7, .6, most=0, sunk=9)
                    for s in (-1, 1):
                        bolt(s * w * .74, 66, 0, 19, 12)
    # The slit around the well burns on one side and stutters before it dies.
    for a, b in ((-1.25, -.35), (-.26, .42), (.52, .66), (.80, .88)):
        n = max(1, round((b - a) * 7))
        for k in range(n):
            t0, t1 = (a + (b - a) * q / n for q in (k, k + 1))
            part('signal', [(q * sin(t), 526, q * cos(t)) for q, t in ((448, t0), (478, t0), (478, t1), (448, t1))], [(0, 1, 2, 3)])
    for a, reach in ((.55, 300), (2.5, 230), (4.4, 380)):
        with at(ry=a):
            beam('bare', [[(-38 * k, y, z), (38 * k, y, z), (32 * k, y - 50, z - 40), (-32 * k, y - 50, z - 40)] for z, y, k in ((620, 540, 1.4), (560, 620, 1.2), (reach + 60, 596, .9), (reach, 480, .5))], wear=0)

# ---- light under the arches: two torn lines instead of two bars
begin('d0_archTrim')
for s, runs in ((-1, ((90, 1500), (1540, 1580), (1640, 2350), (2400, 2430), (2560, 3091))), (1, ((70, 520), (600, 640), (760, 1900), (1960, 2000), (2100, 2640), (2700, 2740), (2800, 2860)))):
    for i, (a, b) in enumerate(runs):
        for z in (-300, 300) if i % 2 == 0 else (-300,):
            low = -30 if s < 0 else -46 + (i % 3) * 8
            grid('violet', [[(s * x, y, z + q) for y, q in ((low - 13, -16), (low - 13, 16), (low + 13, 16), (low + 13, -16))] for x in (a, b)])

begin('d0_consoleBeacon')
# Three blades of unequal length around a lit core.
lathe('violet', [(-52, 30), (-40, 44), (30, 40), (44, 18)], 7, caps=(True, True))
for i, k in enumerate((1, .82, .62)):
    with at(ry=tau * i / 3):
        grid('violet', [[(-34 * q, y, 76 + 62 * k * (y < 30)), (34 * q, y, 76 + 62 * k * (y < 30)), (30 * q, y, 62 + 62 * k * (y < 30)), (-30 * q, y, 62 + 62 * k * (y < 30))] for y, q in ((-59, .6), (-20, 1), (58 * k, .5))])
