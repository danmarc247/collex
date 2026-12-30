"""The compliance terminal of the first outpost and the marker ring at the end of the prologue."""
from math import cos, pi, sin, tau

from bench import *

begin('terminal_casing')
# Foot: a heavy sled with splayed claws.
beam('shell', [[(x * k, y, z * k) for x, z in ((-960, -400), (-820, -480), (820, -480), (960, -400), (960, 260), (700, 480), (-640, 480), (-960, 300))][::-1] for y, k in ((0, 1), (120, 1), (190, .93), (215, .86))], wear=.85)
for x, w in ((-560, 360), (-60, 420), (470, 380)):
    with at(x, 215, 330, rx=-1.25):
        plate('cover', [(w / 2, -90), (w / 2 - 40, 130), (-w / 2 + 40, 130), (-w / 2, -90)], 26, 9, .6, most=0, sunk=7)
# Trunk: a spine that leans back, ribs at the sides, open in front.
o = [(-430, -330), (430, -330), (520, -60), (400, 150), (-400, 150), (-520, -60)]
beam('ink', [[(x * k, y, z * k + s) for x, z in o][::-1] for y, k, s in ((200, 1.12, 0), (420, .95, -10), (900, .92, -30), (1300, 1.12, -60))], wear=.4)
for s in (-1, 1):
    for i in range(4):
        if s > 0 and i == 2:
            continue
        with at(s * 500, 270 + 235 * i, -20, ry=s * 1.12, rx=-.05):
            plate('shell' if i % 2 else 'cover', [(250, 0), (232, 262), (-215, 262), (-250, 40)], 52, 13, .6, bend=lambda x, y: 34 * (1 - (x / 250) ** 2), most=260)
        bolt(s * 560, 320 + 235 * i, 200, 15, 12)
# Torn side: the ribs and hoses that the missing scale would hide.
for i in range(4):
    with at(560, 760 + 56 * i, 40, ry=1.1):
        box('bare' if i == 1 else 'ink', 330, 24, 40, 5, .5)
for j in range(3):
    hose([(300 + 60 * j, 200, 330 - 30 * j), (420 + 50 * j, 420, 330 - 20 * j), (590 - 10 * j, 760, 190), (520, 1060, 160 - 30 * j), (380, 1290, 120)], 30 - 6 * j, 5, 3, 'rubber', rings=5 if j == 0 else 0)
# Service bay in front: a recorder behind a cracked pane, a drawer that no longer closes.
with at(-70, 640, 158):
    plate('ink', rounded(640, 720, 50), 34, 10, .5, most=0, sunk=22)
    with at(-90, 150, 22):
        plate('shell', rounded(360, 270, 34), 46, 10, .7, most=0, sunk=14)
        for q in (-80, 80):
            lathe('ink', [(38, 62), (52, 62), (56, 24)], 10, 'z')
            lathe('bare', [(50, 20), (66, 14)], 6, 'z')
        with at(z=62):
            cracked(300, 210, 5, gone=2)
    with at(200, 150, 26):
        louvres(150, 270, 5, 22)
    with at(-60, -190, 40, rx=.16, rz=-.03):
        box('cover', 440, 150, 130, 12, .8)
        box('bare', 210, 26, 176, 5, .2)
    with at(200, -190, 30):
        plate('danger', rounded(86, 86, 20), 22, 7, .5, most=0)
        lathe('bare', [(20, 24), (44, 20)], 8, 'z')
