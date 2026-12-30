"""Hardware set into the floor. The player walks over the first seven, so they stay below 13 cm. What glows keeps its
outline: it tells where the danger starts."""
from math import cos, pi, sin, tau

from bench import *


def flat(finish, outline, y, depth, edge=8, wear=.5, **more):
    """A plate that lies on the floor; outline in x and -z."""
    with at(y=y, rx=-pi / 2):
        plate(finish, outline, depth, edge, wear, **more)


def ring(finish, r0, r1, y0, y1, n, a0=0.0, a1=tau):
    """A low band around the middle: sloped rim, flat top."""
    rows = []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        d = (r1 - r0) * .18
        rows.append([(r * sin(a), y, r * cos(a)) for r, y in ((r0, y0), (r0 + d, y1), (r1 - d, y1), (r1, y0))])
    grid(finish, rows, closed=False)


def wedge(finish, r0, r1, a, w0, w1, y, depth, wear=.5, twist=0.0, edge=8):
    """A scale that points to the middle."""
    with at(ry=a):
        with at(0, y, 0, rx=-pi / 2, rz=twist):
            plate(finish, [(-w1, -r1), (w1, -r1), (w0, -r0), (-w0, -r0)], depth, edge, wear, most=0)


begin('floor_housing')
flat('ink', [(459, -110), (459, 120), (400, 168), (-420, 168), (-459, 120), (-459, -130), (-400, -168), (380, -168)], 0, 56, 14, .7, most=460)
flat('shell', [(440, 66), (430, 140), (-150, 150), (-180, 66)], 54, 34, 9, .7, most=0)
flat('cover', [(-196, 66), (-170, 150), (-420, 140), (-436, 74)], 54, 24, 8, .7, most=0)
flat('shell', [(430, -140), (440, -66), (-250, -66), (-220, -150)], 54, 30, 9, .7, most=0)
for i in range(5):
    x = -285 + 115 * i
    beam('signal', [[(x + dx, y, z) for y, z in ((94, -58), (111, -44), (111, 44), (94, 58))] for dx in (0, 108)], wear=0)
for s in (-1, 1):
    with at(s * 372, 80, 0, rx=-pi / 2):
        bolt(0, 0, 0, 34, 20, 'bare', 6)
hose([(-440, 40, -60), (-350, 90, -110), (-300, 70, -40)], 14, 4, 2)

begin('floor_iris')
ring('ink', 560, 800, 0, 52, 20)
for k in range(7):
    a = tau * k / 7
    wedge('shell' if k % 2 else 'cover', 590, 786, a, 250, 330, 44, 34, .6, .02)
    with at(ry=a + pi / 7):
        with at(0, 78, 690, rx=-pi / 2):
            bolt(0, 0, 0, 24, 16, 'bare', 6)
# Leaves of the shutter: they lap over the lit pool, one is stuck half shut.
lathe('signal', [(62, 395), (93, 300), (92, 80), (86, 1)], 18, caps=(False, False))
for k in range(8):
    a = tau * k / 8
    far = 250 if k == 5 else 372
    with at(ry=a):
        part('ink' if k % 2 else 'bare', [(-250, 104, 560), (170, 78, 600), (150, 88, far + 40), (-60, 108, far)], [(0, 1, 2, 3)])
        part('ink', [(-60, 108, far), (150, 88, far + 40), (150, 66, far + 44), (-60, 90, far + 6)], [(0, 1, 2, 3), (3, 2, 1, 0)])
begin('floor_grille')
flat('ink', [(470, -400), (470, 400), (400, 470), (-400, 470), (-470, 400), (-470, -400), (-400, -470), (400, -470)], 0, 36, 12, .5, most=0)
part('signal', [(-381, 42, 381), (381, 42, 381), (381, 42, -381), (-381, 42, -381)], [(0, 1, 2, 3)])
for k, d in enumerate((44, 34, 40, 30)):
    with at(ry=k * pi / 2):
        flat('shell' if k % 2 else 'cover', [(440, -468), (386, -392), (-386, -392), (-440, -468)], 34, d, 9, .7, most=320)
