"""Devices of the enemies' traps. What glows keeps its place and outline, because players read the danger from it;
the hardware around it is a cracked, scaled machine. `economy_` versions show the same light with a plain body."""
from math import cos, pi, sin, sqrt, tau

from bench import *


def hexagon(r, y, k=1.0, turn=0.0):
    """Corners on the z axis, like the cells of the floor."""
    return [(r * k * sin(turn + tau * i / 6), y, r * k * cos(turn + tau * i / 6)) for i in range(6)]


def card(finish, pts):
    """A flat lamp, seen from its front."""
    part(finish, pts, [tuple(range(len(pts)))])


def crystal(finish, r, y0, y1, belt, n=5, squash=.8, skew=0.0, base=.35):
    rows = [[(k * r * cos(tau * i / n + t) + sx, y, k * r * sin(tau * i / n + t) * squash) for i in range(n)][::-1] for y, k, t, sx in ((y0, base, 0, 0), (belt, 1, .2, 0), (belt + (y1 - belt) * .55, .62, .34, skew * .6), (y1, .06, .4, skew))]
    grid(finish, rows)


# ---- the wall that rises out of the floor, one per closed cell
begin('trap_column')
grid('ink', [hexagon(590, 0), hexagon(590, 90), hexagon(520, 130), hexagon(500, 1190), hexagon(540, 1240)], caps=(False, False))
for i in range(6):
    with at(ry=tau * i / 6 + pi / 6):
        # Two plates per side that lap over each other; their seam jumps from side to side.
        seam = 560 + 170 * (i % 3) - 90 * (i % 2)
        with at(z=440, y=0):
            plate('cover' if i % 2 else 'shell', [(250, 96), (250, seam - 20), (170, seam + 40), (-250, seam + 40), (-250, 96)], 46, 11, .6, most=0)
            plate('shell' if i % 2 else 'cover', [(244, seam + 10), (244, 1220), (-244, 1220), (-244, seam + 70), (-170, seam + 70), (-120, seam + 10)], 30, 9, .6, most=0)
            if i in (0, 2, 5):
                with at((-1) ** i * 60, 300, 46):
                    louvres(210, 150, 3, 16)
            else:
                part('mark', [(-150, 210, 48), (-60, 210, 48), (0, 330, 48), (-90, 330, 48)], [(0, 1, 2, 3)])
                part('mark', [(-20, 210, 48), (70, 210, 48), (130, 330, 48), (40, 330, 48)], [(0, 1, 2, 3)])
rows = [hexagon(1, y, r) for y, r in ((1286, 560), (1290, 578), (1314, 578), (1318, 560))]
grid('signal', rows, caps=(False, False))
grid('ink', [hexagon(566, 1236), hexagon(590, 1262), hexagon(566, 1290)], caps=(False, False))
beam('shell', [hexagon(1, y, r) for y, r in ((1314, 572), (1340, 590), (1398, 566), (1420, 470))], wear=.8, caps=(True, True))
for i in range(3):
    with at(ry=tau * i / 3 + .5):
        beam('ink', [[(x * k, y, 150 + z * k) for x, z in ((-150, -90), (150, -90), (190, 60), (90, 190), (-90, 190), (-190, 60))][::-1] for y, k in ((1418, 1), (1452, .9), (1469, .6))], wear=.4)
begin('economy_trap_column')
grid('shell', [hexagon(590, 0), hexagon(500, 120), hexagon(490, 1250)], caps=(False, False))
grid('signal', [hexagon(578, 1286), hexagon(578, 1318)], caps=(False, False))
grid('ink', [hexagon(590, 1318), hexagon(480, 1469)])


# ---- the lance: its beam leaves the lens at y .95, z .42
def lens(z, r, n):
    part('signal', [(r * cos(tau * i / n), 950 + r * sin(tau * i / n), z) for i in range(n)], [tuple(range(n))])


