"""Shapes that several centrepieces share, on top of machine_kit. The master asks for more segments than the game model."""
from math import cos, sin, tau

import bmesh
from mathutils import Matrix, Vector


def turned(o, m):
    """Moves a finished part by the matrix m."""
    o.matrix_world = m @ o.matrix_world
    return o


def facing(at, way, up=(0, 0, 1)):
    """Frame at a point whose Z looks along way and whose Y leans towards up."""
    z = Vector(way).normalized()
    x = Vector(up).cross(z)
    x = x.normalized() if x.length > 1e-4 else z.orthogonal().normalized()
    m = Matrix((x, z.cross(x), z)).transposed().to_4x4()
    m.translation = Vector(at)
    return m


def sheet(kit, place, nu, nv, thick, smooth=True):
    """Bent plate: place(u, v) for u and v from 0 to 1, with a back and a rim."""
    bm = bmesh.new()
    e = 1e-3

    def normal(u, v):
        a = place(min(u + e, 1), v) - place(max(u - e, 0), v)
        b = place(u, min(v + e, 1)) - place(u, max(v - e, 0))
        n = a.cross(b)
        return n.normalized() if n.length > 1e-12 else Vector((0, -1, 0))
    front, back = [], []
    for j in range(nv + 1):
        row = [(place(i / nu, j / nv), normal(i / nu, j / nv)) for i in range(nu + 1)]
        front.append([bm.verts.new(p) for p, _ in row])
        back.append([bm.verts.new(p - n * thick) for p, n in row])
    for j in range(nv):
        for i in range(nu):
            bm.faces.new((front[j][i], front[j][i + 1], front[j + 1][i + 1], front[j + 1][i]))
            bm.faces.new((back[j][i], back[j + 1][i], back[j + 1][i + 1], back[j][i + 1]))
    f, b = front, back
    edge = [(f[0][i], b[0][i]) for i in range(nu + 1)] + [(f[j][nu], b[j][nu]) for j in range(1, nv + 1)]
    edge += [(f[nv][i], b[nv][i]) for i in range(nu - 1, -1, -1)] + [(f[j][0], b[j][0]) for j in range(nv - 1, 0, -1)]
    for (p, q), (r, s) in zip(edge, edge[1:] + edge[:1]):
        bm.faces.new((p, q, s, r))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.add(bm, smooth=smooth)


def arc(kit, radius, a0, a1, profile, n, bend=lambda t: 0.0, smooth=True):
    """Part of a ring in the plane of X and Z round the origin; angle 0 is up, positive to +X.
    profile: closed outline of (outwards, along Y). bend(t) opens the radius along the way."""
    rows = []
    for i in range(n + 1):
        t = i / n
        a, r = a0 + (a1 - a0) * t, radius + bend(t)
        rows.append([Vector((sin(a) * (r + d), y, cos(a) * (r + d))) for d, y in profile])
    return kit.loft(rows, smooth=smooth)


def strands(b, end, way, r, mat, seed, count=18, long=.09, m=5):
    """Torn wires that stand out of a cut end. For masters only."""
    import random
    rnd = random.Random(seed)
    way = Vector(way).normalized()
    side = way.orthogonal().normalized()
    up = way.cross(side)
    for i in range(count):
        q = (i + .5) / count
        at = side * cos(i * 2.4) + up * sin(i * 2.4)
        s = Vector(end) + at * r * .7 * q ** .5
        far = long * (.7 + .8 * rnd.random())
        b.done(b.kit.tube([s, s + way * far * .5 + at * .01, s + way * far + at * (.02 + .06 * q)], r * .09, m), mat)


def tear(kit, end, way, r, turn=0.0, count=4, long=.16):
    """The same end on the game model: a few long splinters."""
    way = Vector(way).normalized()
    side = way.orthogonal().normalized()
    up = way.cross(side)
    for i in range(count):
        a = tau * i / count + turn
        at = side * cos(a) + up * sin(a)
        kit.spike(Vector(end) + at * r * .4, way + at * .4, -.02, long, r * .3, 3)
