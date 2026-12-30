"""Maps of one version of K-04, read from the surfaces themselves.

color.png   what the paint shows (sRGB)
orm.png     red: light that arrives, green: roughness, blue: metal
normal.png  red and green: direction against the triangles, blue: own light
"""
import multiprocessing
import time

import bpy
import numpy as np

from hero_mesh import displaced
from hero_paint import age
from hero_worn import worked_in


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def raster(uv, tri, res):
    """One chart: its texels (row, column), the triangle on each and the place in it, half a texel over the borders."""
    q = uv[tri] * res
    low = np.maximum(np.floor(q.min((0, 1)) - 2).astype(int), 0)
    high = np.minimum(np.ceil(q.max((0, 1)) + 2).astype(int), res)
    shape = (high[1] - low[1], high[0] - low[0])
    owner = np.full(shape, -1, np.int32)
    bary = np.zeros((*shape, 3), np.float32)
    depth = np.full(shape, -9.0, np.float32)
    for t, k in enumerate(q - low):
        lo = np.maximum(np.floor(k.min(0) - 1.5).astype(int), 0)
        hi = np.minimum(np.ceil(k.max(0) + 1.5).astype(int), shape[::-1])
        x, y = np.meshgrid(np.arange(lo[0], hi[0]) + 0.5, np.arange(lo[1], hi[1]) + 0.5)
        m = (k[1, 0] - k[0, 0]) * (k[2, 1] - k[0, 1]) - (k[1, 1] - k[0, 1]) * (k[2, 0] - k[0, 0])
        if abs(m) < 1e-9:
            continue
        b = ((x - k[0, 0]) * (k[2, 1] - k[0, 1]) - (y - k[0, 1]) * (k[2, 0] - k[0, 0])) / m
        c = ((k[1, 0] - k[0, 0]) * (y - k[0, 1]) - (k[1, 1] - k[0, 1]) * (x - k[0, 0])) / m
        w = np.stack([1 - b - c, b, c], -1)
        side = np.array([np.linalg.norm(k[2] - k[1]), np.linalg.norm(k[0] - k[2]), np.linalg.norm(k[1] - k[0])])
        gap = (w * abs(m) / np.maximum(side, 1e-9)).min(-1)
        z = np.s_[lo[1] : hi[1], lo[0] : hi[0]]
        some = (gap > -1.0) & (np.minimum(gap, 0.01) > depth[z])
        depth[z][some] = np.minimum(gap, 0.01)[some]
        owner[z][some] = t
        bary[z][some] = w[some]
    row, col = np.nonzero(owner >= 0)
    return row + low[1], col + low[0], owner[row, col], bary[row, col]


def filled(image, valid):
    """Colours the empty texels like their surroundings, so that small mip levels stay clean."""
    levels = [(image * valid[..., None], valid.astype(np.float32))]
    while levels[-1][1].shape[0] > 1:
        c, w = levels[-1]
        n = w.shape[0] // 2
        s = w.reshape(n, 2, n, 2).sum((1, 3))
        q = c.reshape(n, 2, n, 2, -1).sum((1, 3))
        f = np.minimum(s, 1) / np.maximum(s, 1e-9)
        levels.append((q * f[..., None], np.minimum(s, 1)))
    below = levels[-1][0] / np.maximum(levels[-1][1], 1e-9)[..., None]
    for c, w in reversed(levels[:-1]):
        below = c + np.repeat(np.repeat(below, 2, 0), 2, 1) * (1 - w)[..., None]
    return np.where(valid[..., None], image, below)


