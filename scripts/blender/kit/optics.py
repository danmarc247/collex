"""Cut glass, projection machines and telemetry furniture at the existing sockets.
The view supplies the coloured light and the motion of the individual components."""
from math import cos, pi, sin, tau

from bench import at, begin, bolt, grid, lathe, louvres, plate, tube
from forms import lump


def prism(name, r, facets, lean, cuts):
    begin(name, suspended=True)
    # A knife edge under a wider, twisted crown. Separate vanes catch the outline
    # of each socket, from the fork of a wing marker to the deep-set boss seal.
    rows = []
    for y, width, offset in [(-1, .05, 0), (-.32, .61, .14), (.13, .86, 0), (.44, .64, .3), (1, .08, .31)]:
        row = []
        for i in range(facets):
            a = tau*i/facets + offset
            row.append((r*(width*sin(a)+lean*max(y, 0)**2), r*y, r*width*.91*cos(a)))
        rows.append(row)
    grid('glass', rows)
    for i in range(cuts):
        a = i*tau/cuts
        with at(ry=a):
            grid('signal', [[(r*(x+w*cos(j*pi/2)), r*y, r*w*sin(j*pi/2))
                             for j in range(4)]
                            for x, y, w in [(.29, -.74, .03), (.83, .06, .14), (.72, .79-i*.09, .025)]])


prism('d0_plinthPrism', 450, 7, .23, 3)
prism('d1_crystal', 997, 6, -.34, 2)
prism('d2_seal', 149, 5, 0, 4)
prism('d4_wingNode', 108, 4, .26, 2)
prism('d4_bossCore', 214, 8, -.19, 4)
prism('d5_zoneNode', 117, 5, -.11, 3)
prism('d5_core', 214, 9, .39, 5)

begin('d1_mBody', suspended=True)
with at(z=-421):
    plate('shell', [(-645, -2294), (496, -2294), (646, -2094), (646, 1920),
                    (404, 2295), (-424, 2295), (-645, 1940)], 671, 57, .7, back=True, most=900)
for s in (-1, 1):
    for i in range(3):
        lump('cover', 404*s, -2084+i*1400, 292, 414, 1358, 262, False, edge=34, sunk=45)
    with at(410*s, 1420, 412):
        louvres(285, 710, 7, 21, missing=(2,) if s < 0 else ())
    tube('bare', [(558*s, -1920, 416), (558*s, 1082, 416)], 17, 5)

begin('d1_floraStem', suspended=True)
lathe('ceramic', [(-499, 454), (-362, 311), (186, 72), (498, 18)], 7, caps=(True, True))
for i in range(5):
    with at(ry=i*tau/5):
        tube('cover', [(30, -398, 120), (0, -135, 250), (-62, 78, 368), (-94, 243+i*52, 420)],
             lambda t: 83*(1.04-t), 4, (False, True))

begin('d1_archSpan', suspended=True)
for i in range(8):
    grid('ceramic', [[(r*cos(t), r*sin(t), z)
                       for r, z in ((431, -46), (494, -68), (570, -37), (554, 53), (462, 68))]
                      for t in (i*pi/8+.004, (i+.5)*pi/8, (i+1)*pi/8-.004)])
tube('bare', [(453*cos(j*pi/18), 453*sin(j*pi/18), 69) for j in range(19)], 15, 5)

begin('d1_em', suspended=True)
lathe('ink', [(-674, 412), (-512, 402), (-362, 253), (212, 188),
              (401, 326), (583, 328), (674, 274)], 10, caps=(True, True))
for i in range(6):
    with at(ry=i*tau/6):
        tube('shell', [(0, -540, 368), (0, -212, 291), (0, 322, 267)], 34, 5)
lathe('bare', [(468, 344), (516, 354)], 10, caps=(True, True))

begin('d2_frame', suspended=True)
with at(z=-46):
    plate('shell', [(-1095, -543), (982, -543), (1096, -423), (1096, 543),
                    (-956, 543), (-1095, 419)], 91, 24, .65, back=True, most=520)
for s in (-1, 1):
    lump('ink', s*1020, -418, 50, 108, 847, 49, False, edge=12, sunk=13)
    for i in range(3):
        bolt(1018*s, 341*(i-1), 56, 22, 18)
    with at(0, 473*s, 47, rz=pi/2):
        louvres(75, 1864, 17, 21, missing=(3, 5, 14))

begin('d2_plaque', suspended=True)
with at(z=-24):
    plate('cover', [(-249, -386), (163, -386), (258, -276), (258, 386),
                    (-211, 386), (-249, 311)], 48, 9, .55, back=True, most=330)
for i in range(5):
    lump('bare', -13, -297+i*48, 30, 311-(i%3)*57, 14, 11, True, rz=.09)
bolt(158, 304, 21, 32, 15)

begin('d6_housing', suspended=True)
with at(z=-297):
    plate('shell', [(-1024, -44), (-911, -108), (881, -108), (1025, -34),
                    (1025, 109), (-1024, 109)], 565, 19, .8, back=True, most=520)
for s in (-1, 1):
    with at(762*s, -6, 266):
        louvres(316, 126, 5, 36)
    tube('ink', [(960*s, 62, -286), (960*s, -66, -268),
                 (960*s, -66, 269), (960*s, 58, 273)], 27, 6)

# Keep the entire back closed. This plate is seen from underneath.
begin('d7_baffle', suspended=True)
grid('ink', [[(-498, y, -495), (-498, y, 496), (499, y, 496), (499, y, -495)]
             for y in (-8, 68)])
for i in range(8):
    x = -433+i*123
    grid('shell', [[(x+u, y, z) for u, y in ((-43, -5), (-12, -74), (31, -72), (44, -6))]
                   for z in (-488, 489)])

for n, width in ((8, 116), (9, 108)):
    begin(f'd{n}_conduit', suspended=True)
    # A continuous fluted extrusion across the whole instance, with no end seams.
    edge = [(-width, -11), (-width, 1), (-width+17, 10)]
    for i in range(n-7):
        z = (i-(n-8)/2)*71
        edge.extend([(z-15, 10), (z-11, -1), (z+11, -1), (z+15, 10)])
    edge.extend([(width-16, 10), (width, 1), (width, -11)])
    grid('cover', [[(x, y, z) for z, y in edge] for x in (-499, 500)])
