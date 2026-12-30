"""Helmet in the tube: closed helmet in profile, glass edge lit cold, a dead pale head inside, the back torn off as light.

blender -b -t 10 -P assets-src/looks/helmet.py -- <out dir> [scale]
"""
import os
import sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "../../scripts/blender")]
from stage import *
from sdf_kit import ball, bite, box, cone, egg, fbm, noise, path, sculpt, smax, smin

reset()
rng = np.random.default_rng(5)
R = np.array((1., .84, 1.06))
rim = lambda z: -.74 + 1.30 * (np.sqrt((z - .04) ** 2 + .16 ** 2) - .16)
side = lambda x, z: np.sqrt(np.maximum(0, 1 - (x / R[0]) ** 2 - (z / R[2]) ** 2)) * R[1]


def skin(name, keep, grow, n, mat, bottom=-1):
    """Part of the helmet body: faces of the shell for which keep(x, z) holds"""
    a, b = np.linspace(0, 2 * np.pi, n + 1)[:-1], np.linspace(.02, np.pi - .02, n // 2)
    v = np.stack([np.outer(np.sin(b), np.cos(a)), np.outer(np.sin(b), np.sin(a)), np.outer(np.cos(b), np.ones(n))], -1).reshape(-1, 3) * R * grow
    f = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(n // 2 - 1) for i in range(n)]
    c = v[np.array(f)].mean(1)
    return mesh(name, v, [q for q, k in zip(f, keep(c[:, 0], c[:, 2])) if k], mat, smooth=True)


shell = bump(material("Shell", 0x2c3a5c, .34, .7), 26, .10)
skin("Shell", lambda x, z: x < rim(z) + .02, .975, 180, shell)
panel = material("Panels", 0x31406a, .3, .8)
rough = skin("Panel base", lambda x, z: (x < rim(z) - .10) & (z > -.9), .985, 40, panel)
works(rough, (.012, .055))
# Frame around the glass, on both sides, closed at brow and chin.
z = np.linspace(-1.02, 1.02, 400)
ok = (rim(z) / R[0]) ** 2 + (z / R[2]) ** 2 < 1
z = z[ok]
x = rim(z)
steel = material("Frame", 0x5468a8, .22, .9)
for g, r, m in ((1.0, .058, steel), (1.035, .020, steel)):
    loop = [(a * g, -b * g, c * g) for a, b, c in zip(x, side(x, z), z)] + [(a * g, b * g, c * g) for a, b, c in zip(x[::-1], side(x, z)[::-1], z[::-1])]
    curves("Frame", [loop + loop[:1]], r, m, 6)
# Guard below the frame, with a row of worn marks.
guard = skin("Guard", lambda x, z: (x < rim(z) - .07) & (x > rim(z) - .52) & (z < -.02) & (z > -.86), 1.075, 220, bump(material("Guard", 0x46598c, .38, .6), 60, .08))
mark = emit("Marks", 0x9fe8ff, 1.5)
for i, h in enumerate(np.linspace(-.16, -.68, 8)):
    a = rim(h) - .20
    b = side(a / 1.09, h / 1.09) * 1.09 + .015
    curves("Mark", [[(a - .03, -b, h + .075), (a, -b, h - .06), (a + .05, -b, h - .06)]], .011, mark, 1)


def dead(p):
    """Hollow head: no eyes, no flesh, one side broken"""
    q = p.copy()
    q[..., 1] = np.abs(q[..., 1])
    d = egg(q, (-.10, 0, .30), (.56, .41, .46))
    d = smin(d, egg(q, (.31, .10, .315), (.15, .20, .085)), .10)
    d = smin(d, egg(q, (.25, 0, -.10), (.21, .19, .25)), .10)
    d = smin(d, path(q, ((.33, .20, .00), (.20, .33, -.06), (-.16, .385, .02)), (.07, .055, .04)), .05)
    d = smin(d, cone(q, (.40, 0, .26), (.545, 0, .07), .05, .028), .05)
    # The jaw is a plate on edge: tall seen from the side, thin seen from the front.
    f = q * np.array((1, 1.9, 1), F)
    jaw = smin(path(f, ((.40, 0, -.60), (.36, .22, -.60), (.06, .52, -.54)), (.125, .125, .10)), path(f, ((.04, .53, -.53), (-.12, .64, -.08)), (.13, .085)), .06)
    jaw = smax(jaw, q[..., 2] + .47 + .30 * np.clip(-q[..., 0] + .02, 0, 1) * -4, .03)
    d = np.minimum(d, jaw)
    d = smax(d, -egg(q, (.35, .23, .135), (.158, .24, .145)), .025)
    d = smax(d, -egg(q, (.53, 0, -.045), (.10, .085, .105)), .03)
    d = smax(d, -egg(q, (.08, .47, .20), (.24, .13, .22)), .08)
    # Teeth: two rows on a bow, cut one by one.
    a = np.arctan2(q[..., 1], q[..., 0] - .20)
    rho = np.hypot(q[..., 1], q[..., 0] - .20)
    row = np.maximum(np.abs(rho - .215) - .030 - .010 * np.cos(a * 22), np.abs(q[..., 2] + .425) - .125)
    row = smax(row, .018 - np.abs(q[..., 2] + .425 + .02 * np.sin(a * 3)), .012)
    row = np.maximum(row, .006 - np.abs(np.sin(a * 11)) * .05)
    row = np.maximum(row, np.abs(a) - 1.35)
    d = smin(d, row, .012)
    crack = np.abs(noise(p, 3.1, 4) + .3 * noise(p, 9, 2)) - .022
    d = smax(d, -np.maximum(crack, d + .03), .008)
    return d + .006 * fbm(p, 14, 3, 1)


bone = bump(material("Bone", 0xcfe0d4, .46), 55, .16)
bone.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = .25
o = sculpt(dead, (-.72, -.48, -.84), (.62, .48, .80), .0085, bone, 1, "Head")
o.scale, o.location = (.98, .98, .98), (.10, 0, -.02)
pit = material("Pit", 0x020203, 1.)
for s in (-1, 1):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=40, ring_count=24, location=(.43, s * .125, .115))
    bpy.context.object.scale = (.112, .100, .104)
    bpy.context.object.data.materials.append(pit)
bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(.52, 0, -.065))
bpy.context.object.scale = (.07, .06, .085)
bpy.context.object.data.materials.append(pit)
bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(.10, 0, -.40))
bpy.context.object.scale = (.20, .20, .22)
bpy.context.object.data.materials.append(pit)
# Glass: clear, bright only where it turns away from the eye.
g = D.materials.new("Glass")
g.use_nodes = True
t = g.node_tree
t.nodes.clear()
N = {k: t.nodes.new("ShaderNode" + v) for k, v in dict(o="OutputMaterial", a="AddShader", b="AddShader", c="BsdfTransparent", s="BsdfGlossy", e="Emission", w="LayerWeight", p="Math", xyz="SeparateXYZ", tc="TexCoord", r="ValToRGB", m="Math", mr="MapRange").items()}
N["s"].inputs["Color"].default_value, N["s"].inputs["Roughness"].default_value = (.05, .06, .08, 1), .06
N["w"].inputs[0].default_value = .5
N["p"].operation, N["p"].inputs[1].default_value = "POWER", 4.2
N["m"].operation = "MULTIPLY"
N["mr"].inputs["From Min"].default_value, N["mr"].inputs["From Max"].default_value = -1.06, 1.06
ramp_ = N["r"].color_ramp
for i, (at, c) in enumerate(((.04, 0x8a5ae0), (.22, 0x5a50e8), (.38, 0x70d8d0), (.56, 0xf2fff0), (.72, 0xa8f0ff), (.86, 0x3c5cf0), (.97, 0x3040d0))):
    e = ramp_.elements[i] if i < 2 else ramp_.elements.new(at)
    e.position, e.color = at, (*map(float, lin(c)), 1)
