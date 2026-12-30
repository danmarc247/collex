"""Distance functions in thousandths of a metre, for Kit.field. Points have the shape (..., 3)."""
import numpy as np

from sdf_kit import cone, egg, fbm, noise, path, smax, smin, vec, length, box

__all__ = ["box", "cone", "egg", "fbm", "length", "limb", "np", "noise", "path", "smax", "smin", "vec"]


def limb(p, pts, radii, blend=8.0):
    """Tendon through points: capsules that melt into each other."""
    d = None
    for a, b, r, s in zip(pts, pts[1:], radii, radii[1:]):
        e = cone(p, a, b, r, s)
        d = e if d is None else smin(d, e, blend)
    return d