# Head: the deep housing behind the glass, a hood over it, cheeks of unequal weight.
with at(0, 1720, 80, rx=-.34):
    back = [(-820, -590), (800, -590), (860, -480), (860, 500), (790, 600), (-740, 600), (-860, 470), (-860, -520)]
    beam('ink', [[(x * k, y * k + lift, z) for x, y in back] for z, k, lift in ((-330, .52, -60), (-290, .66, -50), (-130, .84, -10), (-90, .98, 0), (-28, 1, 0))], wear=.5)
    part('gloss', [(-790, -575, -14), (790, -575, -14), (790, 575, -14), (-790, 575, -14)], [(0, 1, 2, 3)])
    # Frame pieces overlap at the corners.
    for quad, d, f in (
        ([(-870, -640), (-764, -574), (-764, 330), (-900, 420)], 54, 'shell'),
        ([(-900, 300), (-764, 200), (-764, 574), (-700, 640), (-840, 640)], 74, 'cover'),
        ([(764, -574), (850, -640), (880, 610), (764, 574)], 60, 'shell'),
        ([(-764, -574), (-860, -652), (300, -652), (260, -574)], 48, 'cover'),
        ([(230, -574), (270, -652), (850, -652), (764, -574)], 66, 'shell')):
        a = sum(quad[i][0] * quad[(i + 1) % len(quad)][1] - quad[(i + 1) % len(quad)][0] * quad[i][1] for i in range(len(quad)))
        plate(f, quad if a > 0 else quad[::-1], d, 10, .75, most=420)
    # The hood ends above the glass, also for the eye at the focus of the terminal.
    rows = []
    for x, k in ((-880, .72), (-800, 1), (-120, 1.02), (-100, .92), (640, .94), (820, .78), (896, .5)):
        rows.append([(x, 604 + v * 90 * k, w) for v, w in ((0, -120), (0, 80 + 90 * k), (.3, 96 + 90 * k), (.95, 40 * k), (1, -120))])
    beam('shell', rows[::-1], wear=.85, chips=(1, 2, 3))
    for i in range(7):
        x = -560 + 170 * i
        if i != 4:
            with at(x, 652, 40, rx=-1.1):
                box('ink', 104, 62, 26, 6, .5)
    # Ear with a grille, and the row of keys under the glass.
    with at(884, 60, -40, ry=pi / 2):
        plate('cover', [(150, -330), (170, 250), (60, 380), (-150, 340), (-170, -260)], 46, 12, .7, most=0)
        with at(-10, 30, 40):
            louvres(180, 330, 5, 22, missing=(3,))
    with at(-888, 0, -40, ry=-pi / 2):
        plate('ink', [(150, -300), (150, 360), (-120, 330), (-160, -240)], 36, 12, .6, most=0)
        for i in range(3):
            lathe('bare' if i == 1 else 'rubber', [(30, 44), (62, 40)], 8, 'z')
for i in range(12):
    if i == 7:
        continue
    with at(-520 + 88 * i, 1118, 386 + (6 if i % 3 else 0), rx=-1.0):
        box('ceramic' if i in (2, 9) else 'rubber', 66, 54, 30, 6, .15)
beam('shell', [[(x * k, y, z) for y, z in ((1040, 160), (1066, 440), (1096, 452), (1150, 300), (1160, 160))] for x, k in ((-640, 1), (620, 1))], wear=.8, chips=(1, 2, 3))
hose([(-700, 1500, -120), (-800, 1100, -260), (-640, 600, -340), (-700, 180, -300)], 44, 6, 3, 'rubber', rings=7)
torn([(700, 2080, -120), (860, 1900, -40), (880, 1650, 60), (850, 1500, 100)], 16, wires=2, steps=3, n=4)

begin('terminal_beacon')
# A strip of seven cells over the glass; two have lost their cover and sit lower.
for i in range(7):
    a = -577 + 165 * i
    b = a + 165 - 12
    low = 9 if i in (2, 5) else 0
    beam('glass', [[(x, 2321 + v, z) for v, z in ((0, -83), (0, -70 - low * .4), (12 - low, -71 - low * .4), (15 - low, -80))] for x in (a, b)], wear=0)

begin('exit_beacon')
# A marker ring in four unequal arcs, thick at one end, with pointers inwards: it reads as a way through.
for i, (a, b, r0, r1) in enumerate(((.10, 1.38, 36, 22), (1.52, 3.02, 40, 26), (3.22, 4.36, 30, 40), (4.62, 6.20, 24, 38))):
    rows = []
    n = 9
    for k in range(n + 1):
        t = a + (b - a) * k / n
        q = r0 + (r1 - r0) * k / n
        R = 1204
        rows.append([((R + u * q) * cos(t), (R + u * q) * sin(t), v * q * 1.35) for u, v in ((-1, 0), (-.2, 1), (1, .5), (1, -.5), (-.2, -1))])
    grid('arc', rows)
    t = (a + b) / 2
    for s in (-.09, 0, .09):
        with at(cos(t + s) * 1130, sin(t + s) * 1130, 0, rz=t + s):
            k = 1.3 if s == 0 else .8
            part('arc', [(-70 * k, 0, 0), (30, 20 * k, 14), (30, -20 * k, 14), (30, 20 * k, -14), (30, -20 * k, -14)], [(0, 2, 1), (0, 3, 4), (0, 1, 3), (0, 4, 2), (1, 2, 4, 3)])
for i in range(20):
    t = tau * i / 20 + .04
    if i % 5 == 3:
        continue
    with at(cos(t) * 1158, sin(t) * 1158, 0, rz=t):
        part('arc', [(-5, -90, 0), (5, -90, 0), (5, 90, 0), (-5, 90, 0)], [(0, 1, 2, 3), (3, 2, 1, 0)])
