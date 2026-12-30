"""Forms that the furniture shares. far: the plain shape for the version a Zone repeats in the distance."""
from math import pi

from bench import *


def lump(finish, x, y, z, w, h, d, far, ry=0.0, rx=0.0, rz=0.0, edge=9, wear=.7, sunk=0, cut=.12):
    """A case: ground edges and cut corners near, a plain box far away. x, z: middle; y: underside."""
    with at(x, y, z, rx=rx, ry=ry, rz=rz):
        c = cut * min(w, h)
        if far:
            a, b, q = w / 2, h, d / 2
            v = [(-a, 0, -q), (a, 0, -q), (a, 0, q), (-a, 0, q), (-a, b, -q), (a, b, -q), (a, b, q), (-a, b, q)]
            part(finish, v, [(3, 2, 6, 7), (2, 1, 5, 6), (0, 3, 7, 4), (7, 6, 5, 4)])
            return
        o = [(w / 2, c), (w / 2, h - c * .5), (w / 2 - c * .5, h), (-w / 2 + c, h), (-w / 2, h - c), (-w / 2, 0), (w / 2 - c, 0)]
        with at(z=-d / 2):
            plate(finish, o, d, edge, wear, most=0, sunk=sunk)


def rod(finish, path, r, far, n=6, steps=3):
    if far:
        tube(finish, [path[0], path[-1]] if len(path) < 4 else [path[0], path[len(path) // 2], path[-1]], r * 1.1, 3, (False, False))
    else:
        tube(finish, curve(path, steps) if len(path) > 2 else path, r, n)


def lit(finish, x0, y0, x1, y1, z, skew=0):
    part(finish, [(x0, y0, z), (x1, y0, z), (x1 + skew, y1, z), (x0 + skew, y1, z)], [(0, 1, 2, 3)])


def bands(finish, x0, y0, x1, y1, z, seed, far, count=6):
    """A picture that has broken into bars."""
    if far:
        for k in (0, .55):
            lit(finish, x0, y0 + (y1 - y0) * k, x1, y0 + (y1 - y0) * (k + .36), z)
        return
    for i in range(count):
        if chance(seed, i) < .16 and i not in (0, count - 1):
            continue
        y = y0 + (y1 - y0) * i / count
        a = x0 + (x1 - x0) * (.45 * chance(seed, i, 1) if i % 2 and i != count - 1 else 0)
        b = x1 - (x1 - x0) * (.5 * chance(seed, i, 2) if i % 3 else 0)
        lit(finish, a, y, b, y + (y1 - y0) / count * (.5 + .3 * chance(seed, i, 3)), z)


def pair(kind, make):
    """Both variants of a kind, near and far."""
    for v in (0, 1):
        for far in (False, True):
            begin('%s%s%d' % ('economy_' if far else '', kind, v))
            make(v, far)