begin('trap_emitter')
for k in range(3):
    with at(ry=tau * k / 3 + pi):
        rows = []
        for t, w, h in ((0, 100, 80), (.35, 74, 96), (.7, 58, 74), (1, 46, 50)):
            y, z = 26 + 560 * t ** 1.4, 400 - 330 * t
            rows.append([(-w, y - h * .3, z - 20), (w, y - h * .3, z - 20), (w * .7, y + h * .5, z + 46 * (1 - t) + 16), (-w * .7, y + h * .5, z + 46 * (1 - t) + 16)])
        beam('shell' if k else 'cover', rows, wear=.9)
        with at(0, 0, 398):
            beam('ink', [[(x * j, y, z * j) for x, z in ((-120, -70), (120, -70), (90, 60), (-90, 60))][::-1] for y, j in ((0, 1), (30, .9), (62, .5))], wear=.6)
lathe('ink', [(330, 80), (360, 130), (520, 140), (560, 96), (700, 90)], 9)
for y in (590, 640, 690):
    lathe('bare' if y == 640 else 'cover', [(y - 16, 104), (y - 6, 124), (y + 10, 124), (y + 18, 100)], 9, caps=(True, True))
# Barrel: a split housing over a cooled tube, the crown cut open.
o = [(-150, -120), (150, -120), (190, 10), (120, 150), (-120, 150), (-190, 10)]
beam('ink', [[(x * k, 950 + y * k, z) for x, y in o] for z, k in ((-420, .5), (-380, .8), (-120, .92), (60, .86), (120, .7))], wear=.5)
for i, (z0, z1, k) in enumerate(((-400, -190, 1.02), (-170, 20, 1.1))):
    top = [(-196, 6), (-126, 158), (126, 158), (196, 6)]
    rows = [[(x * j, 950 + y * j, z) for x, y in top] + [(x * j * .9, 950 + y * j * .9, z) for x, y in top[::-1]] for z, j in ((z0, k * .94), (z0 + 30, k), (z1, k * 1.02))]
    beam('shell' if i else 'cover', rows, wear=.8, chips=(1, 2))
with at(0, 950, 0):
    for i, z in enumerate((70, 140, 210, 280)):
        lathe('bare' if i == 2 else 'ink', [(z, 104), (z + 10, 134 - 8 * i), (z + 34, 134 - 8 * i), (z + 46, 100)], 10, 'z', caps=(False, False))
    lathe('shell', [(320, 98), (340, 126), (430, 118), (458, 96), (420, 86)], 12, 'z', caps=(False, False))
    lathe('ink', [(410, 90), (412, 40)], 12, 'z', caps=(False, False))
lens(418, 84, 12)
hose([(-110, 360, -110), (-240, 560, -230), (-220, 820, -330), (-90, 930, -400)], 28, 5, 3, rings=4)
hose([(120, 400, -60), (240, 620, -80), (230, 850, 40), (130, 880, 190)], 20, 5, 3)
torn([(60, 1080, -300), (30, 1118, -250), (110, 1100, -170)], 13, wires=2, steps=2, n=4)
begin('economy_trap_emitter')
grid('shell', [[(-300, 0, -260), (300, 0, -260), (120, 0, 400), (-120, 0, 400)][::-1], [(-90, 600, -90), (90, 600, -90), (90, 600, 90), (-90, 600, 90)][::-1]], caps=(False, False))
grid('ink', [[(x * k, 950 + y * k, z) for x, y in o] for z, k in ((-458, .6), (-200, 1), (100, .9), (416, .55))], caps=(True, False))
lens(418, 84, 8)

# ---- plates on enemies. Outlines and lit strokes as before; every plate has a bruise of its own.
def plates(name, width, y0, y1, faces, far, body):
    begin(('economy_' if far else '') + name)
    for i, (x, z, yaw) in enumerate(faces):
        with at(x, 0, z, ry=yaw):
            body(i, width, y0, y1, far)


def fan(count, radius, step, z0=0.0):
    out = []
    for i in range(count):
        a = (i - (count - 1) / 2) * step
        out.append((radius * sin(a), radius * cos(a) + z0, a))
    return out