L = t.links.new
L(N["tc"].outputs["Object"], N["xyz"].inputs[0])
L(N["xyz"].outputs[2], N["mr"].inputs[0])
L(N["mr"].outputs[0], N["r"].inputs[0])
L(N["r"].outputs[0], N["e"].inputs[0])
L(N["w"].outputs["Facing"], N["p"].inputs[0])
L(N["p"].outputs[0], N["m"].inputs[0])
N["m"].inputs[1].default_value = 1.7
L(N["m"].outputs[0], N["e"].inputs[1])
L(N["c"].outputs[0], N["a"].inputs[0])
L(N["s"].outputs[0], N["a"].inputs[1])
L(N["a"].outputs[0], N["b"].inputs[0])
L(N["e"].outputs[0], N["b"].inputs[1])
L(N["b"].outputs[0], N["o"].inputs[0])
skin("Glass", lambda x, z: x > rim(z), .99, 260, g)
# Neck: rings, hoses, and a ribbed strap over the shoulder.
dark = material("Rubber", 0x20284a, .45, .2)
for i in range(6):
    a = np.linspace(0, 2 * np.pi, 60)
    r = .50 + .05 * i
    curves("Ring", [[(-.12 - .03 * i + r * np.cos(q), r * .8 * np.sin(q), -.98 - .085 * i + .10 * np.cos(q)) for q in a]], .05, dark, 4)
for i in range(9):
    a = -2.7 + i * .27
    curves("Hose", [[(-.18 + .62 * np.cos(a) - .2 * q, .55 * np.sin(a) - .25 * q, -.72 - .95 * q - .12 * np.sin(q * np.pi)) for q in np.linspace(0, 1, 24)]], rng.uniform(.018, .04), panel, 4)
