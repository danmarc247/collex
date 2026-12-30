"""Office chair, locker and cart: `<kind><variant>` near and `economy_<kind><variant>` far away.
The far version keeps the outline and the lit area and stays below 133 triangles."""
from math import cos, pi, sin, tau

from bench import *
from forms import lit, lump, pair, rod


def office_chair(v, far):
    for k in range(3 if far else 5):
        a = tau * k / (3 if far else 5) + .3
        rod('shell' if k % 2 else 'ink', [(30 * sin(a), 120, 30 * cos(a)), (150 * sin(a), 90, 150 * cos(a)), (240 * sin(a), 36, 240 * cos(a))], 22, far, 5, 2)
        if not far:
            with at(238 * sin(a), 28, 238 * cos(a), ry=a):
                lathe('rubber', [(-20, 20), (-12, 27), (12, 27), (20, 20)], 7, 'x', caps=(True, True))
    lathe('ink', [(100, 44), (250, 40), (262, 26), (420, 26)], 4 if far else 8, caps=(False, False))
    lump('cover', 0, 420, 10, 440, 60, 420, far, sunk=0)
    rod('ink', [(0, 420, -170), (0, 560, -262), (20 * v, 760, -240), (0, 960, -170)], 30, far, 6, 2)
    for i in range(1 if far else 4):
        if not far and v and i == 2:
            continue
        w = 200 - 18 * i
        y = 540 + 112 * i
        with at(0, y, -190 + 16 * i, rx=-.12 + .08 * i):
            if far:
                part('shell', [(-190, 0, 20), (190, 0, 20), (130, 430, 40), (-130, 430, 40)], [(0, 1, 2, 3), (3, 2, 1, 0)])
            else:
                plate('shell' if i % 2 else 'cover', [(w, 0), (w - 24, 98), (-w + 24, 98), (-w, 0)], 34, 9, .7, most=140, bend=lambda x, y: 36 * (x / 200) ** 2, back=True)
    for s in (-1, 1):
        if s > 0 and v:
            continue
        rod('ink', [(s * 190, 440, -40), (s * 262, 520, -30), (s * 250, 640, 0)], 14, far, 5, 2)
        lump('rubber', s * 250, 640, 20, 60, 30, 220, far)


def locker(v, far):
    rows = [[(x, y, z) for x, z in ((-735 * k, -243), (735 * k, -243), (735 * k, 150), (-735 * k, 150))][::-1] for y, k in ((0, 1), (1750, .98), (1840, .9))]
    # Far away the ink stays small, so that a white Zone keeps it dark.
    grid('cover' if far else 'ink', rows)
    for i, (x, w, y0, y1) in enumerate(((-490, 440, 60, 1700), (-20, 460, 130, 1790), (480, 450, 60, 1620))):
        if v and i == 1:
            # Forced open: the lid leans out, hoses and a rail inside.
            with at(x - w / 2 + 10, y0, 170, ry=-.95):
                lump('shell', 130, 0, 0, 280, y1 - y0 - 200, 40, far, rz=-.02, sunk=8)
            if not far:
                for j in range(3):
                    hose([(x - 130 + 100 * j, 1700, 160), (x - 90 + 90 * j, 1200, 210), (x - 150 + 130 * j, 700, 190), (x - 60 + 40 * j, 200, 220)], 24 - 5 * j, 5, 3, rings=6 if not j else 0)
                rod('bare', [(x - 200, 1560, 180), (x + 200, 1540, 180)], 14, far)
            continue
        with at(x, 0, 140):
            if far:
                part('shell', [(-w / 2, y0, 120), (w / 2, y0, 120), (w / 2, y1, 70), (-w / 2, y1, 70)], [(0, 1, 2, 3)])
                part('shell', [(-w / 2, y1, 70), (w / 2, y1, 70), (w / 2, y1, 0), (-w / 2, y1, 0)], [(0, 1, 2, 3)])
                part('ink', [(-w * .3, y1 - 370, 96), (w * .24, y1 - 370, 96), (w * .24, y1 - 170, 88), (-w * .3, y1 - 170, 88)], [(0, 1, 2, 3)])
            else:
                m = y0 + (y1 - y0) * (.42 if i else .6)
                bow = lambda a, b, w=w: 70 * (1 - (2 * a / w) ** 2)
                plate('cover' if i % 2 else 'shell', [(w / 2 - 8, m + 14), (w / 2 - 40, y1), (-w / 2 + 40, y1), (-w / 2 + 8, m + 14)], 44, 13, .6, most=w / 3, bend=bow)
                plate('shell' if i % 2 else 'cover', [(w / 2 - 8, y0 + 40), (w / 2 - 8, m + 36), (-w / 2 + 8, m + 36), (-w / 2 + 8, y0), (w / 2 - 70, y0)], 66, 13, .7, most=w / 3, bend=bow)
                with at(-30, y1 - 270, 116):
                    louvres(w * .5, 190, 4, 20, missing=(2,) if i else ())
                with at(w * .28, m - 170, 118):
                    box('bare', 50, 210, 40, 9, .3)
                bolt(-w * .32, y0 + 90, 104, 16, 12)
    if v:
        lit('pilot', -472, 1447, -460, 1457, 300)
    if not far:
        hose([(700, 100, 100), (740, 700, 60), (690, 1300, 120), (600, 1800, 60)], 26, 5, 4, rings=7)
        lump('ink', 480, 1640, -40, 400, 200, 330, far)