def mirror(i, w, y0, y1, far):
    o = [(w / 2, y0 + 40), (w / 2, y1 - 40), (w / 2 - 40, y1), (-w / 2, y1), (-w / 2, y0), (w / 2 - 50, y0)]
    if far:
        part('bare', [(x, y, 20) for x, y in o], [tuple(range(6))])
        part('ink', [(x, y, 0) for x, y in o][::-1], [tuple(range(6))])
    else:
        plate('ink', o, 34, 10, .7, most=0, back=True)
        with at(0, (y0 + y1) / 2 - 20, 34):
            cracked(w - 60, y1 - y0 - 120, 3 + i, gone=1 if i == 1 else 0, finish='bare', z=6)
        with at(0, y0 + 20, 20):
            beam('shell', [[(u, v, z) for v, z in ((-30, -20), (-30, 34), (24, 40), (50, 16))] for u in (-w / 2 - 8, w / 2 - 30)], wear=.8)
    card('signal', [(-w * .36, y1 - 31, 46), (w * .36, y1 - 31, 46), (w * .36, y1 - 17, 46), (-w * .36, y1 - 17, 46)])


def front(i, w, y0, y1, far):
    h = y1 - y0
    o = [(w / 2, y0 + 90), (w / 2 - 20, y1 - 60), (w / 2 - 80, y1), (-w / 2 + 30, y1), (-w / 2, y1 - 110), (-w / 2, y0 + 40), (-w / 2 + 70, y0)]
    if far:
        part('shell', [(x, y, 34) for x, y in o], [tuple(range(7))])
        part('ink', [(x, y, 0) for x, y in o][::-1], [tuple(range(7))])
    else:
        plate('ink', o, 40, 12, .7, most=0, back=True)
        for s in (-1, 1):
            q = [(s * 60, y0 + 150), (s * (w / 2 - 34), y0 + 210), (s * (w / 2 - 44), y1 - 130 - 60 * ((i + s) % 2)), (s * 60, y1 - 70)]
            with at(z=38):
                plate('shell' if (i + s) % 2 else 'cover', q if s > 0 else q[::-1], 30, 9, .7, most=0)
        for j in range(3):
            y = y0 + 330 + 74 * j
            s = 1 if (i + j) % 3 else -1
            part('mark', [(s * 104 - 32, y, 70), (s * 104 + 32, y, 70), (s * 104 + 46, y + 34, 70), (s * 104 - 18, y + 34, 70)], [(0, 1, 2, 3)])
        with at(0, y1 - 24, 36):
            box('bare' if i == 2 else 'ink', w * .56, 60, 34, 9, .8)
        hose([(-w * .3, y0 + 60, 44), (-20, y0 + 20, 72), (w * .28, y0 + 110, 50)], 14, 4, 2)
    card('signal', [(-24, y0 + 215, 52), (24, y0 + 215, 52), (24, y1 - 215, 52), (-24, y1 - 215, 52)])


def shield(i, w, y0, y1, far):
    o = [(w / 2, y0 + 60), (w / 2 - 14, y1 - 60), (w / 2 - 90, y1), (-w / 2 + 40, y1), (-w / 2, y1 - 90), (-w / 2 + 20, y0 + 20), (-w / 2 + 110, y0)]
    m = (y0 + y1) / 2
    if far:
        part('shell', [(x, y, 30) for x, y in o], [tuple(range(7))])
    else:
        plate('ink', o, 34, 11, .7, most=0, back=True)
        with at(z=32):
            plate('shell' if i else 'cover', [(w / 2 - 50, m + 50), (w / 2 - 60, y1 - 70), (-w / 2 + 70, y1 - 36), (-w / 2 + 60, m + 50)], 30, 9, .7, most=0)
            plate('cover' if i else 'shell', [(w / 2 - 60, y0 + 70), (w / 2 - 46, m - 50), (-w / 2 + 56, m - 50), (-w / 2 + 130, y0 + 40)], 24, 8, .7, most=0)
        for s in (-1, 1):
            bolt(s * w * .33, m + 90, 62, 16, 12, n=5)
    card('signal', [(-w * .36, m - 20, 50), (w * .36, m - 20, 50), (w * .36, m + 20, 50), (-w * .36, m + 20, 50)])