q = np.linspace(0, 1, 26)[:, None]
strap = np.array((-.62, -.95, -1.42)) * (1 - q) ** 2 + 2 * q * (1 - q) * np.array((-.10, -1.2, -1.55)) + q ** 2 * np.array((.32, -1.05, -2.25))
rib = emit("Ribs", 0x8fd4ff, 1.1)
curves("Strap", [list(strap)], .055, steel, 5)
for i, c in enumerate(strap[1:-1]):
    if rng.random() < .88:
        curves("Rib", [[c + np.array((-.03, -.06, -.10)), c + np.array((.06, -.07, .075))]], .013, rib if i % 5 else mark, 2)
sculpt(lambda p: smin(egg(p, (.05, 0, -2.15), (1.0, .95, .75)), egg(p, (.35, -.45, -1.72), (.36, .3, .28)), .2) + .02 * fbm(p, 3, 3), (-1.1, -1.05, -2.6), (1.2, 1.05, -1.2), .03, bump(material("Suit", 0x202c5c, .42, .3), 14, .3), 2, "Suit")
# Cold in front, green from above, red-violet from behind.
lamp((3.2, -2.2, 1.0), (.2, 0, 0), 0xc8f4ff, 52, .35)
lamp((1.2, -2.0, 2.8), (.2, 0, .2), 0x58ff9a, 34, .4)
lamp((-1.0, -3.4, -.4), (-.2, 0, -.2), 0x2c4cff, 34, 1.2)
lamp((-3.4, -1.2, 1.4), (-.5, 0, .2), 0xff1a90, 190, 1.2)
lamp((-2.2, 1.8, -.8), (-.3, 0, -1.2), 0xff2a70, 120, 1)
lamp((2.6, -1.6, -2.4), (.2, -.4, -1.7), 0x40a8ff, 45, .5)
cam = camera((-.46, -9, -.42), (-.46, 0, -.42), 50)
cam.data.type, cam.data.ortho_scale = "ORTHO", 6.6
img = shoot("helmet", 1920, 1048, 72, 10)
s = Signal(img, 6)
X, Y = s.x / s.w, s.y / s.h
s.bloom(.30, (4, 18, 70), .45)
# The back of the helmet leaves as light: two clouds, held row by row.
row = np.repeat(s.r.normal(size=s.h // 2 + 1), 2)[:s.h, None]
hue = lin(0xe0128a)
for cx, cy, wx, wy, p in ((.455, .155, .075, .075, .85), (.385, .245, .05, .10, .38), (.315, .50, .055, .11, .36), (.36, .56, .05, .05, .30)):
    d = ((X + .012 * row - cx) / (wx * np.where(X < cx, 1.5, .7))) ** 2 + ((Y - cy) / wy) ** 2
    free = np.clip(1 - s.blur(np.clip(s.lum() * 6, 0, 1), 5) * .8, 0, 1)
    s.i += (np.exp(-d) * p * .62 * (.25 + .75 * np.clip(row * .8 + .5, 0, 1)) * free)[..., None] * hue
back = np.clip((.52 - X) / .06, 0, 1) * (s.lum() > .02) * (s.r.random(s.h)[:, None] < .4)
s.drag(back, s.r.uniform(6, 80, s.h), -1, .6)
w = s.weak((.17, .02, .6), (.70, .02, .5), (.82, .05, .8), (.93, .04, .9), (.50, .012, .3))
s.panels(26, w, 46, ((.03, .2), (.002, .007)))
s.roll(s.bands(2, 7, .35) * (3 + 42 * w))
s.split(1.5 + 6 * w)
cool = [lin(0xffd8ec) * 1.1, lin(0xe8f0ff), lin(0xffb0c8)]
for y, a, b, n in ((.216, 0, .30, .8), (.224, .28, .41, .9), (.35, 0, .28, .3), (.495, 0, .22, .45), (.508, .30, .38, .8), (.69, 0, .5, .75), (.697, .1, .46, .6), (.82, 0, .38, .55), (.365, .70, .93, .45), (.385, .71, .78, .6), (.49, .73, .9, .5), (.51, .73, .97, .35), (.54, .73, .81, .6), (.695, .62, .77, .5)):
    s.beads([y], cool, a, b, 1.5, n)
for _ in range(60):
    y, a = s.r.uniform(.3, .98), s.r.uniform(.1, .75)
    s.beads([y], [lin(c) for c in ((0x2030ff, 0xff1450, 0x30ff50, 0xffc020)[s.r.integers(4)],)], a, a + s.r.uniform(.01, .07), .6, .8)
s.weave(4, .62)
s.i *= 1.5
s.grain(.05)
s.vignette(.4)
save(s.i, "helmet")
