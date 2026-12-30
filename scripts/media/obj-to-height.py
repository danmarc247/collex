#!/usr/bin/env python3
"""Orthogonal toroidal Z-height rasterizer for Structure Synth OBJ meshes (no Blender)."""
import sys
from pathlib import Path
import numpy as np
import OpenImageIO as oi

def main():
    obj_path, out_png = Path(sys.argv[1]), Path(sys.argv[2])
    span = float(sys.argv[3]) if len(sys.argv) > 3 else 8.0  # [-4, 4]
    S = 1024

    verts, tris = [], []
    for line in obj_path.read_text().splitlines():
        parts = line.split()
        if not parts:
            continue
        if parts[0] == "v":
            verts.append((float(parts[1]), float(parts[2]), float(parts[3])))
        elif parts[0] == "f":
            idx = [int(p.split("/")[0]) - 1 for p in parts[1:]]
            for i in range(1, len(idx) - 1):
                tris.append((idx[0], idx[i], idx[i + 1]))

    V = np.array(verts, dtype=np.float32)
    T = V[np.array(tris, dtype=np.int32)]
    zmin, zmax = float(V[:, 2].min()), float(V[:, 2].max())
    zspan = max(zmax - zmin, 1e-6)

    buf = np.zeros((S, S), dtype=np.float32)
    half = span * 0.5

    # Rasterize every upward-facing triangle with exact periodic wrap on [-half, half]^2
    for tri in T:
        # Map x,y to pixel coords
        px = (tri[:, 0] + half) / span * S
        py = (tri[:, 1] + half) / span * S
        pz = (tri[:, 2] - zmin) / zspan
        x0, x1 = int(np.floor(px.min())), int(np.ceil(px.max()))
        y0, y1 = int(np.floor(py.min())), int(np.ceil(py.max()))
        if x1 <= x0 or y1 <= y0:
            continue
        area = (px[1] - px[0]) * (py[2] - py[0]) - (px[2] - px[0]) * (py[1] - py[0])
        if abs(area) < 1e-5:
            continue
        xs = np.arange(x0, x1 + 1, dtype=np.float32) + 0.5
        ys = np.arange(y0, y1 + 1, dtype=np.float32) + 0.5
        gx, gy = np.meshgrid(xs, ys)
        w0 = ((px[1] - gx) * (py[2] - gy) - (px[2] - gx) * (py[1] - gy)) / area
        w1 = ((px[2] - gx) * (py[0] - gy) - (px[0] - gx) * (py[2] - gy)) / area
        w2 = 1.0 - w0 - w1
        mask = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
        if not mask.any():
            continue
        z = w0[mask] * pz[0] + w1[mask] * pz[1] + w2[mask] * pz[2]
        ix = (np.floor(gx[mask]).astype(np.int32)) & (S - 1)
        iy = (np.floor(gy[mask]).astype(np.int32)) & (S - 1)
        np.maximum.at(buf, (iy, ix), z)

    # Slight 2-pixel bevel smoothing so vertical box walls produce clean readable normal slopes
    b = buf.copy()
    for _ in range(2):
        b = (
            b * 0.4
            + (np.roll(b, 1, 0) + np.roll(b, -1, 0) + np.roll(b, 1, 1) + np.roll(b, -1, 1)) * 0.15
        )
    img = np.clip(b * 255.0, 0, 255).astype(np.uint8)
    rgb = np.stack([img, img, img], axis=-1)
    spec = oi.ImageSpec(S, S, 3, oi.UINT8)
    out = oi.ImageBuf(spec)
    out.set_pixels(oi.ROI(0, S, 0, S, 0, 1, 0, 3), rgb)
    out.write(str(out_png))
    print(f"rasterized {len(T)} tris -> {out_png}")

if __name__ == "__main__":
    main()