for far in (False, True):
    plates('trap_mirror', 480, 410, 1230, fan(3, 1000, .50), far, mirror)
    plates('trap_front', 470, 200, 1210, fan(4, 1020, .47), far, front)
    plates('trap_plate', 640, 460, 930, fan(2, 1010, .66), far, shield)

# ---- small things that float or are thrown: the light is most of them
for far in (False, True):
    e, n = ('economy_' if far else ''), 4 if far else 6
    begin(e + 'trap_prism')
    crystal('signal', 146, -200, 300, 40, n, .95, 24)
    if far:
        lathe('ink', [(-320, 40), (-200, 70)], 4)
    else:
        for k in range(3):
            a = tau * k / 3 + .4
            tube('bare', [(20 * cos(a), -316, 20 * sin(a)), (110 * cos(a), -230, 110 * sin(a)), (150 * cos(a), -90 + 50 * k, 150 * sin(a)), (118 * cos(a), 40 + 60 * k, 118 * sin(a))], lambda t: 17 * (1 - .6 * t), 4)
        lathe('shell', [(-320, 30), (-290, 66), (-240, 60), (-214, 36)], 7, caps=(True, True))
    begin(e + 'trap_shard')
    crystal('signal', 82, -160, 340, 30, 4 if far else 5, .85, 20, .2)
    if not far:
        for k in range(3):
            a = tau * k / 3
            with at(40 * cos(a), -20 + 60 * k, 40 * sin(a), rz=-.5 * cos(a), rx=.5 * sin(a)):
                crystal('bare', 26, -60, 90, -10, 3, 1, 0, .3)
    begin(e + 'trap_ice')
    crystal('signal', 92, 0, 800, 210, 4 if far else 6, .9, 34, .7)
    if not far:
        for k, (r, h) in enumerate(((70, 430), (80, 300), (66, 210))):
            a = tau * k / 3 + .6
            with at(r * cos(a) * .55, 0, r * sin(a) * .55, rz=-.22 * cos(a), rx=.22 * sin(a)):
                crystal('bare' if k == 1 else 'signal', 40, 0, h, h * .3, 4, .9, 8, .8)
    begin(e + 'trap_canister')
    lathe('signal', [(128, 118), (220, 126), (313, 118)], 6 if far else 12, caps=(False, False))
    if far:
        lathe('shell', [(0, 140), (128, 130)], 6)
        lathe('ink', [(313, 130), (400, 110), (489, 40)], 6)
    else:
        lathe('shell', [(0, 130), (16, 156), (88, 156), (128, 122)], 12)
        for k in range(5):
            if k != 3:
                a = tau * k / 5
                tube('ink', [(134 * sin(a), 90, 134 * cos(a)), (150 * sin(a), 220, 150 * cos(a)), (128 * sin(a), 350, 128 * cos(a))], 12, 4, (False, False))
        lathe('shell', [(312, 122), (336, 148), (372, 140), (400, 92), (410, 60)], 12, caps=(True, True))
        lathe('bare', [(404, 40), (450, 40), (456, 62), (489, 56)], 7)
        hose([(50, 440, 20), (130, 430, 60), (146, 330, 70), (120, 80, 100)], 13, 4, 2)

begin('trap_slab')
for s in (-1, 1):
    beam('shell' if s < 0 else 'cover', [[(x * k, y, z * k) for x, z in ((-59, s * 150), (59, s * 150), (50, s * 229), (-50, s * 229))][::(-s)] for y, k in ((0, 1), (60, 1), (90, .9), (640 + 60 * s, .84), (720 + 58 * s, .7))], wear=.9)
