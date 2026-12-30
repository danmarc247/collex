"""Sculpting with distance fields: numpy formulas become dense meshes through the OpenVDB that ships with Blender.

A body is one field; a plate is a slab of that field cut out by a region with bitten edges, so it always lies on the body.
Metres, Z up, front to -Y. All functions take points of shape (..., 3) and are exact enough near the surface.
"""
import bpy
import numpy as np
import openvdb

F = np.float32
_rng = np.random.default_rng(7)
_perm = _rng.permutation(256).astype(np.int32)
_perm = np.concatenate([_perm, _perm])
_val = _rng.uniform(-1, 1, 256).astype(F)


def noise(p, freq, seed=0):
    """Value noise, -1 to 1"""
    q = p * F(freq) + F(seed * 17.31)
    i = np.floor(q).astype(np.int32)
    f = (q - i).astype(F)
    f = f * f * (3 - 2 * f)
    i &= 255

    def at(a, b, c):
        return _val[_perm[_perm[_perm[(i[..., 0] + a) & 255] + ((i[..., 1] + b) & 255)] + ((i[..., 2] + c) & 255)]]
    x, y, z = f[..., 0], f[..., 1], f[..., 2]
    def lerp(a, b, t):
        return a + (b - a) * t
    return lerp(lerp(lerp(at(0, 0, 0), at(1, 0, 0), x), lerp(at(0, 1, 0), at(1, 1, 0), x), y),
                lerp(lerp(at(0, 0, 1), at(1, 0, 1), x), lerp(at(0, 1, 1), at(1, 1, 1), x), y), z)


def fbm(p, freq, octaves=3, seed=0):
    return sum(noise(p, freq * 2 ** o, seed + o) * F(.5 ** o) for o in range(octaves)) / F(1.6)


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * F(.25)


def smax(a, b, k):
    return -smin(-a, -b, k)


def vec(v):
    return np.asarray(v, F)


def length(p):
    return np.sqrt((p * p).sum(-1))


def ball(p, c, r):
    return length(p - vec(c)) - F(r)


def egg(p, c, r):
    """Ellipsoid"""
    q = p - vec(c)
    a, b = length(q / vec(r)), length(q / (vec(r) ** 2))
    return a * (a - 1) / np.maximum(b, 1e-6)


def cone(p, a, b, ra, rb):
    """Capsule with two radii"""
    a, b = vec(a), vec(b)
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return length(p - a - t[..., None] * ab) - (F(ra) + F(rb - ra) * t)


def path(p, pts, radius):
    """Tube along points, radius a number or a list"""
    r = radius if hasattr(radius, "__len__") else [radius] * len(pts)
    d = None
    for i in range(len(pts) - 1):
        e = cone(p, pts[i], pts[i + 1], r[i], r[i + 1])
        d = e if d is None else np.minimum(d, e)
    return d


def box(p, c, half, rot=None, round=.0):
    q = p - vec(c)
    if rot is not None:
        q = q @ vec(rot)
    q = np.abs(q) - (vec(half) - F(round))
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - F(round)


def turn(x=0, y=0, z=0):
    """Rotation matrix in degrees, columns are the local axes"""
    from mathutils import Euler
    from math import radians
    return np.array(Euler((radians(x), radians(y), radians(z))).to_matrix(), F)


def along(p, pts):
    """Length along a bent axis, angle around it (0 is the front, the figure's left is positive), distance from it"""
    pts = [vec(q) for q in pts]
    best = None
    base = 0
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        ab = b - a
        l = F(np.sqrt(ab @ ab))
        ax = ab / l
        t = (p - a) @ ax
        lo, hi = (-1e3 if i == 0 else 0), (1e3 if i == len(pts) - 2 else l)
        c = np.clip(t, lo, hi)
        rad = p - a - c[..., None] * ax
        d = length(rad)
        front = vec((0, -1, 0)) - ax * -ax[1]
        front /= np.sqrt(front @ front)
        left = np.cross(ax, front)
        th = np.arctan2(rad @ left, rad @ front)
        if best is None:
            best = [d, base + c, th]
        else:
            m = d < best[0]
            best = [np.where(m, d, best[0]), np.where(m, base + c, best[1]), np.where(m, th, best[2])]
        base += l
    return best[1].astype(F), best[2].astype(F), best[0].astype(F)


def slab(d, offset, thick, region, bevel):
    """Plate of a body field"""
    return smax(np.abs(d - offset) - F(thick / 2), region, F(bevel))


def bite(p, amount, freq=34, seed=0):
    """Edges chewed like bone: broad bays and a few sharp nicks"""
    n = noise(p, freq, seed)
    m = noise(p, freq * 2.7, seed + 3)
    return F(amount) * (n * F(.7) + np.maximum(m - F(.35), 0) * F(1.5))


def sculpt(fn, lo, hi, step, material, index, name):
    lo, hi = vec(lo), vec(hi)
    n = np.maximum(np.ceil((hi - lo) / step).astype(int) + 1, 4)
    ys, zs = lo[1] + np.arange(n[1], dtype=F) * F(step), lo[2] + np.arange(n[2], dtype=F) * F(step)
    out = np.empty(tuple(n), F)
    block = max(1, int(1_500_000 / (n[1] * n[2])))
    for s in range(0, n[0], block):
        xs = lo[0] + np.arange(s, min(n[0], s + block), dtype=F) * F(step)
        out[s:s + block] = fn(np.stack(np.meshgrid(xs, ys, zs, indexing="ij"), -1))
    np.clip(out, -4 * step, 4 * step, out=out)
    grid = openvdb.FloatGrid(4 * step)
    grid.copyFromArray(out)
    pts, tris, quads = grid.convertToPolygons(isovalue=0, adaptivity=.0)
    if not len(pts):
        raise ValueError(f"{name}: nothing inside its box")
    pts = pts * step + lo
    me = bpy.data.meshes.new(name)
    faces = [f[::-1] for f in quads.tolist()] + [f[::-1] for f in tris.tolist()]
    me.from_pydata(pts.tolist(), [], faces)
    q = quads[:, ::-1]
    a, b, c = (pts[q[:, i]] for i in range(3))
    if (np.cross(b - a, c - a) * (a - pts.mean(0))).sum() < 0:
        me.flip_normals()
    me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    o.pass_index = index
    me.materials.append(material)
    bpy.context.scene.collection.objects.link(o)
    print(f"{name}: {len(faces):,} faces", flush=True)
    return o
