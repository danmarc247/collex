"""Surfaces of Unit K-04: every part is one smooth function of (u, v), so the master, the portrait and the game
version are the same shape at different steps, and the maps are read from the function instead of being shot at it.

Game space in millimetres: x to the figure's left, y up, z forward. Limbs are drawn hanging down.
"""
import numpy as np

RAD = np.pi / 180


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def spline(keys, t):
    """Monotone cubic through rows [t, a, b, ...]; no overshoot, so plates never bulge between two keys."""
    k = np.asarray(keys, float)
    x, y = k[:, 0], k[:, 1:]
    h = np.diff(x)[:, None]
    d = np.diff(y, axis=0) / h
    m = np.zeros_like(y)
    m[0], m[-1] = d[0], d[-1]
    if len(x) > 2:
        a, b = d[:-1], d[1:]
        m[1:-1] = np.where(a * b > 0, 2 * a * b / np.where(a + b == 0, 1, a + b), 0)
    t = np.clip(np.asarray(t, float), x[0], x[-1])
    i = np.clip(np.searchsorted(x, t, side="right") - 1, 0, len(x) - 2)
    f = ((t - x[i]) / h[i, 0])[..., None]
    H = h[i, 0][..., None]
    return (
        y[i] * (1 + 2 * f) * (1 - f) ** 2
        + H * m[i] * f * (1 - f) ** 2
        + y[i + 1] * f * f * (3 - 2 * f)
        + H * m[i + 1] * f * f * (f - 1)
    )


def curve(points, t):
    """Catmull-Rom through points, t from 0 to 1."""
    p = np.asarray(points, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    s = np.clip(np.asarray(t, float), 0, 1) * (len(p) - 3)
    i = np.minimum(s.astype(int), len(p) - 4)
    f = (s - i)[..., None]
    a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f**3)


# --- carriers: (angle in degrees, height) to a point. Angle 0 is the front, 90 the figure's left. ---------------------
def loft(rings, power=1.0):
    """Rings [y, half width, half depth, centre x, centre z]."""
    rings = [list(r) + [0.0] * (5 - len(r)) for r in sorted(rings)]

    def at(a, y):
        rx, rz, cx, cz = np.moveaxis(spline(rings, y), -1, 0)
        s, c = np.sin(a * RAD), np.cos(a * RAD)
        if power != 1:
            s, c = np.sign(s) * np.abs(s) ** power, np.sign(c) * np.abs(c) ** power
        return np.stack([cx + rx * s, np.broadcast_to(y, rx.shape) * 1.0, cz + rz * c], -1)

    return at


def ball(centre, size, pole=(0, 0, 1), up=(0, 1, 0)):
    """An ellipsoid seen from its pole: height is the angle from the pole. `size` along side, up and pole."""
    w = np.asarray(pole, float) / np.linalg.norm(pole)
    v = np.asarray(up, float) - w * np.dot(up, w)
    v /= np.linalg.norm(v)
    u = np.cross(v, w)
    c = np.asarray(centre, float)

    def at(a, f):
        r = np.sin(f * RAD)
        return (
            c
            + (r * np.sin(a * RAD) * size[0])[..., None] * u
            + (r * np.cos(a * RAD) * size[1])[..., None] * v
            + (np.cos(f * RAD) * size[2])[..., None] * w
        )

    return at