beam('ink', [[(x, y, z) for x, z in ((-59, -200), (59, -200), (59, 200), (-59, 200))][::-1] for y in (0, 70)], wear=.5)
part('ink', [(0, 70, -190), (0, 70, 190), (0, 700, 170), (0, 640, -170)], [(0, 1, 2, 3), (3, 2, 1, 0)])
for s in (-1, 1):
    # One slanted lit stroke on each face, as before.
    part('signal', [(s * 55, 414, -198), (s * 55, 436, -198), (s * 55, 452, 198), (s * 55, 430, 198)], [(0, 1, 2, 3)[::s]])
    part('mark', [(s * 52, 560, -90), (s * 52, 600, -90), (s * 52, 620, 60), (s * 52, 580, 60)], [(0, 1, 2, 3)[::s]])
torn([(0, 700, 40), (20, 740, 10), (-20, 770, -60)], 12, wires=2, steps=2, n=4)
begin('economy_trap_slab')
grid('shell', [[(x * k, y, z * k) for x, z in ((-59, -229), (59, -229), (59, 229), (-59, 229))][::-1] for y, k in ((0, 1), (780, .8))])
for s in (-1, 1):
    part('signal', [(s * 57, 414, -190), (s * 57, 436, -190), (s * 55, 452, 190), (s * 55, 430, 190)], [(0, 1, 2, 3)[::s]])

for far in (False, True):
    begin(('economy_' if far else '') + 'trap_chevron')
    for s in (-1, 1):
        o = [(0, 145), (s * 234, -60), (s * 234, -147), (0, 40)]
        rows = [[(x, 1, -z) for x, z in o], [(x * .96, 25, -z * .96) for x, z in o]]
        if far:
            part('signal', rows[1], [(0, 1, 2, 3)[::s]])
        else:
            grid('signal', rows, caps=(False, True))

begin('trap_hatch')
lathe('ink', [(0, 498), (40, 498), (66, 470), (74, 400)], 18, caps=(False, False))
for k in range(6):
    with at(ry=tau * k / 6 + .1):
        if k != 4:
            with at(0, 60, 440, rx=-pi / 2 + .12):
                plate('shell' if k % 2 else 'cover', [(-218, -40), (206, -48), (150, 96), (-150, 96)], 34, 10, .8, most=0)
        else:
            for j in range(3):
                hose([(-190, 60, 400 + 26 * j), (0, 84 - 8 * j, 440 + 22 * j), (190, 60, 410 + 24 * j)], 13, 4, 2)
    with at(ry=tau * k / 6 + .1 + pi / 6):
        with at(0, 74, 430, rx=-pi / 2):
            bolt(0, 0, 0, 22, 18, 'bare', 6)
ring_ = [(112, 316), (149, 300), (149, 262), (112, 250)]
lathe('signal', ring_, 24, caps=(False, False))
for k in range(5):
    with at(ry=tau * k / 5):
        part('ink' if k % 2 else 'cover', [(-140, 96, 246), (150, 104, 240), (30, 126, 20), (-20, 112, 40)], [(0, 1, 2, 3)])
lathe('ink', [(60, 316), (86, 240)], 12, caps=(False, True))
begin('economy_trap_hatch')
lathe('shell', [(0, 498), (90, 410), (100, 316)], 8, caps=(False, False))
lathe('signal', [(130, 316), (149, 280), (120, 250)], 8, caps=(False, False))
lathe('ink', [(100, 262), (101, 250)], 8)

begin('trap_anchor')
for k in range(3):
    with at(ry=tau * k / 3):
        beam('shell' if k else 'cover', [[(-w, y, z - d), (w, y, z - d), (w * .6, y + d * .5, z + d), (-w * .6, y + d * .5, z + d)] for y, z, w, d in ((8, 232, 70, 44), (60, 190, 50, 50), (200, 104, 40, 40), (380, 92, 30, 30), (470, 60, 20, 16))], wear=.9)
lathe('ink', [(40, 90), (120, 100), (300, 70), (380, 84), (396, 60)], 8)
lathe('signal', [(384, 58), (520, 50), (600, 60)], 8, caps=(False, False))
for k in range(4):
    if k != 2:
        a = tau * k / 4 + .5
        tube('bare', [(96 * sin(a), 360, 96 * cos(a)), (112 * sin(a), 500, 112 * cos(a)), (70 * sin(a), 640, 70 * cos(a))], 9, 4, (False, False))