for i in range(7):
    if i == 4:
        # One bar has been bent aside and shows the light.
        beam('bare', [[(130 + 40 * sin(pi * t) + dx, y, 392 - 784 * t) for dx, y in ((-16, 50), (-9, 80), (9, 80), (16, 50))] for t in (0, .3, .5, .7, 1)], wear=.2)
        continue
    x = -345 + 115 * i
    beam('ink', [[(x + dx, y, z) for dx, y in ((-26, 48), (-15, 72), (15, 72), (26, 48))] for z in (-392, 392)], wear=.7)
flat('ink', [(388, -40), (388, 10), (-388, -10), (-388, -56)], 66, 14, 5, .6, most=0)

begin('floor_vent')
ring('ink', 620, 840, 0, 60, 20)
lathe('ink', [(40, 360), (84, 330), (96, 200), (100, 1)], 14, caps=(False, False))
lathe('signal', [(52, 619), (66, 560), (66, 420), (52, 350)], 24, caps=(False, False))
for k in range(12):
    a = tau * k / 12
    if k == 7:
        continue
    high = 119 if k % 3 == 0 else 104
    with at(ry=a):
        w = 78 if k % 3 else 104
        beam('shell' if k % 3 else 'cover', [[(-w * j, 58, z), (-w * j * .55, y, z), (w * j * .55, y, z), (w * j, 58, z)] for z, y, j in ((330, 92, .5), (430, high, .7), (700, high, 1), (822, 60, .9))], wear=.8, chips=(1, 2))
for k in range(4):
    with at(ry=tau * k / 4 + .2):
        part('cover' if k % 2 else 'shell', [(-190, 100, 300), (170, 104, 280), (60, 116, 40), (-60, 108, 60)], [(0, 1, 2, 3)])
hose([(-500, 70, -500), (-640, 100, -360), (-700, 76, -130)], 17, 4, 2)

begin('floor_slab')
o = [(918, -530), (918, 530), (0, 1060), (-918, 530), (-918, -530), (0, -1060)]
flat('ink', o, 0, 40, 14, .5, most=0)
for s in (-1, 1):
    q = [(s * 84, 880), (s * 84, 210), (s * 790, 210), (s * 850, 470), (s * 120, 900)]
    q2 = [(s * 84, 170), (s * 84, -860), (s * 830, -450), (s * 830, 170)]
    for p, f, d in ((q, 'shell' if s > 0 else 'cover', 30), (q2, 'cover' if s > 0 else 'shell', 24)):
        area = sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))
        flat(f, p if area > 0 else p[::-1], 38, d, 10, .7, most=0, sunk=7)
    for z in (-560, 40, 620):
        with at(s * 180, 62, -z, rx=-pi / 2):
            bolt(0, 0, 0, 22, 14, 'bare', 5)
beam('signal', [[(x, y, z) for x, y in ((-45, 55), (-34, 73), (34, 73), (45, 55))] for z in (-650, 650)], wear=0)
for i in range(3):
    flat('ink', [(330 + 130 * i, 300), (390 + 130 * i, 300), (390 + 130 * i, 560 - 60 * i), (330 + 130 * i, 590 - 60 * i)], 62, 10, 3, .3, most=0)
hose([(-120, 60, 760), (-300, 84, 660), (-420, 70, 820), (-560, 50, 700)], 16, 4, 2)


