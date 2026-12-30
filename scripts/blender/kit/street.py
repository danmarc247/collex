"""What stands about in the streets of every Zone: wreckage and gear that somebody took apart and never put back.
Two states each. Boxes keep the space of the models they replace; collision and cover are measured against it."""
from math import cos, pi, sin, tau

from bench import *


def slab(finish, w, d, t, seed, n=9):
    """A cast plate that broke: uneven outline, torn flank, the lower layer left standing further out."""
    rows = []
    for k, (y, g) in enumerate(((-t / 2, .93), (-t * .1, 1), (t * .14, .95), (t / 2, .9))):
        row = []
        for i in range(n):
            a = tau * (i + .36 * chance(seed, i)) / n
            q = (.8 + .28 * chance(seed, i, 7)) / max(abs(sin(a)), abs(cos(a))) ** .86 * (g + .05 * chance(seed, i, k))
            row.append((w / 2 * sin(a) * q, y, d / 2 * cos(a) * q))
        rows.append(row)
    grid(finish, rows)


def bars(at_, go, count, step, seed, r=9, reach=240, finish='bare'):
    """Steel mesh torn out of a slab: starts straight in the break, then each bar goes its own way."""
    for j in range(count):
        p, g = Vector(at_) + Vector(step) * j, Vector(go).normalized() * reach * (.7 + .6 * chance(seed, j))
        k = Vector((chance(seed, j, 1) - .5, .2 + .6 * chance(seed, j, 2), chance(seed, j, 3) - .5)) * reach
        tube(finish, curve([p, p + g * .45, p + g * .8 + k * .35, p + g + k], 2), r, 4)


def bar(finish, a, b, w, h=None, wear=0.0):
    """A square strut from a to b."""
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    side = (d.cross(Vector((0, 1, 0))) if abs(d.y) < .9 else d.cross(Vector((0, 0, 1)))).normalized() * w / 2
    up = side.cross(d).normalized() * (h or w) / 2
    beam(finish, [[p - side - up, p + side - up, p + side + up, p - side + up] for p in (a, b)], wear)


