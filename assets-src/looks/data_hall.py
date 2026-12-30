"""Data hall: walls of falling lines, a ceiling of dots, doors within doors over a mirror floor, one small visitor in a round helmet.

blender -b -t 12 -P assets-src/looks/data_hall.py -- <out dir> [scale]
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage import *

scene = reset()
rng = np.random.default_rng(21)
L, HW, H = 26, 4.2, 5.4


def stars(a, n, power, size=1):
    h, w = a.shape[:2]
    for _ in range(n):
        y, x = int(h * rng.beta(2.2, 1.2)), rng.integers(0, w)
        r = 1 + int(rng.random() < .15) * size
        a[max(0, y - r):y + r, max(0, x - r):x + r] = rng.uniform(.4, 1) * power


# Left wall: threads of light, dense far away, that come out of a sky of points.
w, h = 5200, 1500
wall = np.zeros((h, w, 3), F)
up = np.linspace(0, 1, h)[:, None]
hues = [lin(c) for c in (0xffd23c, 0xff8a3a, 0xf4e6d0, 0x7fd0c0, 0xd06a4a, 0x8fb4ff)]
for _ in range(1500):
    x = int(w * rng.random() ** .85)
    hot = rng.random() < .05
    n = rng.integers(1, 3) + 4 * hot
    end, k = rng.uniform(.3, 1.05), (1.3 if hot else rng.uniform(.03, .42))
    fade = np.clip((end - up) * 3.5, 0, 1) * np.clip(up * 7 + .25, 0, 1)
    dash = np.where(rng.random((h // 5 + 1, 1)) > .22, 1, .25).repeat(5, 0)[:h]
    wall[:, x:x + n] = np.maximum(wall[:, x:x + n], (fade * dash)[..., None] * hues[rng.choice(6, p=(.34, .2, .2, .08, .1, .08))] * k)
speck = rng.random((h, w)) > 1 - .05 * np.clip(up - .35, 0, 1) ** 1.3
wall[speck] = np.maximum(wall[speck], (rng.uniform(.1, .7, (int(speck.sum()), 1)) * np.stack([hues[i] for i in rng.integers(0, 6, int(speck.sum()))])))
stars(wall, 420, 1.1, 2)
quad("Left wall", [(-HW, 0, 0), (-HW, L, 0), (-HW, L, H), (-HW, 0, H)], picture("Left threads", wall))
# Right wall: a sunset laid on its side behind the same threads.
t = np.linspace(0, 1, w)[None].repeat(h, 0)
sky = ramp(t + .10 * (up - .5), [(0, 0xffb347), (.10, 0xff5a3a), (.26, 0xe8204a), (.42, 0xc8206a), (.56, 0x4a58c8), (.68, 0x0c1430), (1, 0x04060c)])
sky = sky * (.35 + .75 * np.clip(up * 1.6, 0, 1))[..., None] * .95
line = np.repeat(rng.random((1, w // 3 + 1)), 3, 1)[:, :w]
sky = sky * (.52 + .75 * line[..., None]) + (line > .965)[..., None] * lin(0xf4eee6) * np.clip(1 - up * .6, 0, 1)[..., None] * .8
quad("Right wall", [(HW, 0, 0), (HW, L, 0), (HW, L, H), (HW, 0, H)], picture("Right threads", sky))
# Ceiling: dots along rays, their colour turns from red to pale blue towards the far end.
w, h = 2600, 3400
v, u = np.mgrid[0:h, 0:w].astype(F)
u, v = (u / w - .5) * 2 * HW, v / h * L
g = lambda a, b: .5 + .5 * np.sin(a) * np.sin(b)
turb = np.sin(u * 2.1 + np.sin(v * .9)) * .6 + np.sin(v * 1.7 - u) * .45 + np.sin(u * 5.3 + v * 2.9) * .22
ang = np.arctan2(u, L + 2 - v)
dots = g(ang * 460 + turb * 3, v * 17 + turb * 6) ** 5
speck = rng.random((h, w))
col = ramp(np.clip(v / L + .10 * turb, 0, 1), [(0, 0xb02a34), (.35, 0xc8584a), (.58, 0x9a8a9a), (.76, 0x6fb4c4), (1, 0x8fd0dc)])
# Whole blocks of the ceiling have dropped out or run bright.
cell = rng.random((90, 22))
gate = np.where(cell < .07, .12, np.where(cell > .95, 1.7, 1))[(v / L * 89.9).astype(int), ((u / HW + 1) * 10.9).astype(int)]
ceil = gate[..., None] * col * (.10 + 1.35 * dots + .7 * (speck > .985))[..., None]
quad("Ceiling", [(-HW, 0, H), (HW, 0, H), (HW, L, H), (-HW, L, H)], picture("Ceiling dots", ceil))
# Far haze, a lit horizon.
up = np.linspace(0, 1, 800)[:, None].repeat(1200, 1)
far = ramp(up, [(0, 0x9a96a8), (.30, 0xa4b0c0), (.55, 0x86bccb), (.8, 0x6aaec0), (1, 0x8a9aa4)]) * .8
quad("Haze", [(-HW, L, 0), (HW, L, 0), (HW, L, H), (-HW, L, H)], picture("Haze map", far))
# Doors within doors.
black = material("Slab", 0x040405, .25)
def door(name, x, y, w, h, stops, lean=0):
    up = np.linspace(0, 1, 900)[:, None].repeat(400, 1)
    a = ramp(up, stops)
    for _ in range(150):
        yy, xx = int(900 * rng.uniform(.45, 1)), rng.integers(0, 400)
        a[yy:yy + 2, xx:xx + 1] = rng.uniform(.2, .9)
    quad(name, [(x - w / 2, y, 0), (x + w / 2, y, 0), (x + w / 2, y, h), (x - w / 2, y, h)], picture(name, a))
night = [(0, 0xf0c060), (.05, 0xf08a30), (.16, 0xd8401c), (.38, 0x8a1610), (.62, 0x2a0808), (1, 0x050304)]
door("Door", -.55, 15.5, 2.5, 4.0, night)
door("Door inside", -.18, 15.4, 1.12, 2.55, [(0, 0xe8f4f4), (.07, 0x9cd0dc), (.18, 0xc8a860), (.34, 0x5a3018), (.6, 0x180a0a), (1, 0x060405)])
door("Door last", .02, 15.3, .42, 1.35, [(0, 0xffffff), (.3, 0xcfe8f0), (.7, 0x3a5a70), (1, 0x0a0c10)])


def block(at, size, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    o = bpy.context.object
    o.scale = size
    o.data.materials.append(mat)
    return o


block((2.45, 9.2, H / 2), (.62, .5, H), black)
edge = emit("Slab edge", 0xe6d8c8, 1.6)
block((2.775, 8.95, H / 2), (.018, .018, H), edge)
# Floor: mirror tiles, some of them black, with torn bright rows between them.
def tile(name, rough, tint):
    m = material(name, tint, rough, 1.)
    t = m.node_tree
    n, b, c = t.nodes.new("ShaderNodeTexNoise"), t.nodes.new("ShaderNodeBump"), t.nodes.new("ShaderNodeTexCoord")
    mp = t.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (.6, 9, 1)
    t.links.new(c.outputs["Object"], mp.inputs[0])
    t.links.new(mp.outputs[0], n.inputs["Vector"])
    n.inputs["Scale"].default_value = 2.2
    b.inputs["Strength"].default_value = .05
    t.links.new(n.outputs[0], b.inputs["Height"])
    t.links.new(b.outputs[0], t.nodes["Principled BSDF"].inputs["Normal"])
    return m
mirror, dark = tile("Mirror", .035, 0xb8bcc8), tile("Dark tile", .16, 0x0b0b0e)
cells = [[], []]
xs = [-HW, -2.5, -.9, .75, 2.2, HW]
ys = [0, 1.1, 2.3, 3.3, 4.7, 6.2, 8.2, 10.5, 13.5, 17.5, L]
for i in range(5):
    for j in range(10):
        k = int(rng.random() < (.5 if j < 6 else .22))
        cells[k].append((xs[i], xs[i + 1], ys[j], ys[j + 1]))
for k, m in ((0, mirror), (1, dark)):
    v, f = [], []
    for a, b, c, d in cells[k]:
        n = len(v)
        v += [(a + .008, c + .008, 0), (b - .008, c + .008, 0), (b - .008, d - .008, 0), (a + .008, d - .008, 0)]
        f.append((n, n + 1, n + 2, n + 3))
    mesh("Floor " + str(k), v, f, m)
glows = [emit("Tear %x" % c, c, p) for c, p in ((0xbfe0f4, .75), (0xf4c8d0, .5), (0xffb060, .6), (0x6fa0e0, .6), (0xe8386a, .6))]
for y in ys[1:8]:
    x = -HW
    while x < HW:
        n = rng.uniform(.03, .5)
        if rng.random() < .62:
            quad("Tear", [(x, y - .008, .002), (x + n, y - .008, .002), (x + n, y + rng.uniform(.006, .05), .002), (x, y + .01, .002)], glows[rng.integers(5)])
        x += n * rng.uniform(1, 1.6)
for _ in range(26):
    # Patches of short bars, like unread memory.
    x, y, n = rng.uniform(-3.8, 3.4), rng.uniform(1.4, 9), rng.integers(5, 16)
    g = glows[rng.integers(5)]
    for i in range(n):
        if rng.random() < .8:
            a = x + i * .055
            quad("Bar", [(a, y, .002), (a + .022, y, .002), (a + .08, y + .16 + .1 * rng.random(), .002), (a + .058, y + .16, .002)], g)
# The visitor: suit, pack, round helmet on a wide collar. Only an outline, nobody inside.
ink = material("Visitor", 0x010101, .9)
def lathe(name, rings, at, mat, squash=.62):
    v = [(at[0] + r * np.cos(a) + o, at[1] + r * squash * np.sin(a), z) for z, r, o in rings for a in np.arange(28) * 2 * np.pi / 28]
    f = [(j * 28 + i, j * 28 + (i + 1) % 28, (j + 1) * 28 + (i + 1) % 28, (j + 1) * 28 + i) for j in range(len(rings) - 1) for i in range(28)]
    mesh(name, v, f + [tuple(range(28))[::-1], tuple(range((len(rings) - 1) * 28, len(rings) * 28))], mat, smooth=True)
P = (1.03, 10.2)
body = human(.8)
co = crown(body)
# Arms down from the rest pose, then the body is swollen to a suit.
for s in (-1, 1):
    pivot = np.array((s * .165, 0, 1.36), F)
    k = np.clip((co[:, 0] * s - .15) / .07, 0, 1) * (co[:, 2] > .55)
    a = -s * np.radians(-27) * k
    x, z = co[:, 0] - pivot[0], co[:, 2] - pivot[2]
    co[:, 0], co[:, 2] = pivot[0] + x * np.cos(a) + z * np.sin(a), pivot[2] - x * np.sin(a) + z * np.cos(a)
body.data.vertices.foreach_set("co", co.ravel())
body.data.update()
body.data.materials.append(ink)
swell = body.modifiers.new("Suit", "DISPLACE")
swell.strength, swell.mid_level = .034, 0
body.location, body.rotation_euler, body.scale = (P[0], P[1], 0), (0, 0, np.pi + .25), (1.06, 1.06, 1.06)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.182, segments=48, ring_count=30, location=(P[0], P[1] + .03, 1.70))
bpy.context.object.data.materials.append(ink)
bpy.context.object.data.shade_smooth()
lathe("Collar", [(1.46, .20, 0), (1.52, .19, 0), (1.57, .15, 0)], P, ink, .9)
block((P[0] + .01, P[1] - .2, 1.24), (.34, .16, .50), ink)
curves("Antenna", [[(P[0] + .12, P[1] - .2, 1.4), (P[0] + .24, P[1] - .2, 2.18)]], .008, ink)
camera((-.28, -1.9, 1.62), (-.05, 12, 1.92), 27)
img = shoot("data_hall", 2048, 1152, 90, 6)
s = Signal(img, 4)
s.bloom(.22, (3, 14, 60), .8)
w = s.weak((.74, .03, .5), (.86, .03, .7))
s.roll(s.bands(1, 5, .3) * 26 * w)
s.split(1.2 + 5 * w)
s.weave(3, .12, False)
s.grain(.07)
save(s.i, "data_hall")