def picture(path, rgb):
    size = rgb.shape[0]
    img = bpy.data.images.new(path.name, size, size, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    out = np.ones((size, size, 4), np.float32)
    out[..., :3] = np.clip(rgb, 0, 1)
    img.pixels.foreach_set(out.ravel())
    img.filepath_raw, img.file_format = str(path), "PNG"
    img.save()
    bpy.data.images.remove(img)


def light_on(mesh, size, reach=0.2, samples=48):
    """Light that arrives, from the whole figure, by Cycles on the processor."""
    P, uv, tri = mesh["p"], mesh["uv"], mesh["t"]
    me = bpy.data.meshes.new("figure")
    me.from_pydata((np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1) / 1000).tolist(), [], tri.tolist())
    lay = me.uv_layers.new(name="map")
    lay.data.foreach_set("uv", uv[tri.ravel()].astype(np.float32).ravel())
    N = mesh["n"]
    me.normals_split_custom_set_from_vertices(np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1).tolist())
    o = bpy.data.objects.new("figure", me)
    bpy.context.collection.objects.link(o)
    mat = bpy.data.materials.new("light")
    mat.use_nodes = True
    t = mat.node_tree
    t.nodes.clear()
    ao, em, out, tex = (t.nodes.new(f"ShaderNode{k}") for k in ("AmbientOcclusion", "Emission", "OutputMaterial", "TexImage"))
    ao.inputs["Distance"].default_value, ao.samples = reach, 16
    t.links.new(ao.outputs["AO"], em.inputs[0])
    t.links.new(em.outputs[0], out.inputs[0])
    img = tex.image = bpy.data.images.new("light", size, size, alpha=False, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    t.nodes.active = tex
    me.materials.append(mat)
    s = bpy.context.scene
    s.render.engine, s.cycles.device, s.cycles.samples, s.cycles.use_denoising = "CYCLES", "CPU", samples // 16, False
    s.render.bake.margin = 6
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type="EMIT")
    a = np.empty(size * size * 4, np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(size, size, 4)[..., 0]
    bpy.data.objects.remove(o)
    k = np.array([1, 2, 1]) / 4  # calms the grain
    for ax in (0, 1):
        a = k[0] * np.roll(a, 1, ax) + k[1] * a + k[2] * np.roll(a, -1, ax)
    return a


JOB = None


def _call(i):
    return JOB(i)


def spread(call, jobs, hands=8):
    """Runs `call` on all jobs in copies of this process, which already hold all data."""
    global JOB
    JOB = call
    with multiprocessing.get_context("fork").Pool(hands) as pool:
        yield from pool.imap_unordered(_call, jobs)


def texels(i, part, mesh, t, w, face, gu, gv, worn):
    """All values of the map on one part."""
    tri, N = mesh["t"], mesh["n"]
    w = np.clip(w, 0, 1).astype(float)
    w /= w.sum(1, keepdims=True)
    at = np.einsum("ij,ijk->ik", w, mesh["q"][tri[t]])
    u, v = at[:, 0], at[:, 1]
    seed = 97 * i + 13
    h, colour, rough, metal, light, seam = age(part, u, v, part.at(u, v), seed)
    if worn:
        rim = part.edge(u, v, *part.metric(u, v))
        colour, rough, metal = worked_in(part, part.at(u, v), rim, seam, colour, rough, metal, light)
    # Slope of the marks, on the true surface. The step is a fraction of a millimetre.
    e = 0.25
    du, dv = e / np.maximum(np.interp(v, *part.wide_at), 1), np.full(len(v), e / max(part.long, 1))
    X, Y = part.at(u + du, v) - part.at(u - du, v), part.at(u, np.clip(v + dv, 0, 1)) - part.at(u, np.clip(v - dv, 0, 1))
    hx = displaced(part, u + du, v)[0] - displaced(part, u - du, v)[0]
    hy = displaced(part, u, v + dv)[0] - displaced(part, u, v - dv)[0]
    n = part.normal(u, v)
    lx, ly = np.linalg.norm(X, axis=1), np.linalg.norm(Y, axis=1)
    X, Y = X / np.maximum(lx, 0.05)[:, None], Y / np.maximum(ly, 0.05)[:, None]
    n = unit(n - np.clip(hx / np.maximum(lx, 0.05), -2.5, 2.5)[:, None] * X - np.clip(hy / np.maximum(ly, 0.05), -2.5, 2.5)[:, None] * Y)
    keep = unit(np.einsum("ij,ijk->ik", w, N[tri[t]]))
    lean = lambda g: g[t] - face[t] * (np.einsum("ij,ij->i", g[t], keep) / np.maximum(np.einsum("ij,ij->i", face[t], keep), 0.05))[:, None]
    x, y = lean(gu), lean(gv)
    s = 1 / np.sqrt(np.maximum(np.maximum((x * x).sum(1), (y * y).sum(1)), 1e-12))[:, None]
    x, y = x * s, y * s
    xx, yy, xy, bx, by = (x * x).sum(1), (y * y).sum(1), (x * y).sum(1), (n * x).sum(1), (n * y).sum(1)
    det = np.maximum(xx * yy - xy * xy, 1e-6)
    k = unit(np.stack([(bx * yy - by * xy) / det, (by * xx - bx * xy) / det, np.maximum((n * keep).sum(1), 0.12)], 1))
    if part.paint == "glass":  # a mirror shows every trembling of the map, and the glass has no marks
        k = k * (0, 0, 1)
    return np.concatenate([k[:, :2], light[:, None], (1 - 0.55 * np.clip(-h / 3, 0, 1))[:, None], rough[:, None], metal[:, None], colour], 1)


def bake(items, mesh, size, folder, fine=2, worn=False):
    """`worn`: with the wear that only a portrait is large enough to show."""
    began = time.time()
    res = size * fine
    uv, tri, P, N = mesh["uv"], mesh["t"], mesh["p"], mesh["n"]
    maps = np.zeros((res, res, 9), np.float32)
    maps[..., 3] = 1
    # Directions of the map on every triangle.
    A, B, D = (P[tri[:, k]] for k in range(3))
    da, db = uv[tri[:, 1]] - uv[tri[:, 0]], uv[tri[:, 2]] - uv[tri[:, 0]]
    face = unit(np.cross(B - A, D - A))
    double = np.einsum("ij,ij->i", np.cross(B - A, D - A), face)[:, None]
    g1, g2 = np.cross(D - A, face) / np.maximum(double, 1e-9), np.cross(face, B - A) / np.maximum(double, 1e-9)
    gu, gv = g1 * da[:, :1] + g2 * db[:, :1], g1 * da[:, 1:] + g2 * db[:, 1:]
    # Charts do not overlap and parts do not depend on each other: the largest go first, eight at a time.
    first = np.searchsorted(mesh["k"], np.arange(len(items) + 1))
    jobs = sorted(range(len(items)), key=lambda i: -items[i]["part"].wide * items[i]["part"].long)

    def one(i):
        r, c, t, w = raster(uv, tri[first[i] : first[i + 1]], res)
        return r, c, texels(i, items[i]["part"], mesh, t + first[i], w, face, gu, gv, worn)

    used = np.zeros((res, res), bool)
    for r, c, values in spread(one, jobs):
        maps[r, c], used[r, c] = values, True
    print(f"  map {size}: {used.mean():.2f} used, {time.time() - began:.0f} s", flush=True)
    valid = used.reshape(size, fine, size, fine).sum((1, 3))
    small = (maps * used[..., None]).reshape(size, fine, size, fine, 9).sum((1, 3)) / np.maximum(valid, 1)[..., None]
    small = filled(small, valid > 0)
    air = light_on(mesh, min(size, 1024))
    air = np.repeat(np.repeat(air, size // air.shape[0], 0), size // air.shape[0], 1)
    small[..., 3] *= np.clip(air * 1.06, 0, 1)
    # Dirt settles where little light arrives.
    deep = np.clip((0.62 - small[..., 3]) * 0.9, 0, 0.5)[..., None] * (small[..., 2:3] < 0.4)
    small[..., 6:9] *= 1 - deep
    small[..., 4] = np.clip(small[..., 4] + deep[..., 0] * 0.4, 0, 1)
    c = np.clip(small[..., 6:9], 0, 1)
    picture(folder / "color.png", np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055))
    picture(folder / "orm.png", small[..., 3:6])
    picture(folder / "normal.png", np.dstack([small[..., 0] * 0.5 + 0.5, small[..., 1] * 0.5 + 0.5, small[..., 2]]))
    print(f"  done, {time.time() - began:.0f} s", flush=True)