for v in (0, 1):
    # ---- a public screen that was beaten in; what is left still runs
    begin('telescreen%d' % v)
    beam('ink', [[(x * k, y, z * k) for x, z in ((-310, -180), (-240, -256), (240, -256), (310, -180), (310, 180), (240, 256), (-240, 256), (-310, 180))][::-1] for y, k in ((0, 1), (46, 1), (82, .8))], .6)
    for s in (-1, 1):
        beam('shell', [[(s * 146 + x * k + s * o, y, z * k - back) for x, z in ((-46, -58), (46, -58), (46, 58), (-46, 58))][::-1] for y, k, o, back in ((70, 1.3, 20, 0), (240, .9, 0, 0), (900, .8, -14, 50), (1500, 1, 0, 170))], .7)
        bolt(s * 146, 130, 70, 14, 10)
    bar('ink', (-140, 520, 0), (140, 860, 0), 34, 26)
    box_y = 1674
    with at(0, box_y, 0, rz=0 if not v else -.02):
        with at(z=-96):
            plate('ink', [(620, 400), (-620, 400), (-650, 330), (-650, -340), (-610, -400), (600, -400), (650, -350), (650, 330)], 130, 14, .5, back=True)
        for x, y, w, h in ((0, 382, 1240, 60), (0, -378, 1220, 64), (-612, 0, 66, 700), (612, 0, 66, 700)):
            with at(x, y, 40):
                box('shell' if x else 'cover', w, h, 100, 10, .8)
        with at(-120 if v else 0, 20, 40):
            cracked(860 if v else 1130, 640, 5 + v, 2 + v, 'glass')
        for i in range(9):
            if (i * 5 + v) % 4 != 1:
                w = 180 + 520 * chance(i, v)
                x, y = -470 + 340 * chance(i, 2), -234 + i * 45
                part('signal', [(x, y, 48), (min(441, x + w), y, 48), (min(441, x + w), y + 13, 48), (x, y + 13, 48)], [(0, 1, 2, 3)])
        with at(300, 60, 44):
            for i in range(3):
                torn([(-30 + i * 60, 120, 0), (-10 + i * 50, 60, 40), (20 + i * 40, -20 - 50 * i, 70)], 11, wires=2, steps=2, n=4)
        with at(-420, -386, 60):
            louvres(260, 40, 2, 14)
    if not v:
        with at(120, 2100, 0, rz=-.2, rx=.2):
            beam('shell', [[(x, y, z) for x, y in ((-70, 0), (70, 0), (84, 60), (50, 120), (-50, 120), (-84, 60))] for z in (-120, 90)], .8)
            lathe('ink', [(86, 52), (112, 48), (104, 36)], 10, 'z', turn=.2)
    hose([(-200, 1500, -80), (-260, 1000, -140), (-120, 560, -120), (-170, 90, -170)], 20, 5, 3, rings=3)
    hose([(120, 1420, -60), (60, 980, -150), (180, 420, -130), (140, 70, -190)], 13, 5, 3)

    # ---- a length of main, cracked open, its lagging peeled off
    begin('pipe%d' % v)
    o = lambda r, x, k=1, y=0: [(x, 450 + y + r * k * cos(tau * i / 14), r * sin(tau * i / 14)) for i in range(14)]
    lathe_x = [o(150, -1000), o(158, -960), o(158, -330), o(158, -180, .9, -14), o(158, -40, .82, -24), o(158, 110, .94, -8), o(158, 300), o(158, 960), o(150, 1000)]
    grid('cover', lathe_x)
    with at(0, 450, 0):
        for x in (-980, -500, 520, 980):
            lathe('shell', [(x - 26, 160), (x - 20, 204), (x + 20, 204), (x + 26, 160)], 12, 'x', (True, True))
            for j in range(6):
                a = tau * j / 6 + .3
                with at(x, 181 * cos(a), 181 * sin(a)):
                    lathe('bare', [(-36, 13), (36, 13)], 5, 'x', (True, True))
    # Lagging in two shells; one is gone where the wall gave way.
    for x0, x1, a0, a1 in ((-900, -560, -2.2, 2.0), (-440, -150, 1.0, 3.6), (180, 460, -2.4, 1.2 + v * .6), (580, 900, -1.9, 2.6)):
        rows = []
        for r in (176, 194):
            for x in (x0, x1):
                rows.append([(x + 14 * (chance(x, k) - .5), 450 + (r + (34 if k == 7 else 0)) * cos(a0 + (a1 - a0) * k / 7), (r + (34 if k == 7 else 0)) * sin(a0 + (a1 - a0) * k / 7)) for k in range(8)])
        grid('shell', [rows[2], rows[3]], closed=False)
        grid('ink', [rows[1], rows[0]], closed=False)
        for a, b in ((rows[2], rows[0]), (rows[1], rows[3])):
            grid('bare', [a, b], closed=False)
    for s in (-1, 1):
        with at(s * 740, 0, 0):
            beam('ink', [[(x * k, y, z) for x, z in ((-80, -263 * j), (80, -263 * j), (80, 263 * j), (-80, 263 * j))][::-1] for y, k, j in ((0, 1, 1), (50, 1, 1), (70, .7, .8), (300, .56, .72))], .7)
            tube('bare', [(0, 296, 190), (0, 470, 205), (0, 640, 120), (0, 664, 0), (0, 640, -120), (0, 470, -205), (0, 296, -190)], 17, 5)
    # The stub of a branch: cut in one state, plugged in the other.
    with at(-20, 590, 0, rz=.1):
        lathe('shell', [(-20, 96), (10, 74), (120, 70), (126, 100), (166, 100), (172, 74)], 10, caps=(False, False))
        if v:
            lathe('ink', [(150, 70), (190, 74), (226, 50)], 8)
            bar('bare', (-120, 205, 0), (120, 215, 0), 26, 18)
        else:
            lathe('ink', [(60, 62), (62, 20)], 8)
            torn([(0, 90, 0), (30, 220, 20), (90, 290, 60)], 20, wires=3, steps=2)
    hose([(100, 380, 150), (170, 210, 230), (90, 70, 240), (260, 40, 215), (560, 38, 190)], 24, 6, 3, rings=4)

    # ---- a reel of supply line: pressed steel cheeks, one bitten off, turns that slipped
    begin('cable_spool%d' % v)
    for s in (-1, 1):
        lost = 3 if (s > 0) == bool(v) else 9
        rim = []
        for i in range(20):
            a = tau * i / 20 - pi / 2 - pi / 20
            r = 550 / cos(pi / 20) if i in (0, 1) else 550
            if i in (lost, lost + 1, lost + 2):
                r = 400 + 70 * chance(i, s)
            rim.append((r * cos(a), r * sin(a)))
        with at(0, 550, 308 * s, ry=0 if s > 0 else pi):
            plate('cover' if s > 0 else 'shell', rim, 26, 12, .75, back=True, most=0)
            for j in range(5):
                a = tau * j / 5 + .5
                with at(300 * cos(a), 300 * sin(a), 26, rz=a):
                    beam('ink', [[(x * k, y * k, z) for x, y in ((-120, -52), (100, -40), (120, 0), (100, 40), (-120, 52), (-140, 0))] for z, k in ((0, 1), (10, .9))], 0, caps=(False, True))
                bolt(330 * cos(a + .63), 330 * sin(a + .63), 26, 15, 10)
            lathe('shell', [(20, 150), (44, 138), (49, 90)], 10, 'z')
            lathe('ink', [(46, 62), (49, 30)], 8, 'z')
    for j in range(9):
        r = 392 + 34 * (chance(j, v) - .4) - (90 if j in (5, 6) else 0)
        with at(24 * (chance(j, 4) - .5), 550 + 20 * (chance(j, 5) - .5), 0):
            lathe('rubber', [(-286 + j * 63, r - 22), (-262 + j * 63, r + 10), (-238 + j * 63, r - 22)], 14, 'z', (j == 0, j == 8))
    hose([(300, 260, 60), (430, 120, 150), (580, 28, 230), (700, 24, 330), (825, 26, 372 + 90 * v)], 25, 6, 3)
    hose([(-150, 180, 180), (-60, 90, 330), (160, 20, 352), (420, 18, 300)], 16, 5, 3)
    if v:
        with at(815, 34, 440, ry=.3):
            lathe('bare', [(-40, 30), (-30, 36), (40, 36), (44, 24)], 8, 'z', (True, True))

    # ---- a site hoarding of pressed sheet: posters gone, one panel kicked in
    begin('plywood_flat%d' % v)
    for i, x in enumerate((-800, 0, 800)):
        hit = (i == 1) if v else (i == 2)
        bend = (lambda x, y: -90 * max(0, 1 - (x / 330) ** 2 - ((y + 420) / 560) ** 2)) if hit else None
        top = [1166, 1130, 1180][i]
        with at(x, 1200, 0, rz=.012 * (i - 1)):
            o = [(388, -1180), (388, top - (170 if hit else 0)), (230 if hit else 330, top), (-388, top), (-388, -1180)]
            plate('cover' if i == 1 else 'shell', o, 22, 9, .7, bend=bend, back=True, most=390)
            # Folds in the sheet carry the grime and catch the light.
            if not hit:
                for y in (-760, -40, 640):
                    with at(0, y, 22):
                        beam('shell' if i == 1 else 'cover', [[(-330, -34 * k, z), (330, -34 * k, z), (330, 34 * k, z), (-330, 34 * k, z)] for z, k in ((0, 1), (12, .6))], .5, caps=(False, True))
            for y in (-1080, 1060):
                for sx in (-340, 340):
                    if chance(x, y, sx) > .25:
                        bolt(sx, y, 22, 14, 9)
    part('ceramic', [(-1080, 1500, 36), (-760, 1470, 36), (-700, 1760, 36), (-830, 1960, 36), (-1040, 2010, 36)], [(0, 1, 2, 3, 4)])
    part('ink', [(-1030, 1600, 38), (-800, 1580, 38), (-790, 1650, 38), (-1020, 1680, 38)], [(0, 1, 2, 3)])
    part('mark', [(-1000, 1730, 38), (-880, 1724, 38), (-860, 1880, 38), (-990, 1900, 38)], [(0, 1, 2, 3)])
    for x in (-1170, -400, 400, 1170):
        bar('ink', (x, 0, -50), (x, 2330, -50), 52, 60)
    for y in (180, 1160, 2120):
        bar('shell', (-1200, y, -60), (1200, y + 20 * (chance(y) - .5), -60), 60, 34, .6)
    for x in (-800, 800):
        tube('bare', [(x, 1720, -70), (x, 60, -780)], 26, 6)
        bar('ink', (x, 40, -100), (x, 40, -760), 50, 40)
        with at(x, 0, -716):
            beam('rock', [[(a * k, y, b * k) for a, b in ((-140, -156), (140, -156), (140, 156), (-140, 156))][::-1] for y, k in ((0, 1), (90, 1), (110, .88))], 0)
    if v:
        with at(780, 560, 26):
            box('ink', 420, 560, 30, 8, .6)
            with at(z=16):
                louvres(360, 480, 8, 24, missing=(2, 3))
    hose([(-1190, 2180, 30), (-1000, 2090, 40), (-700, 2230, 38), (-420, 2090, 34), (-380, 1500, 38)], 14, 5, 3)

    # ---- a tower that was half taken down: bent standards, two grilles left, a tarpaulin and dead lines
    begin('scaffold%d' % v)
    legs = {}
    for sx in (-1, 1):
        for sz in (-1, 1):
            tall = {(-1, -1): 2194, (1, -1): 2120, (-1, 1): 1980, (1, 1): 1340}[sx, sz]
            k = 90 if (sx, sz) == (1, 1) else 0
            path = [(sx * 1000, 0, sz * 500), (sx * 1000, 700, sz * 500), (sx * 1000 - sx * k * .5, 1130, sz * 500 + k * .1), (sx * 1000 - sx * k * 2.4, tall, sz * 500 - k * 1.5)]
            legs[sx, sz] = curve(path, 2)
            tube('shell', legs[sx, sz], 32, 7)
            beam('ink', [[(sx * 1000 + x * j, y, sz * 500 + z * j) for x, z in ((-74, -74), (74, -74), (74, 74), (-74, 74))][::-1] for y, j in ((0, 1), (22, 1), (40, .6))], .5)
            for y in (430, 909, 1500):
                if y < tall - 100:
                    with at(sx * 1000, y, sz * 500):
                        lathe('bare', [(-30, 44), (-22, 52), (22, 52), (30, 44)], 7, caps=(True, True))
    for sz in (-1, 1):
        bar('ink', (-1000, 880, sz * 500), (1000, 880, sz * 500), 44)
    bar('ink', (-1000, 1860, -500), (1000, 1860, -500), 44)
    bar('ink', (-1000, 1850, -500), (-1000, 1850, 500), 44)
    tube('bare', [(-1000, 140, 545), (980, 860, 545)], 21, 6)
    tube('bare', curve([(1000, 160, -545), (300, 700, -560), (-200, 860, -470), (-900, 1700, -545)], 2), 21, 6)
    tube('ink', curve([(1000, 860, 500), (600, 600, 540), (420, 220, 570), (380, 20, 560)], 2), 24, 6)

    def deck(x, y, z, w, d, drop, turn):
        """A steel grille with its hooks; it hangs where the ledger went."""
        with at(x, y, z, rz=drop, ry=turn):
            for s in (-1, 1):
                bar('shell', (-w / 2, 0, s * d / 2), (w / 2, 0, s * d / 2), 26, 62, .8)
            for i in range(9):
                bar('cover' if i % 4 else 'bare', (-w / 2 + (i + .5) * w / 9, 6, -d / 2), (-w / 2 + (i + .5) * w / 9, 6, d / 2), w / 9 * .62, 22)
    deck(0, 930, -250, 1960, 460, 0, 0)
    deck(-60, 850, 250, 1900, 400, -.07, .03)
    deck(-440, 1900, -250, 1080, 440, .04, 0)
    # Tarpaulin: caught on the top rail, torn along its lower edge.
    cloth = []
    for i in range(6):
        t = i / 5
        x = -960 + 1050 * t
        low = 1130 + 260 * chance(i, v, 3)
        cloth.append([(x, 1930 - 20 * sin(t * pi), -530), (x, 1956 - 30 * sin(t * pi), -440 + 30 * sin(i * 2.1)), (x + 10, 1820, -20 + 60 * sin(i * 2.4)), (x + 26 * sin(i), 1700 - 70 * sin(t * pi), 420 + 34 * sin(i * 1.9)), (x + 40 * sin(i * 1.7), 1420, 520 + 40 * sin(i * 2.3)), (x + 50 * sin(i * 1.3), low, 500 + 60 * sin(i * 2.9))])
    grid('rubber', cloth, closed=False)
    grid('rubber', [[tuple(Vector(p) - Vector((0, 7, 5))) for p in row] for row in cloth[::-1]], closed=False)
    hose([(-1000, 1500, 540), (-500, 1240, 566), (100, 1330, 560), (700, 1000, 560), (980, 1100, 540)], 16, 5, 3)
    hose([(300, 900, -100), (330, 560, 60), (280, 300, -20), (360, 44, 80), (620, 34, 200)], 20, 5, 3, rings=2)
    if v:
        with at(520, 975, -250, ry=.2):
            box('cover', 420, 260, 300, 14, .8)
            with at(0, 134, 0, rx=-pi / 2):
                plate('shell', [(200, 140), (-200, 140), (-200, -140), (200, -140)], 24, 9, .7)
            with at(0, 0, 150):
                louvres(200, 120, 3, 14)
        with at(-900, 2150, -440):
            box('shell', 120, 230, 110, 12, .8)
    # ---- an eye of the watch: a post in armour, the head shot loose
    begin('camera_post%d' % v)
    beam('ink', [[(x * k, y, z * k) for x, z in ((-220, -140), (-150, -217), (150, -217), (220, -140), (220, 140), (150, 217), (-150, 217), (-220, 140))][::-1] for y, k in ((0, 1), (40, 1), (74, .84))], .7)
    for sx in (-1, 1):
        for sz in (-1, 1):
            bolt(sx * 150, 66, sz * 140, 15, 12)
    beam('shell', [[(x * k, y, z * k) for x, z in ((-100, -60), (-60, -100), (60, -100), (100, -60), (100, 60), (60, 100), (-60, 100), (-100, 60))][::-1] for y, k in ((60, 1.2), (180, 1), (620, .9), (660, .66), (1500, .54), (2240, .5))], .5)
    with at(0, 400, 92):
        box('cover', 170, 360, 60, 12, .8)
        with at(0, 60, 32):
            louvres(110, 120, 4, 14)
        part('mark', [(-60, -110, 32), (60, -110, 32), (60, -80, 32), (-60, -80, 32)], [(0, 1, 2, 3)])
    for y in (980, 1560, 1960):
        with at(0, y, 0):
            lathe('ink', [(-26, 58), (-18, 74), (18, 74), (26, 58)], 8, caps=(True, True))
    for j in range(1 + v):
        y = 2341 - 319 * j
        with at(0, y, 0):
            bar('ink', (0, -40, 0), (0, 0, 180), 62, 54)
            shape = [(-104, -76), (104, -76), (132, -10), (112, 74), (-112, 74), (-132, -10)]
            beam('cover', [[(a * k, b * k, z) for a, b in shape] for z, k in ((150, .72), (190, 1), (440, 1), (486, .9))], .8)
            with at(0, 92, 390, rx=.07, rz=.05 if j else -.06):
                plate_ = [(-150, 0), (-120, 34), (120, 34), (150, 0)]
                beam('shell', [[(a * k, b, z) for a, b in plate_] for z, k in ((-240, .8), (-190, 1), (180, 1.02), (248, .8))], .9)
            lathe('ink', [(470, 78), (520, 90), (548, 84), (530, 62)], 12, 'z', (False, False))
            lathe('gloss', [(500, 66), (512, 50), (518, 20)], 10, 'z')
            for i in range(3):
                with at(60 * cos(2.1 * i + .6), 60 * sin(2.1 * i + .6), 536):
                    lathe('bare', [(0, 9), (9, 7)], 5, 'z')
            part('pilot', [(96, 61, 497), (114, 61, 497), (114, 77, 497), (96, 77, 497)], [(0, 1, 2, 3)])
            with at(84, 60, 478):
                box('ink', 70, 40, 30, 0, 0)
            hose([(-60, -60, 260), (-70, -190, 210), (-40, -230, 90), (0, -120, 40)], 14, 5, 3)
    torn([(70, 2060, 30), (190, 2010, 90), (200, 1800, 120), (150, 1620, 130)], 14, wires=2, steps=3, n=5)
    hose([(-90, 640, 40), (-130, 400, 90), (-120, 150, 120), (-60, 80, 170)], 18, 5, 3)

    # ---- broken plates of floor, steel torn out of them and bent
    begin('rubble%d' % v)
    for x, y, z, rx, ry, rz, w, d, t, seed in (
        (-190, 96, 60, .1, .3, .32, 520, 380, 84, 3), (210, 90, -90, -.2, -.5, -.3, 440, 360, 78, 5), (30, 230, 10, .34, .8, .2 + v * .3, 420, 330, 74, 8),
        (150, 60, 270, .5, .2, .1, 260, 190, 60, 11), (-330, 44, -240, -.3, 1.1, .1, 250, 190, 56, 14)):
        with at(x, y, z, rx, ry + v * 1.9, rz):
            slab('rock' if seed != 5 else 'shell', w, d, t, seed + 20 * v)
    for i in range(7):
        a = i * 2.4 + v
        with at((330 + 24 * i) * cos(a), 18, (290 + 16 * i) * sin(a), .3 * chance(i), a, .3 * chance(i, 2)):
            slab('rock', 90 + 50 * chance(i, 3), 80, 44, 40 + i, 5)
    bars((120, 250, -80), (1, .5, .1), 4, (0, 4, 62), 6 + v, 10, 230)
    bars((-330, 120, 0), (-.7, .4, .3), 3, (10, 0, 70), 9 + v, 9, 170)
    hose([(-420, 16, 260), (-200, 60, 320), (40, 40, 380), (300, 16, 330)], 15, 5, 3)

    # ---- a guard box: armour plates over a frame, a desk with a dead screen, one side stove in
    begin('booth%d' % v)
    beam('ink', [[(x * k, y, z * k) for x, z in ((-850, -760), (-760, -850), (760, -850), (850, -760), (850, 760), (760, 850), (-760, 850), (-850, 760))][::-1] for y, k in ((0, 1), (90, 1), (120, .95))], .6)
    for sx in (-1, 1):
        for sz in (-1, 1):
            beam('shell', [[(sx * (770 + a), y, sz * (770 + b)) for a, b in ((-50, -50), (50, -50), (50, 50), (-50, 50))][::(1 if sx * sz < 0 else -1)] for y in (110, 1180, 2150)], .9)
    # Roof: two plates that overlap, a duct, water marks along the eaves.
    for x, y, w, rz in ((-330, 2180, 1020, .012), (420, 2196, 860, -.02)):
        with at(x, y, 0, rz=rz):
            beam('shell' if x < 0 else 'cover', [[(a * w / 2 * k, h, b * 850 * j) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))][::-1] for h, k, j in ((-40, 1, 1), (30, 1, 1), (74, .93, .95))], .9)
    with at(-420, 2254, -300):
        beam('ink', [[(a * k, y, b * k) for a, b in ((-220, -160), (220, -160), (220, 160), (-220, 160))][::-1] for y, k in ((-20, 1), (24, 1), (40, .86))], .7)
    for s in (-1, 1):
        with at(s * 790, 0, 0, ry=s * pi / 2):
            dent = (lambda x, y: -80 * max(0, 1 - (x / 420) ** 2 - ((y - 560) / 330) ** 2)) if s > 0 else None
            plate('cover', [(690, 130), (690, 940), (-690, 940), (-690, 130)], 44, 12, .7, bend=dent, most=350)
            with at(0, 1010, 0):
                box('ink', 1420, 70, 90, 8, .6)
            if (s > 0) != bool(v):
                with at(0, 1560, 10):
                    cracked(1360, 940, 11 + v, 3, 'glass')
            else:
                for i, (y, w) in enumerate(((1240, 1380), (1560, 1300), (1900, 1380))):
                    with at(20 * i, y, 0, rz=.03 * (i - 1)):
                        plate('shell' if i % 2 else 'cover', [(w / 2, 140), (-w / 2, 140), (-w / 2, -140), (w / 2, -140)], 30, 10, .8, most=0)
            with at(-330, 430, 46 if s < 0 else 10):
                louvres(320, 260, 5, 18)
    with at(0, 1130, -780, ry=pi):
        plate('cover', [(740, -1010), (740, 1010), (-740, 1010), (-740, -1010)], 44, 12, .7, back=True, most=500)
    # Desk and what still hangs on it.
    with at(0, 930, -330):
        beam('shell', [[(a * k, y, b * k) for a, b in ((-740, -300), (740, -300), (740, 260), (600, 330), (-600, 330), (-740, 260))][::-1] for y, k in ((-40, .94), (0, 1), (24, .98))], .9)
        for x, w, turn in ((-260, 520, .15), (330, 380, -.25)):
            with at(x, 250, -80, ry=turn, rx=-.06):
                box('ink', w, 360, 180, 14, .6)
                with at(0, 0, 92):
                    cracked(w - 80, 280, int(x) + 3000, 1, 'gloss', cells=5)
        with at(60, 50, 190, rx=-1.2):
            box('ink', 460, 170, 30, 6, .6)
    for x in (-560, 560):
        with at(x, 500, -300):
            box('ink', 220, 780, 420, 0, 0)
    # Front: header with a line of light, a shutter that came down crooked.
    with at(0, 2010, 780):
        box('shell', 1500, 200, 90, 14, .8)
    part('arc', [(-643, 2005, 842), (643, 2005, 842), (643, 2017, 842), (-643, 2017, 842)], [(0, 1, 2, 3)])
    part('arc', [(-643, 2005, 825), (-643, 2005, 842), (643, 2005, 842), (643, 2005, 825)], [(3, 2, 1, 0)])
    for i in range(7 if v else 3):
        with at(6 * i, 1880 - i * 88, 770 - 3 * i, rz=-.035 * i * (1 - .1 * i), rx=.2):
            box('cover' if i % 3 else 'shell', 1440, 78, 24, 8, .8)
    with at(-480 + v * 960, 520, 800):
        plate('cover', [(300, -390), (300, 330), (200, 420), (-300, 420), (-300, -390)], 40, 12, .8)
        part('mark', [(-240, 250, 42), (-120, 250, 42), (-40, 360, 42), (-160, 360, 42)], [(0, 1, 2, 3)])
        part('mark', [(-60, 250, 42), (60, 250, 42), (140, 360, 42), (20, 360, 42)], [(0, 1, 2, 3)])
    hose([(700, 2100, 800), (560, 1820, 840), (640, 1300, 830), (720, 700, 840), (700, 100, 830)], 20, 5, 3, rings=3)
    torn([(-500, 2100, 700), (-420, 1800, 720), (-470, 1560, 690)], 16, wires=3, steps=3)