def projector(r, lit, n, parts):
    """A lens in a ring of light, broken into arcs by clamps."""
    k = r / 880
    ring('ink', r * .74, r, 4, 34 + 20 * k, n)
    for a0, a1 in lit:
        ring('signal', 520 * k, 651 * k, 34, 60 + 16 * k, max(3, n // len(lit)), a0, a1)
    lathe('ink', [(30, 520 * k), (74 + 20 * k, 430 * k), (80 + 20 * k, 250 * k)], n, caps=(False, False))
    lathe('signal', [(96, 250 * k), (121, 170 * k), (125, 1)], max(8, n // 2), caps=(False, False))
    for j in range(parts):
        a = tau * j / parts + .35
        wedge('shell' if j % 2 else 'cover', r * .50, r * .985, a, 60 * k, 150 * k, 34, 40 + 30 * k, .8)
        if j % 2 == 0:
            wedge('bare', 262 * k, 420 * k, a + pi / parts, 24 * k, 60 * k, 78, 26, .2, edge=5)


begin('floor_projector')
projector(880, ((.5, 1.75), (1.95, 3.3), (3.5, 4.9), (5.15, 6.55)), 20, 5)
hose([(500, 60, 560), (700, 96, 380), (640, 70, 100)], 20, 5, 3)
begin('floor_node')
projector(300, ((.5, 2.3), (2.6, 4.4), (4.7, 6.5)), 12, 3)

# ---- grates, jets, posts and pipes of the levels. +x points along the jet or to the other post.
begin('trap_ChannelSegment')
beam('ink', [[(x, y, z) for y, z in ((0, -90), (26, -78), (30, 70), (0, 90))] for x in (0, 500)], wear=.4)
for z, r, f in ((-42, 18, 'rubber'), (0, 15, 'bare'), (38, 19, 'rubber')):
    tube(f, [(0, 28, z), (170, 32, z + 6), (330, 27, z - 7), (500, 28, z)], r, 5, (False, False))
beam('shell', [[(x, y, z) for y, z in ((10, -88), (46, -62), (48, 58), (10, 88))] for x in (196, 282)], wear=.9)

begin('trap_GratingSegment')
part('ink', [(0, 8, 640), (500, 8, 640), (500, 8, -640), (0, 8, -640)], [(0, 1, 2, 3)])
for i in range(4):
    x = 62 + 125 * i
    d = 26 if i == 2 else 0
    beam('shell' if i % 2 else 'ink', [[(x + dx + d * sin(pi * t), y - d * .7 * sin(pi * t), 640 - 1280 * t) for dx, y in ((-34, 12), (-22, 50), (22, 50), (34, 12))] for t in ((0, .4, .6, 1) if d else (0, 1))], wear=.7)
for s in (-1, 1):
    beam('cover' if s < 0 else 'shell', [[(x, y, s * z) for y, z in ((0, 675), (52, 662), (66, 610), (44, 575))][::s] for x in (0, 330 if s > 0 else 500)], wear=.8)
    part('pilot', [(194, 67, s * 611 + 14), (306, 67, s * 611 + 14), (306, 67, s * 611 - 14), (194, 67, s * 611 - 14)], [(0, 1, 2, 3)])
    part('ink', [(180, 66, s * 611 + 26), (320, 66, s * 611 + 26), (320, 66, s * 611 - 26), (180, 66, s * 611 - 26)], [(0, 1, 2, 3)])

begin('trap_JetBlock')
# A row of nozzles in a broken housing: open where the jet leaves.
rows = []
for z, k in ((-730, .8), (-690, 1), (-140, 1), (-110, .92), (260, .92), (290, 1), (690, 1), (730, .74)):
    rows.append([(-529 + (1 - k) * 80, 0, z), (-20, 0, z), (0, 150 * k, z), (-60, 250 * k, z), (-250, 300 * k, z), (-470 + (1 - k) * 80, 210 * k, z)])
beam('ink', rows, wear=.5, chips=(2, 3, 4))
for i, (z, w) in enumerate(((-500, 380), (-70, 330), (520, 390))):
    with at(-260, 292, z, rx=-pi / 2, ry=0):
        plate('shell' if i % 2 == 0 else 'cover', [(190, -w / 2), (210, w / 2 - 30), (-160, w / 2), (-190, -w / 2 + 40)], 40, 11, .8, most=0, sunk=9 if i == 0 else 0)
for i in range(5):
    z = -560 + 280 * i
    with at(0, 122, z, rz=0 if i != 3 else -.12):
        lathe('ink', [(-90, 92), (-30, 98), (0, 74), (34, 82), (50, 62), (20, 44), (-20, 40)], 9, 'x', caps=(False, False))
        lathe('bare', [(6, 85), (22, 85)], 9, 'x', caps=(False, False))
        part('ink', [(-10, 46 * cos(tau * q / 6), 46 * sin(tau * q / 6)) for q in range(6)], [tuple(range(6))])
for i in range(6):
    if i == 3:
        continue
    z = -640 + 230 * i
    part('mark', [(-34, 214, z), (-34, 214, z + 90), (-86, 262, z + 140), (-86, 262, z + 50)], [(0, 1, 2, 3), (3, 2, 1, 0)])
for j in range(2):
    hose([(-420, 230, -640 + 90 * j), (-520, 300 - 40 * j, -300), (-440, 330 - 40 * j, 120), (-500, 240, 640 - 120 * j)], 28 - 7 * j, 5, 3, 'rubber', rings=5 if not j else 0)

begin('trap_WirePost')
beam('ink', [[(x * k, y, z * k) for x, z in ((-169, -110), (-60, -169), (110, -150), (169, 0), (110, 150), (-60, 169), (-169, 110))][::-1] for y, k in ((0, 1), (30, .94), (56, .6))], wear=.9)
for k in range(3):
    with at(ry=tau * k / 3 + .5):
        beam('shell', [[(-w, y, z - d), (w, y, z - d), (w * .7, y + d, z + d * .5), (-w * .7, y + d, z + d * .5)] for y, z, w, d in ((20, 128, 34, 24), (170, 82, 28, 26), (330, 62, 20, 18))], wear=.9)
lathe('ink', [(40, 60), (300, 46), (390, 58)], 7)
for y, r in ((250, 84), (290, 92), (330, 84)):
    lathe('ceramic', [(y - 16, r * .7), (y, r), (y + 16, r * .7)], 9, caps=(True, True))
# The emitter looks at the other post at beam height.
with at(0, 450, 0):
    beam('shell', [[(x, y * k, z * k) for y, z in ((-70, -66), (62, -74), (96, 0), (62, 74), (-70, 66))] for x, k in ((-150, .55), (-110, .95), (40, 1), (76, .8))], wear=.9)
    lathe('bare', [(60, 56), (90, 62), (120, 40), (150, 44), (170, 26), (200, 20)], 8, 'x', caps=(False, True))
    hose([(-140, 20, 0), (-190, -100, 40), (-120, -300, 90), (-70, -400, 120)], 16, 5, 3)


def pipe_foot():
    lathe('ink', [(0, 260), (34, 260), (48, 236)], 14, caps=(False, True))
    for k in range(5):
        with at(ry=tau * k / 5 + .3):
            if k != 2:
                with at(0, 46, 205, rx=-pi / 2):
                    bolt(0, 0, 0, 24, 22, 'bare', 6)
            beam('shell' if k % 2 else 'cover', [[(-w, y, z - 18), (w, y, z - 18), (w * .7, y, z + 18), (-w * .7, y, z + 18)] for y, z, w in ((40, 206, 40), (150, 142, 28))], wear=.9)


begin('trap_BrokenPipe')
pipe_foot()
n = 12
rows = []
for y, r in ((40, 132), (240, 132), (260, 146), (300, 146), (316, 132)):
    rows.append([(r * sin(tau * i / n), y, r * cos(tau * i / n)) for i in range(n)])
rows.append([(136 * sin(tau * i / n), 380 + 120 * chance(i, 3), 136 * cos(tau * i / n)) for i in range(n)])
grid('shell', rows, caps=(False, False))
grid('ink', [[(x * .86, y - 4, z * .86) for x, y, z in r][::-1] for r in (rows[-1], rows[0])][::-1], caps=(False, False))
for i in range(n):
    if i % 3 != 1:
        a, b = rows[-1][i], rows[-1][(i + 1) % n]
        part('bare', [a, b, (b[0] * .88, b[1] - 3, b[2] * .88), (a[0] * .88, a[1] - 3, a[2] * .88)], [(0, 1, 2, 3), (3, 2, 1, 0)])
lathe('bare', [(120, 140), (130, 152), (160, 152), (170, 140)], 12, caps=(False, False))
# The piece that broke off lies beside it, held by a strap.
with at(330, 66, 60, rx=pi / 2, rz=.5):
    lathe('cover', [(-110, 66), (-90, 74), (90, 74), (120, 60)], 8, caps=(True, True))
hose([(60, 150, 120), (150, 330, 150), (240, 260, 120), (330, 110, 80)], 18, 5, 3)
torn([(-60, 330, -90), (-90, 470, -130), (-160, 440, -200)], 16, wires=2, steps=3, n=4)

begin('trap_CoolantPipe')
pipe_foot()
lathe('shell', [(40, 128), (380, 128), (400, 170), (470, 176), (508, 160)], 12, caps=(False, True))
# The lit column: glass over the coolant, held by four bent ribs.
lathe('arc', [(508, 118), (800, 122), (1100, 116), (1165, 124)], 12, caps=(False, False))
for k in range(4):
    a = tau * k / 4 + .4
    tube('ink' if k else 'bare', [(150 * sin(a), 470, 150 * cos(a)), (176 * sin(a + .1), 700, 176 * cos(a + .1)), (150 * sin(a + .2), 960, 150 * cos(a + .2)), (150 * sin(a + .2), 1200, 150 * cos(a + .2))], 22, 4, (False, False))
lathe('arc', [(826, 140), (836, 146), (860, 146), (870, 140)], 12, caps=(False, False))
lathe('ink', [(1165, 160), (1190, 182), (1270, 176), (1300, 130)], 12, caps=(True, True))
beam('cover', [[(x * k, y, z * k) for x, z in ((-170, -120), (140, -150), (190, 40), (60, 180), (-150, 140))][::-1] for y, k in ((1290, .9), (1330, 1), (1430, .86), (1470, .5), (1496, .4))], wear=.8)
hose([(-120, 200, -110), (-250, 420, -160), (-240, 900, -120), (-130, 1240, -110)], 26, 5, 3, rings=6)
hose([(130, 1330, 100), (240, 1200, 150), (200, 760, 190), (130, 420, 130)], 18, 5, 3)

begin('trap_SlagCanister')
lathe('ink', [(0, 330), (30, 360), (80, 352), (100, 300)], 14, caps=(False, False))
lathe('danger', [(90, 262), (430, 268)], 14, caps=(False, False))
lathe('danger', [(630, 268), (820, 262), (900, 200), (930, 120)], 14, caps=(False, True))
lathe('ink', [(430, 250), (630, 250)], 14, caps=(False, False))
for k in range(5):
    a = tau * k / 5
    bend_ = 26 if k == 3 else 0
    tube('shell', [(330 * sin(a), 60, 330 * cos(a)), ((324 + bend_) * sin(a), 460, (324 + bend_) * cos(a)), (316 * sin(a), 820, 316 * cos(a)), (210 * sin(a), 940, 210 * cos(a))], 26, 5, (True, True))
for y, r in ((250, 330), (760, 326)):
    lathe('cover', [(y - 20, r - 16), (y - 12, r + 8), (y + 14, r + 8), (y + 22, r - 16)], 14, caps=(False, False))
for i in range(5):
    a = tau * i / 5 + .5
    q = [(271 * sin(a + d), y, 271 * cos(a + d)) for d, y in ((-.14, 310), (.10, 310), (.22, 400), (-.02, 400))]
    part('mark', q, [(0, 1, 2, 3)])
lathe('bare', [(920, 84), (980, 84), (990, 110), (1014, 104), (1028, 60)], 9)
hose([(70, 960, 30), (230, 980, 100), (330, 800, 140), (260, 620, 150)], 20, 5, 3)
torn([(-100, 900, 130), (-190, 960, 200), (-250, 860, 240)], 15, wires=2, steps=2, n=4)
