"""Turns the surfaces of K-04 into triangles, lays them out on one map and writes the files of one version."""
import numpy as np

from hero_kit import smooth


def grid(part, scale):
    """Corners of a part: (u, v) for each, triangles. A closed part has its first column twice, for the map."""
    u, v = part.lines(scale)
    U, V = np.meshgrid(u, v)
    nu, nv = len(u), len(v)
    i = np.arange(nu * nv).reshape(nv, nu)
    a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()
    # The shorter diagonal keeps round shapes round.
    P = part.at(U.ravel(), V.ravel())
    first = np.linalg.norm(P[a] - P[c], axis=1) <= np.linalg.norm(P[b] - P[d], axis=1)
    t = np.where(first[:, None, None], np.stack([np.stack([a, b, c], 1), np.stack([a, c, d], 1)], 1), np.stack([np.stack([a, b, d], 1), np.stack([b, c, d], 1)], 1)).reshape(-1, 3)
    n = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]])
    keep = np.linalg.norm(n, axis=1) > 0.02  # poles and pinched ends
    t = t[keep]
    if part.flip:
        t = t[:, ::-1]
    return U.ravel(), V.ravel(), P, t


def chosen(parts, level):
    return [p for p in parts if p.lod <= level]


def charts(parts, scale, shrink=None):
    """Every part is one chart, laid out by its real size; `u` runs across, `v` up."""
    out = []
    for p in parts:
        U, V, P, t = grid(p, scale(p) if callable(scale) else scale)
        a, b = p.metric(U, V)
        k = 1.0 if shrink is None else shrink(p)
        # Rows of a closed part keep the width of the widest, so that its borders stay straight and pack well.
        if p.loop:
            a = (U - 0.5) * p.wide * 0.82
        out.append({"part": p, "u": U, "v": V, "p": P, "t": t, "a": a * k, "b": b * k})
    return out


def pack(rects, size, gap):
    """Skyline packing of (w, h) into a square; returns places or None. Turned by a quarter where that is flatter."""
    order = sorted(range(len(rects)), key=lambda i: -max(rects[i]))
    line = [(0.0, 0.0, size)]
    places = [None] * len(rects)
    for i in order:
        best = None
        for turned in (False, True):
            w, h = (rects[i][1], rects[i][0]) if turned else rects[i]
            w, h = w + gap, h + gap
            for k in range(len(line)):
                x = line[k][0]
                if x + w > size:
                    break
                y, j, left = 0.0, k, w
                while left > 1e-9 and j < len(line):
                    y = max(y, line[j][1])
                    left -= line[j][2] - (0 if j > k else 0)
                    j += 1
                if y + h <= size and (best is None or (y + h, x) < best[0]):
                    best = ((y + h, x), x, y, w, h, turned)
        if best is None:
            return None
        _, x, y, w, h, turned = best
        places[i] = (x + gap / 2, y + gap / 2, turned)
        new = []
        for a, b, c in line:
            if a + c <= x or a >= x + w:
                new.append((a, b, c))
                continue
            if a < x:
                new.append((a, b, x - a))
            if a + c > x + w:
                new.append((x + w, b, a + c - x - w))
        new.append((x, y + h, w))
        new.sort()
        line = []
        for s in new:
            if line and abs(line[-1][1] - s[1]) < 1e-9:
                line[-1] = (line[-1][0], s[1], line[-1][2] + s[2])
            else:
                line.append(s)
    return places


def lay_out(items, gap=0.0035):
    """Largest common scale at which all charts fit on the map."""
    box = [(np.ptp(c["a"]), np.ptp(c["b"])) for c in items]
    low, high = 1e-5, 4e-3
    for _ in range(22):
        mid = (low + high) / 2
        fit = pack([(w * mid, h * mid) for w, h in box], 1.0, gap)
        if fit:
            low, found = mid, fit
        else:
            high = mid
    for c, (x, y, turned) in zip(items, found):
        a, b = (c["a"] - c["a"].min()) * low, (c["b"] - c["b"].min()) * low
        c["uv"] = np.stack([x + (b.max() - b), y + a] if turned else [x + a, y + b], 1)
    return low


def mesh_of(items):
    """All charts in one: position, own direction, map place, weights, triangles, part number and (u, v) of the part."""
    base, out = 0, {k: [] for k in ("p", "n", "uv", "w", "t", "k", "q")}
    for i, c in enumerate(items):
        p = c["part"]
        out["p"].append(c["p"])
        out["n"].append(p.normal(c["u"], c["v"]))
        out["uv"].append(c["uv"] if "uv" in c else np.zeros((len(c["u"]), 2)))
        out["w"].append(p.weigh(c["p"]))
        out["t"].append(c["t"] + base)
        out["k"].append(np.full(len(c["t"]), i))
        out["q"].append(np.stack([c["u"], c["v"]], 1))
        base += len(c["u"])
    return {k: np.concatenate(v) for k, v in out.items()}


def displaced(part, u, v):
    """Height of all marks (mm) and, for the picture, the paint and how much of it covers."""
    a, b = part.metric(u, v)
    e = part.edge(u, v, a, b)
    h, coats = np.zeros(np.shape(u)), []
    for m in part.marks:
        dh, paint, cover = m(part, u, v, a, b, e)
        h = h + dh
        if isinstance(paint, tuple):
            coats += [(q, cover[..., i]) for i, q in enumerate(paint)]
        elif paint:
            coats.append((paint, cover))
    return h, coats, a, b, e


__all__ = ["chosen", "charts", "displaced", "grid", "lay_out", "mesh_of", "smooth"]