class Part:
    """`at(u, v)` gives points. u closes when `loop`. `steps` across and along at detail 1. `lod`: from which level on it
    is drawn (0 game, 1 light portrait, 2 full portrait). `rims`: where u and v need a line of their own."""

    def __init__(self, name, paint, bone, at, steps, loop=False, lod=0, marks=(), rims=((), ()), flip=False, edge=None):
        self.name, self.paint, self.bone, self.at, self.steps = name, paint, bone, at, steps
        self.loop, self.lod, self.marks, self.rims, self.flip = loop, lod, list(marks), rims, flip
        self.inside = None
        self.edge = edge or (lambda u, v, a, b: np.full(np.shape(u), 99.0))
        # Real size: width at every height, and length, for marks in millimetres.
        v = np.linspace(0, 1, 41)
        u = np.linspace(0, 1, 49)
        P = at(*np.meshgrid(u, v))
        self.wide_at = (v, np.maximum(np.linalg.norm(np.diff(P, axis=1), axis=-1).sum(1), 0.5))
        self.wide = float(self.wide_at[1].max())
        along = np.linalg.norm(np.diff(P, axis=0), axis=-1).mean(1)
        self.long_at = (v, np.concatenate([[0], np.cumsum(along)]))
        self.long = float(self.long_at[1][-1])

    def metric(self, u, v):
        """Millimetres from the middle line and from the start."""
        return (u - 0.5) * np.interp(v, *self.wide_at), np.interp(v, *self.long_at)

    def lines(self, scale):
        """Where the grid lines lie."""
        out = []
        for k in (0, 1):
            n = max(3 if k == 0 and self.loop else 1, int(round(self.steps[k] * scale)))
            x = np.linspace(0, 1, n + 1)
            for r in self.rims[k]:
                x = x[np.abs(x - r) > 0.35 / max(n, 1)] if n > 1 else x
                x = np.append(x, r)
            out.append(np.unique(np.concatenate([x, [0, 1]])))
        return out

    def normal(self, u, v, e=1e-3):
        """Outward direction. Steps stay inside the surface; a pole takes the turn next to it."""
        v = np.clip(v, 2.5e-3, 1 - 2.5e-3)
        if not self.loop:
            u = np.clip(u, 2.5e-3, 1 - 2.5e-3)
        a = self.at(u + e, v) - self.at(u - e, v)
        b = self.at(u, v + e) - self.at(u, v - e)
        n = np.cross(a, b)
        n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
        return -n if self.flip else n


def outward(carrier):
    def n(a, y):
        p = np.cross(carrier(a + 0.4, y) - carrier(a - 0.4, y), carrier(a, y + 0.4) - carrier(a, y - 0.4))
        return p / np.maximum(np.linalg.norm(p, axis=-1, keepdims=True), 1e-9)

    return n


def shell(name, paint, bone, carrier, outline, lift=8, thick=8, bow=0, slant=0, steps=(8, 8), rim=9, crown=0, flip=False, **more):
    """A curved plate over a carrier. `outline` rows: [height, angle left, angle right]. `bow` raises the middle of its
    ends, `slant` tilts them, `crown` swells the middle. The edge rolls down by `thick` within `rim` millimetres."""
    k = np.asarray(outline, float)
    keys = np.column_stack([np.linspace(0, 1, len(k)), k])
    out = outward(carrier)
    sign = -1 if flip else 1
    probe = np.linspace(0, 1, 9)
    mid = spline(keys, probe)
    wide = np.mean([np.linalg.norm(np.diff(carrier(np.linspace(a, b, 20), np.full(20, h)), axis=0), axis=1).sum() for h, a, b in mid])
    line = carrier((mid[:, 1] + mid[:, 2]) / 2, mid[:, 0])
    long = np.linalg.norm(np.diff(line, axis=0), axis=1).sum()
    ru, rv = min(rim / wide, 0.3), min(rim / long, 0.3)
    roll = lambda x: 1 - np.sqrt(np.clip(1 - (1 - np.clip(x, 0, 1)) ** 2, 0, 1))

    def at(u, v):
        u, v = np.clip(u, 0, 1), np.clip(v, 0, 1)
        h, a, b = np.moveaxis(spline(keys, v), -1, 0)
        w = 2 * u - 1
        ang = a + (b - a) * u
        y = h + bow * (1 - w * w) * (2 * v - 1 if bow_ends else 1) + slant * w
        drop = np.minimum(roll(np.minimum(u, 1 - u) / ru) + roll(np.minimum(v, 1 - v) / rv), 1)
        swell = crown * (1 - w * w) * np.sin(np.pi * np.clip(v, 0, 1))
        return carrier(ang, y) + out(ang, y) * (sign * (lift + swell - thick * drop))[..., None]

    bow_ends = more.pop("ends", False)
    edge = lambda u, v, a, b: np.minimum(np.minimum(u, 1 - u) * wide, np.minimum(v, 1 - v) * long)
    r = ((ru * 0.45, 1 - ru * 0.45), (rv * 0.45, 1 - rv * 0.45))
    if more.pop("fine", False):
        r = tuple(tuple(x * f if x < 0.5 else 1 - (1 - x) * f for x in q for f in (0.3, 1.2, 2.2)) for q in r)
    return Part(name, paint, bone, at, steps, rims=r, edge=edge, flip=flip, **more)


