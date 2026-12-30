"""Joints of Unit K-04 (hero-rig.ts), the way from the drawing to them, weights and the pose of the character screen."""
import json
from pathlib import Path

import numpy as np

from hero_kit import RAD, smooth, spline

JOINTS = {k: np.array(v, float) for k, v in json.loads(Path(__file__).with_name("hero_joints.json").read_text()).items()}
BONES = list(JOINTS)
PARENT = {"hips": "root", "spine": "hips", "chest": "spine", "head": "chest"}
for s in "lr":
    for a, b in (("upperarm", "chest"), ("lowerarm", "upperarm"), ("wrist", "lowerarm"), ("hand", "wrist"), ("handslot", "hand"), ("upperleg", "hips"), ("lowerleg", "upperleg"), ("foot", "lowerleg"), ("toes", "foot")):
        PARENT[a + s] = b if b in ("chest", "hips") else b + s
    for k in range(5):
        PARENT[f"coat{s}{k}"] = f"coat{s}{k - 1}" if k else "hips"
SHOULDER = JOINTS["upperarml"]


def in_place(p, sign):
    q = p.copy()
    q[..., 0] *= sign
    return q


def on_arm(p, sign):
    """From a hanging arm (shoulder at 0, down is negative) to the arm that is stretched out sideways."""
    way = [JOINTS[k] for k in ("upperarml", "lowerarml", "wristl", "handl")]
    row = [[-(q[0] - SHOULDER[0]), q[2]] for q in way]
    row = [[-900, row[-1][1]], *row[::-1], [200, 0]]
    z = np.interp(p[..., 1], [r[0] for r in row], [r[1] for r in row])
    return np.stack([sign * (SHOULDER[0] - p[..., 1]), SHOULDER[1] + p[..., 0], p[..., 2] + z], -1)


def on_leg(p, sign):
    """Side and depth are measured from the line hip, knee, ankle; heights are real."""
    way = [JOINTS[k] for k in ("footl", "lowerlegl", "upperlegl")]
    z = np.interp(p[..., 1], [q[1] for q in way], [q[2] for q in way])
    return np.stack([sign * (JOINTS["upperlegl"][0] + p[..., 0]), p[..., 1], p[..., 2] + z], -1)


def chain(joints, bones, blend):
    """Same rule as `chain` in hero-geo.ts: neighbours share the skin around their joint."""
    J = np.array([JOINTS[j] if isinstance(j, str) else j for j in joints], float)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(J, axis=0), axis=1))])

    def weigh(p):
        best, dist = np.zeros(len(p)), np.full(len(p), 1e9)
        for i in range(len(J) - 1):
            w = J[i + 1] - J[i]
            t = np.clip((p - J[i]) @ w / (w @ w), 0, 1)
            d = np.linalg.norm(p - J[i] - t[:, None] * w, axis=1)
            best, dist = np.where(d < dist, L[i] + t * np.sqrt(w @ w), best), np.minimum(d, dist)
        out = np.zeros((len(p), len(BONES)))
        above = [np.ones(len(p))] + [smooth(-blend, blend, best - L[i]) for i in range(1, len(bones))] + [np.zeros(len(p))]
        for i, b in enumerate(bones):
            out[:, BONES.index(b)] += above[i] * (1 - above[i + 1]) if i + 1 < len(bones) else above[i]
        return out / out.sum(1, keepdims=True)

    return weigh


def rigid(*bones):
    def weigh(p):
        out = np.zeros((len(p), len(BONES)))
        for b in bones:
            out[:, BONES.index(b)] = 1 / len(bones)
        return out

    return weigh


def coat_line(sign, v):
    """Middle line of a coat tail, as in heroCoat.ts."""
    a = 0.2 + 1.18 * 0.5
    return np.stack([sign * (178 + 60 * v) * np.sin(a), 1045 - 640 * v, -(142 + 75 * v) * np.cos(a) - 50 * v * v], -1)


def coat_weights(sign):
    s = "l" if sign > 0 else "r"
    line = [coat_line(sign, np.array(k / 5)) for k in range(6)]
    way = chain([line[0] + [0, 80, 0], *line], ["hips"] + [f"coat{s}{k}" for k in range(5)], 50)
    return lambda p: way(coat_line(sign, np.clip((1045 - p[:, 1]) / 640, 0, 1)))


# --- the pose of the character screen: turns in degrees about the axes of the game, parents first ----------------------
POSE = {
    "hips": (0, 5, 1.5), "spine": (1, 1, -1), "chest": (-2, 5, -1.5), "head": (4, -14, 1.5),
    "upperarml": (5, 0, -77), "lowerarml": (0, -13, 0), "handl": (0, -8, 0),
    "upperarmr": (-9, 0, 78), "lowerarmr": (0, 34, 0), "handr": (0, 6, 0),
    "upperlegl": (-5, 3, 3.5), "lowerlegl": (7, 2, 0), "footl": (-2, 6, -3.5),
    "upperlegr": (4, -8, -4.5), "lowerlegr": (3, 0, 0), "footr": (-7, -10, 4),
    "coatl0": (7, 0, 5), "coatl1": (3, 0, 2), "coatl2": (3, 0, 0), "coatl3": (-3, 0, -2),
    "coatr0": (5, 0, -7), "coatr1": (4, 0, -2), "coatr2": (-2, 0, 0), "coatr3": (-4, 0, 2),
}


def turn(rx, ry, rz):
    a, b, c = np.array([rx, ry, rz]) * RAD
    X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    Y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
    Z = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return Z @ X @ Y


def posed(pose=POSE):
    """One 4 by 4 matrix per bone, from the drawing pose to `pose`."""
    out = {}
    for b in BONES:
        m = np.eye(4)
        m[:3, :3] = turn(*pose.get(b, (0, 0, 0)))
        m[:3, 3] = JOINTS[b] - m[:3, :3] @ JOINTS[b]
        out[b] = (out[PARENT[b]] if b in PARENT else np.eye(4)) @ m
    return np.array([out[b] for b in BONES])


def moved(p, n, w, matrices):
    m = np.einsum("ij,jkl->ikl", w, matrices)
    q = np.einsum("ijk,ik->ij", m[:, :3, :3], p) + m[:, :3, 3]
    k = np.einsum("ijk,ik->ij", m[:, :3, :3], n)
    return q, k / np.maximum(np.linalg.norm(k, axis=1, keepdims=True), 1e-9)
