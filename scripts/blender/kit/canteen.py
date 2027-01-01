"""Factory canteen. Sled and folding seats, a vending unit with a loose reader and a pressure dispenser."""
from bench import at, bolt, grid, lathe, louvres, plate, tube
from forms import bands, lit, lump, pair, rod


def chair(v, far):
    for s in (-1, 1):
        x = s * 190
        if v:
            for z in (-1, 1):
                rod('shell', [(x, 12, 193*z), (x, 245, -9*z), (x, 462, -174*z)], 16, far)
        else:
            tube('shell', [(x, 418, -174), (x, 8, -174), (x, 8, 170), (x, 418, 170)],
                 18, 3 if far else 7, (False, False))
        rod('cover', [(x, 437, -123), (x, 608, -170), (x*.91, 861, -189)], 17, far)
        if not far:
            with at(x, 245 if v else 33, 0, ry=s*1.57):
                bolt(0, 0, 11, 24)
            lump('rubber', x, 429, 0, 44, 64, 377, False)
    lump('shell', 0, 419, 0, 446, 53, 444, far)
    for i in range(1 if far else 3):
        with at(0, 475, 0 if far else 127*(i-1), rx=-1.571):
            lump('rubber', 0, -181 if far else -57, 0, 350, 362 if far else 114, 39, far, edge=7)
    for i in range(1 if far else 3):
        y = 597 if far else 597 + 108*i
        h = 317 if far else 97
        with at(0, y, -191, rx=-.05):
            if far:
                grid('cover', [[(-211, b, -12), (-211, b, 25), (211, b, 25), (211, b, -12)] for b in (0, h)])
            else:
                plate('cover' if v else 'shell', [(-207, 0), (207, 0), (218, h-22), (172, h), (-193, h)],
                      32, 7, .8, back=True, bend=lambda x, y: 54*(x/217)**2, most=0)
                if v and i == 1:
                    lit('mark', -74, 34, 79, 60, 42, -8)


def vending(v, far):
    # The casing has a pitched top and a recess below the delivery flap.
    grid('shell', [[(-w, y, -392), (-w, y, z), (w, y, z), (w, y, -392)]
                   for w, y, z in ((413, 4, 314), (466, 239, 363), (466, 1830, 363), (386, 1970, 285))])
    lump('cover', 0, 249, 385, 853, 1531, 140, far, edge=26, sunk=12)
    lump('ink', 0, 326, 458, 676, 339, 50, far, edge=21)
    lump('shell', 0, 474, 491, 592, 149, 33, far, rx=.04 if v else .28)
    lump('ink', 237, 772, 471, 183, 273, 65, far)
    lit('signal', 199, 886, 310, 919, 508)
    if v:
        with at(0, 1585, 446):
            lathe('ink', [(0, 192), (44, 165), (54, 140)], 7 if far else 18, 'z')
            lathe('lamp', [(55, 59), (69, 65)], 6 if far else 15, 'z')
        if not far:
            with at(-116, 1131, 456):
                louvres(494, 387, 8, 41, missing=(2,))
            for s in (-1, 1):
                bolt(302*s, 1585, 450, 41, 22)
    else:
        lump('ink', -108, 1040, 457, 514, 602, 78, far, edge=23)
        bands('signal', -311, 1111, 87, 1493, 505, 19, far, 11)
        rod('rubber', [(159, 1502, 458), (130, 1200, 538), (324, 1160, 551),
                       (324, 1473, 460)], 17, far, steps=5)
        if not far:
            lump('cover', 251, 1433, 486, 247, 126, 117, False, rz=-.09)
            with at(-117, 868, 456):
                louvres(398, 237, 5, 35)
    if not far:
        # The roof is the first surface the play camera sees. Keep a plenum
        # on the broken reader and an offset pressure cap above the round gauge.
        with at(-105 if v else 0, 1971, -56, rx=-1.571):
            louvres(317 if v else 568, 459, 8, 34, missing=(2,) if not v else ())
        if v:
            with at(197, 1970, -89):
                lathe('ink', [(0, 113), (21, 113), (39, 81)], 12)
                lathe('mark', [(39, 72), (46, 68)], 12)
            lump('mark', -111, 736, 469, 478, 137, 52, False, edge=11)
        else:
            rod('mark', [(-348, 1966, -221), (-338, 1994, -93),
                         (-334, 2007, 152), (-340, 1966, 196)], 16, False)
        for i in range(5):
            lump('bare', 193 + i*22, 793, 504, 13, 61, 8, True)
        with at(0, 129, 345):
            louvres(716, 143, 4, 31)
        for s in (-1, 1):
            rod('bare', [(401*s, 294, 420), (411*s, 1520, 419), (337*s, 1786, 431)], 21, False)


pair('chair', chair)
pair('vending', vending)