def block(finish, x, y, z, w, h, d, turn=0.0, k=1.0):
    """A plain box; `k` narrows its top."""
    with at(x, y, z, rz=turn):
        grid(finish, [[(a * w / 2 * j, b * h / 2, c * d / 2 * j) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))][::-1] for b, j in ((-1, 1), (1, k))])


def far(name, v):
    begin('economy_%s%d' % (name, v))


# Seen from more than 30 metres, and on the smallest tier: the same outline with a dozen plain bodies.
for v in (0, 1):
    far('telescreen', v)
    block('ink', 0, 41, 0, 620, 82, 512, k=.8)
    for x in (-146, 146):
        block('shell', x, 790, -60, 74, 1440, 90)
    block('ink', 0, 1674, -30, 1300, 836, 130)
    part('glass', [(-590, 1330, 37), (590, 1330, 37), (590, 2020, 37), (-590, 2020, 37)], [(0, 1, 2, 3)])
    for i in range(4):
        x, y = -440 + 90 * i, 1450 + 110 * i
        part('signal', [(x, y, 42), (x + 560, y, 42), (x + 560, y + 18, 42), (x, y + 18, 42)], [(0, 1, 2, 3)])
    if not v:
        block('shell', 120, 2190, 0, 150, 160, 190, -.2)
    far('pipe', v)
    lathe('cover', [(-1000, 156), (-330, 158), (-40, 132), (300, 158), (1000, 156)], 7, 'x', (True, True))
    for x in (-760, 420):
        lathe('shell', [(x - 140, 200), (x + 140, 200)], 7, 'x', (True, True))
    for x in (-740, 740):
        block('ink', x, 150, 0, 120, 300, 500, k=.75)
    far('cable_spool', v)
    for s in (-1, 1):
        lathe('cover' if s > 0 else 'shell', [(s * 320 - 20, 545), (s * 320 + 20, 545)], 10, 'z', (True, True))
        lathe('ink', [(s * 340 - 8, 150), (s * 340 + 16, 130)], 5, 'z', (True, True))
    lathe('rubber', [(-300, 392), (300, 400)], 9, 'z')
    tube('rubber', [(300, 200, 100), (560, 30, 220), (840, 26, 370 + 90 * v)], 28, 3)
    far('plywood_flat', v)
    for i, x in enumerate((-800, 0, 800)):
        top = (2366, 2330, 2380)[i]
        block('cover' if i == 1 else 'shell', x, top / 2 + 10, 8, 776, top - 20, 26)
        block('ink', x, 1200, -50, 60, 2300, 60)
    for x in (-800, 800):
        block('rock', x, 55, -716, 280, 110, 312, k=.9)
        tube('bare', [(x, 1720, -70), (x, 60, -780)], 26, 3)
    if v:
        block('ink', 780, 560, 36, 420, 560, 36)
    far('scaffold', v)
    for sx, sz, tall in ((-1, -1, 2194), (1, -1, 2120), (-1, 1, 1980), (1, 1, 1300)):
        tube('shell', [(sx * 1000, 0, sz * 500), (sx * 1000, tall, sz * 500)], 40, 3, (False, True))
    block('cover', 0, 930, -250, 1960, 60, 460)
    block('shell', -60, 850, 250, 1900, 60, 400, -.07)
    block('cover', -440, 1900, -250, 1080, 60, 440, .04)
    tube('bare', [(-1000, 140, 545), (980, 860, 545)], 24, 3)
    cloth = [[(x, 1940, -440), (x, 1750, 400), (x, low, 510)] for x, low in ((-960, 1200), (-500, 1330), (90, 1180))]
    grid('rubber', cloth, closed=False)
    grid('rubber', cloth[::-1], closed=False)
    if v:
        block('cover', 520, 1090, -250, 420, 280, 300)
    far('camera_post', v)
    block('ink', 0, 41, 0, 440, 82, 434, k=.84)
    block('shell', 0, 1160, 0, 180, 2160, 180, k=.55)
    block('cover', 0, 400, 100, 170, 360, 60)
    for j in range(1 + v):
        y = 2341 - 319 * j
        block('cover', 0, y, 310, 250, 160, 340)
        block('shell', 0, y + 105, 390, 300, 36, 480)
        block('gloss', 0, y, 505, 120, 110, 50)
        part('pilot', [(93, y + 58, 497), (117, y + 58, 497), (117, y + 80, 497), (93, y + 80, 497)], [(0, 1, 2, 3)])
    far('rubble', v)
    for x, y, z, rx, ry, rz, w, d, seed in ((-190, 90, 60, .1, .3, .32, 520, 380, 3), (210, 90, -90, -.2, -.5, -.3, 440, 360, 5), (30, 220, 10, .34, .8, .3, 420, 330, 8)):
        with at(x, y, z, rx, ry + v * 1.9, rz):
            grid('rock' if seed != 5 else 'shell', [[(w / 2 * sin(a) * k, h, d / 2 * cos(a) * k) for a in (.2, 1.3, 2.6, 3.7, 5.1)] for h, k in ((-40, 1.1), (40, 1))])
    tube('bare', [(120, 250, -60), (330, 400, -40), (360, 430, 20)], 16, 3)
    far('booth', v)
    block('ink', 0, 60, 0, 1700, 120, 1700)
    for sx in (-1, 1):
        for sz in (-1, 1):
            block('shell', sx * 770, 1130, sz * 770, 110, 2050, 110)
        block('cover', sx * 790, 540, 0, 60, 820, 1440)
    block('cover', 0, 1130, -790, 1500, 2030, 60)
    block('shell', 0, 2210, 0, 1700, 130, 1700, k=.95)
    block('shell', 0, 1910 - 160 * v, 780, 1500, 300 + 320 * v, 80)
    block('ink', 0, 900, -330, 1440, 120, 600)
    part('arc', [(-643, 2005, 842), (643, 2005, 842), (643, 2017, 842), (-643, 2017, 842)], [(0, 1, 2, 3)])
