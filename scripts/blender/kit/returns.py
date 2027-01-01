"""Two failed wall fittings. Keep the broken lamp at the spark emitter and the loose end clear of the floor."""
from bench import at, begin, bolt, box, hose, lathe, louvres, plate, torn, tube

for variant in (0, 1):
    begin('service_drop' + str(variant))
    side = 1 if variant else -1
    # A bent sheet held on by three bolts. Its missing corner exposes the leads.
    with at(0, 1110, -120):
        plate('shell', [(-426, -131), (-95, -196), (15, -147), (342, -147),
                        (440, 82), (398, 235), (-332, 235), (-440, 118)], 76, 11, .8, most=300)
    for x, y in ((-378, 1040), (357, 1170), (-289, 1280)):
        bolt(x, y, -39, 20, 19)
    with at(0, 1323, -9):
        box('ink', 714, 94, 72, 7)
    for i in range(5):
        with at((i - 2) * 132, 1330, 32, rz=.13 if i == 1 else 0):
            box('ink' if i == 1 + variant else 'lamp', 112, 28, 18, 0)
    # An exposed dial on one side and a buckled cover over the opposite coupling.
    for sign in (-1, 1):
        with at(sign * 199, 1102, 0):
            if sign == side:
                box('cover', 308, 262, 152, 15, .95)
                with at(0, 0, 78):
                    louvres(244, 181, 6, 27, 'shell', missing=(2 + variant,))
                continue
            lathe('ink', [(-54, 134), (26, 132), (65, 98)], 9, 'z')
            lathe('bare', [(44, 104), (66, 112), (89, 106)], 9, 'z')
            lathe('glass', [(90, 87), (94, 76)], 10, 'z')
            with at(-9, 12, 101, rz=-.86):
                box('mark', 13, 105, 12, 0)
    if variant:
        # A buckled pair of copper pipes and a cut sheath where the pressure relief blew.
        for x in (-1, 1):
            tube('bare', [(x * 211, 1016, 14), (x * 211, 813, 54),
                          (x * 137, 747, 68), (x * 119, 608 + 55 * x, 66)], 34, 7)
        torn([(111, 638, 68), (104, 451, 107), (142, 233, 62)], 24, n=5)
    else:
        hose([(-209, 1010, 0), (-316, 689, 40), (-274, 500, 48),
              (-81, 451, 81), (24, 951, 14)], 28, 6, 3, rings=2, ring='bare')
        torn([(202, 1024, 17), (263, 797, 64), (188, 619, 53)], 32, n=5)
    # The detached inspection hatch lands on one folded rim.
    with at(-54 * side, 25, 99, rx=-1.38, ry=.23 * side):
        plate('cover', [(-211, -96), (118, -96), (201, -32), (144, 126),
                        (-32, 113), (-63, 54), (-154, 102)], 21, 6, .9, most=170)