lathe('shell', [(596, 70), (616, 92), (640, 80), (656, 40)], 8, caps=(True, True))
lathe('signal', [(656, 34), (700, 50), (740, 14)], 7)
hose([(-60, 100, -90), (-150, 240, -110), (-90, 400, -70)], 18, 5, 3)
begin('economy_trap_anchor')
lathe('shell', [(0, 260), (90, 110), (384, 60)], 5)
lathe('signal', [(384, 58), (600, 58)], 5, caps=(False, False))
lathe('signal', [(620, 60), (740, 10)], 4)

begin('trap_dish')
# A dish in five petals, one bent back; the needle in the middle is the lamp.
for k in range(5):
    a0, a1 = tau * k / 5 + .05, tau * (k + 1) / 5 - .02
    sag = -70 if k == 3 else 0
    rows = []
    for r, y in ((60, -40), (170, 20), (278, 110 + sag)):
        rows.append([(r * sin(a), y, r * cos(a)) for a in (a0, (a0 + a1) / 2, a1)])
    v = [p for r in rows for p in r]
    f = [(i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3) for i in range(2) for j in range(2)]
    part('shell' if k % 2 else 'cover', v, f)
    part('ink', [(x, y - 12, z) for x, y, z in v], [q[::-1] for q in f])
    tube('bare', [Vector(v[6]), Vector(v[7]), Vector(v[8])], 8, 4, (False, False))
lathe('ink', [(-299, 20), (-180, 44), (-60, 70), (-30, 70)], 7, caps=(True, True))
lathe('shell', [(-46, 78), (-10, 84), (40, 40), (66, 26)], 8)
lathe('signal', [(67, 25), (200, 22), (300, 14), (319, 4)], 6)
for k in range(3):
    a = tau * k / 3 + .3
    tube('ink', [(190 * sin(a), 30, 190 * cos(a)), (90 * sin(a), 150, 90 * cos(a)), (24 * sin(a), 190, 24 * cos(a))], 7, 3, (False, False))
begin('economy_trap_dish')
lathe('shell', [(-60, 70), (110, 278)], 8, caps=(True, False))
lathe('cover', [(110, 278), (-40, 60)][::-1], 8, caps=(False, False))
lathe('signal', [(67, 25), (319, 8)], 4)

begin('trap_coil')
lathe('ink', [(-100, 60), (-70, 74), (240, 46), (260, 60)], 8, caps=(True, True))
for i in range(6):
    y = -60 + 52 * i
    r = 92 - 6 * i
    with at(0, y, 0, rz=.10 if i == 3 else 0):
        lathe('bare' if i % 3 == 1 else 'cover', [(-15, r - 20), (-5, r), (8, r), (16, r - 22)], 9, caps=(False, False))
for s in (-1, 1):
    hose([(s * 60, -40, 0), (s * 176, 60, 20 * s), (s * 150, 210, 0), (s * 56, 270, 0)], 19, 5, 3)
lathe('shell', [(256, 58), (270, 72), (292, 50)], 8, caps=(True, True))
crystal('signal', 38, 291, 362, 322, 6, 1, 0, .8)
for k in range(3):
    a = tau * k / 3
    tube('ink', [(64 * sin(a), 266, 64 * cos(a)), (74 * sin(a), 350, 74 * cos(a)), (26 * sin(a), 422, 26 * cos(a))], lambda t: 13 * (1 - .5 * t), 4)
begin('economy_trap_coil')
lathe('shell', [(-100, 90), (100, 80), (270, 60)], 6)
lathe('signal', [(291, 38), (362, 20)], 5)
tube('ink', [(-176, 80, 0), (-60, 270, 0)], 18, 3)
tube('ink', [(176, 80, 0), (60, 270, 0)], 18, 3)
tube('ink', [(0, 270, 70), (0, 422, 20)], 12, 3)