def dome(name, paint, bone, carrier, start, stop=180, lift=0, thick=8, rim=10, size=140, steps=(24, 9), inner=False, **more):
    """A closed shell around the pole of a `ball`, from the edge `start(angle)` to `stop`; the edge rolls in."""
    out = outward(carrier)
    reach = lambda a: start(a) if callable(start) else np.full(np.shape(a), float(start))
    end = lambda a: stop(a) if callable(stop) else np.full(np.shape(a), float(stop))
    rv = min(rim / (size * abs(float(np.mean(end(np.zeros(1)) - reach(np.zeros(1))))) * RAD), 0.3)
    roll = lambda x: 1 - np.sqrt(np.clip(1 - (1 - np.clip(x, 0, 1)) ** 2, 0, 1))

    def at(u, v):
        a = u * 360.0 + 180
        v = np.clip(v, 0, 1)
        f = reach(a) + (end(a) - reach(a)) * v
        n = out(a, np.clip(f, 1, 179))
        drop = roll(v / rv) if not inner else roll((1 - v) / rv)
        return carrier(a, f) + n * (lift - thick * drop)[..., None]

    span = size * RAD
    edge = lambda u, v, a, b: (v if not inner else 1 - v) * span * abs(float(np.mean(end(np.zeros(1)) - reach(np.zeros(1)))))
    r = (rv * 0.4, rv * 1.1) if not inner else (1 - rv * 1.1, 1 - rv * 0.4)
    return Part(name, paint, bone, at, steps, loop=True, rims=((), r), edge=edge, flip=True, **more)


def body(name, paint, bone, carrier, low, high, steps=(16, 12), **more):
    """A carrier drawn all round."""
    return Part(name, paint, bone, lambda u, v: carrier(u * 360.0 + 180, low + (high - low) * v), steps, loop=True, flip=True, **more)


def tube(name, paint, bone, points, radius, steps=(8, 10), flat=1.0, side=None, **more):
    """A hose. `radius` is a number or rows [share of the length, radius]; `flat` squeezes it across `side`."""
    r = radius if isinstance(radius, (list, tuple)) else [[0, radius], [1, radius]]

    def at(u, v):
        v = np.clip(v, 0, 1)
        p = curve(points, v)
        t = curve(points, np.minimum(v + 1e-3, 1)) - curve(points, np.maximum(v - 1e-3, 0))
        t /= np.maximum(np.linalg.norm(t, axis=-1, keepdims=True), 1e-9)
        ref = np.asarray(side if side is not None else (0.31, 0.47, 0.83), float)
        s = np.cross(t, ref)
        s /= np.maximum(np.linalg.norm(s, axis=-1, keepdims=True), 1e-9)
        n = np.cross(s, t)
        q = spline(r, v)[..., 0]
        a = u * 2 * np.pi
        return p + (np.cos(a) * q)[..., None] * s + (np.sin(a) * q * flat)[..., None] * n

    return Part(name, paint, bone, at, steps, loop=True, **more)


def lathe(name, paint, bone, centre, axis, profile, steps=(20, 0), **more):
    """Rows [along the axis, radius], from the foot to the tip."""
    w = np.asarray(axis, float) / np.linalg.norm(axis)
    s = np.cross(w, (0.12, 0.98, 0.1) if abs(w[1]) < 0.8 else (0, 0, 1))
    s /= np.linalg.norm(s)
    t = np.cross(w, s)
    c = np.asarray(centre, float)
    p = np.asarray(profile, float)
    span = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    span /= span[-1]

    def at(u, v):
        h = np.interp(v, span, p[:, 0])
        r = np.interp(v, span, p[:, 1])
        a = u * 2 * np.pi
        return c + h[..., None] * w + (np.cos(a) * r)[..., None] * s + (np.sin(a) * r)[..., None] * t

    return Part(name, paint, bone, at, (steps[0], 1), loop=True, rims=((), tuple(span[1:-1])), **more)
