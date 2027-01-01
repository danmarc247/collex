"""Repair scrap, rack status lights, the cache lock and its suspended reward."""
from math import cos, pi, sin, tau

from bench import at, begin, bolt, grid, lathe, plate, tube
from forms import lump

begin('detail_debris')
for i, (x, z, a) in enumerate([(-145, 52, .43), (140, -99, -.58), (19, 173, 2.22), (-88, -136, 1.91)]):
    with at(x, 8+i*5, z, ry=a):
        grid('shell' if i%2 else 'bare',
             [[(u, y+rise, w) for y, w in ((-6, -39), (12, -32), (0, 31), (-6, 43))]
              for u, rise in ((-171, 0), (64, 0), (133, 16))])
tube('rubber', [(-255, 12, -78), (-103, 53, -67), (38, 46, 99), (142, 12, 144)], 9, 5)

begin('detail_pad')
lathe('rubber', [(-10, 953), (1, 960), (8, 918), (8, 811), (5, 789)], 32)
for i in range(16):
    with at(ry=i*tau/16):
        with at(0, 9, 864, rx=-pi/2):
            plate('bare' if i%4 == 0 else 'shell',
                  [(-105, -24), (83, -24), (109, 24), (-76, 24)], 4, 2, .5)
        if i%4 == 0:
            lump('mark', 132, 8, 864, 24, 6, 57, True)

begin('detail_beacon', suspended=True)
lathe('lamp', [(-40, 54), (-31, 55), (-11, 33), (17, 48), (35, 40), (40, 22)], 8, caps=(True, True))

begin('detail_bay', suspended=True)
for i in range(3):
    with at((i-1)*113, 0, -69):
        plate('signal', [(-54, -27), (32, -27), (54, -6), (54, 27), (-54, 27)],
              138, 8, 0, back=True)

begin('detail_pip', suspended=True)
with at(z=-11):
    plate('lamp', [(-17, -23), (7, -23), (17, -9), (17, 23), (-17, 23)], 22, 4, 0, back=True)

begin('detail_lamp', suspended=True)
lathe('pilot', [(-25, 45), (-16, 45), (-7, 29), (12, 39), (24, 26)], 9, caps=(True, True))

begin('detail_lock', suspended=True)
with at(z=-63):
    plate('mark', [(-209, -97), (-156, -169), (174, -169), (209, -101),
                   (209, 166), (-209, 166)], 119, 18, .77, back=True, most=0)
bolt(0, 26, 55, 62, 18, 'ink', 8)
lump('ink', 0, -111, 64, 42, 114, 18, True)
for s in (-1, 1):
    lump('bare', s*165, -102, 59, 27, 216, 18, True)

begin('detail_shackle', suspended=True)
path = [(140, -24, 0)] + [(140*cos(i*pi/10), 140*sin(i*pi/10), 0) for i in range(11)] + [(-140, -24, 0)]
tube('bare', path, lambda t: 39 if t < .1 or t > .9 else 32, 7)

begin('detail_prize', suspended=True)
lathe('pilot', [(-200, 8), (-23, 164), (18, 164), (199, 9)], 6, caps=(True, True))
for i in range(3):
    with at(ry=i*tau/3):
        tube('bare', [(0, -99, 87), (0, -17, 161), (0, 37, 159), (0, 83, 106)], 14, 3)