def cart(v, far):
    with at(y=250, rx=-pi / 2):
        o = [(596, -260), (596, 300), (480, 341), (-540, 341), (-596, 260), (-596, -341), (500, -341)]
        if far:
            part('shell', [(x, y, 60) for x, y in o], [tuple(range(7))])
        else:
            plate('shell', o, 60, 15, .9, most=0)
    lump('ink', 0, 160, 0, 1050, 100, 420, far)
    for s, e in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
        with at(s * 440, 100, e * 250, ry=.25 * s * e if v else 0):
            lathe('rubber', [(-36, 88), (36, 88)] if far else [(-36, 70), (-28, 94), (28, 94), (36, 70)], 5 if far else 10, 'z', caps=(True, True))
            if not far:
                lathe('bare', [(-42, 34), (42, 34)], 6, 'z', caps=(True, True))
                beam('cover', [[(x, y, z) for x, z in ((-50, -50), (50, -50), (50, 50), (-50, 50))][::-1] for y in (96, 160)], wear=.6)
    if v:
        lump('cover', -150, 310, -10, 560, 460, 470, far, .06, sunk=20)
        lit('pilot', -134, 829, -122, 839, 282) if far else None
        if not far:
            with at(-150, 540, 236, ry=.06):
                louvres(330, 190, 4, 22)
            lump('ink', -150, 770, 60, 260, 90, 260, far)
            lit('pilot', -134, 829, -122, 839, 192)
        for s in (-1, 1):
            with at(330, 310, 130 * s):
                lathe('shell', [(0, 112), (470, 90)] if far else [(0, 100), (30, 112), (420, 112), (480, 60)], 5 if far else 10)
    else:
        with at(-120, 520, 0, ry=.12):
            lathe('cover', [(-330, 205), (330, 205)] if far else [(-330, 120), (-320, 215), (-180, 190), (180, 190), (320, 215), (330, 120)], 6 if far else 12, 'x', caps=(True, True))
            for i in range(0 if far else 5):
                lathe('rubber', [(-160 + 66 * i, 196), (-140 + 66 * i, 216), (-110 + 66 * i, 216), (-96 + 66 * i, 196)], 12, 'x', caps=(False, False))
        lump('ink', 380, 310, -60, 300, 250, 400, far, -.1, sunk=16)
        if not far:
            hose([(60, 700, 60), (200, 780, 160), (330, 600, 230), (420, 330, 260)], 22, 5, 3)
    for s in (-1, 1):
        rod('bare', [(560, 280, s * 280), (600, 700, s * 270), (590, 1000, s * 200)], 18, far, 5, 2)
    rod('bare', [(592, 1004, -210), (612, 1004, 0), (592, 1004, 210)], 18, far, 5, 2)


for kind, make in dict(office_chair=office_chair, locker=locker, cart=cart).items():
    pair(kind, make)
