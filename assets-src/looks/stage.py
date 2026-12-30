"""Shared stage for the look pictures: empty scene, lights, passes, and the signal damage that runs on the linear render inside Blender."""
import os
import sys

import addon_utils
import bpy
import numpy as np
import OpenImageIO as oiio
from mathutils import Vector

F = np.float32
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = ARGS[0] if ARGS else "/tmp"
SCALE = float(ARGS[1]) if len(ARGS) > 1 else .5
D = bpy.data
MARKS = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    w = D.worlds.new("Black")
    bpy.context.scene.world = w
    w.use_nodes = True
    for n in w.node_tree.nodes:
        if n.type == "BACKGROUND":
            n.inputs[0].default_value, n.inputs[1].default_value = (0, 0, 0, 1), 0
    return bpy.context.scene


def plugin(key):
    m = addon_utils.enable("bl_ext.user_default." + key, default_set=True)
    if not m:
        raise RuntimeError(f"Cannot register {key}")
    return m


def lin(h):
    v = np.array([(h >> s & 255) / 255 for s in (16, 8, 0)], F)
    return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)


def material(name, color=0x808080, rough=.5, metal=0., glow=0., **more):
    m = D.materials.new(name)
    m.use_nodes = True
    s = m.node_tree.nodes["Principled BSDF"].inputs
    c = (*map(float, lin(color)), 1)
    s["Base Color"].default_value = c
    s["Roughness"].default_value, s["Metallic"].default_value = rough, metal
    if glow:
        s["Emission Color"].default_value, s["Emission Strength"].default_value = c, glow
    for k, v in more.items():
        s[k.replace("_", " ")].default_value = v
    return m


def emit(name, color, power):
    m = D.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    e, o = t.nodes.new("ShaderNodeEmission"), t.nodes.new("ShaderNodeOutputMaterial")
    e.inputs[0].default_value, e.inputs[1].default_value = (*map(float, lin(color)), 1), power
    t.links.new(e.outputs[0], o.inputs[0])
    return m


def link(o, *mats):
    bpy.context.scene.collection.objects.link(o)
    for m in mats:
        o.data.materials.append(m)
    return o


def mesh(name, verts, faces, *mats, smooth=False):
    me = D.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], faces)
    if smooth:
        me.shade_smooth()
    return link(D.objects.new(name, me), *mats)


def curves(name, lines, radius, mat, res=2):
    """lines: lists of points, or of (point, radius factor)"""
    cu = D.curves.new(name, "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", radius, res
    for pts in lines:
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for q, v in zip(sp.points, pts):
            if len(v) == 2:
                q.co, q.radius = (*map(float, v[0]), 1), float(v[1])
            else:
                q.co = (*map(float, v), 1)
    return link(D.objects.new(name, cu), mat)


def picture(name, a):
    """Own pixel maps, painted by formula; row 0 is the bottom"""
    h, w = a.shape[:2]
    im = D.images.new(name, w, h, float_buffer=True)
    im.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1))], -1).astype(F).ravel())
    im.pack()
    m = D.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    e, o, i = t.nodes.new("ShaderNodeEmission"), t.nodes.new("ShaderNodeOutputMaterial"), t.nodes.new("ShaderNodeTexImage")
    i.image, i.interpolation = im, "Linear"
    t.links.new(i.outputs[0], e.inputs[0])
    t.links.new(e.outputs[0], o.inputs[0])
    return m


def quad(name, p, mat):
    o = mesh(name, p, [(0, 1, 2, 3)], mat)
    uv = o.data.uv_layers.new()
    for l, c in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        l.uv = c
    return o


def ramp(t, stops):
    k = [s[0] for s in stops]
    c = np.stack([lin(s[1]) for s in stops])
    return np.stack([np.interp(t, k, c[:, i]) for i in range(3)], -1)


def bump(m, scale=40, strength=.3, detail=4, stretch=(1, 1, 1), kind="ShaderNodeTexNoise", distance=1.):
    """Surface relief from a pattern; several calls stack"""
    t = m.node_tree
    p = t.nodes["Principled BSDF"].inputs["Normal"]
    c, mp, n, b = (t.nodes.new(k) for k in ("ShaderNodeTexCoord", "ShaderNodeMapping", kind, "ShaderNodeBump"))
    mp.inputs["Scale"].default_value = stretch
    n.inputs["Scale"].default_value = scale
    if "Detail" in n.inputs:
        n.inputs["Detail"].default_value = detail
    b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = strength, distance
    if p.links:
        t.links.new(p.links[0].from_socket, b.inputs["Normal"])
    t.links.new(c.outputs["Object"], mp.inputs[0])
    t.links.new(mp.outputs[0], n.inputs["Vector"])
    t.links.new(n.outputs[0], b.inputs["Height"])
    t.links.new(b.outputs[0], p)
    return m


def works(o, heights, taper=(.55, .95)):
    """Panels and small works on every face, by the Discombobulator plug-in"""
    m = plugin("discombobulator")
    s = bpy.context.scene
    cls = m.mesh_discombobulator.VIEW3D_OT_tools_discombobulate
    cls.DISC_doodads = s.discombobulator.DISC_doodads
    before = set(D.objects)
    for q in bpy.context.selected_objects:
        q.select_set(False)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    for f in o.data.polygons:
        f.select = True
    bpy.ops.discombobulate.ops(minHeight=heights[0], maxHeight=heights[1], minTaper=taper[0], maxTaper=taper[1])
    new = [q for q in D.objects if q not in before]
    if not new:
        raise RuntimeError("Discombobulator made nothing")
    for q in new:
        if not q.data.materials:
            q.data.materials.append(o.data.materials[0])
    return new


def aim(o, at):
    o.rotation_euler = (Vector(at) - o.location).to_track_quat("-Z", "Y").to_euler()


def lamp(at, to, color, power, size=.5, kind="AREA", size_y=None):
    la = D.lights.new("Lamp", kind)
    la.energy, la.color = power, tuple(map(float, lin(color)))
    if kind == "AREA":
        la.size = size
        if size_y:
            la.shape, la.size_y = "RECTANGLE", size_y
    o = D.objects.new("Lamp", la)
    o.location = at
    bpy.context.scene.collection.objects.link(o)
    aim(o, to)
    return o


def camera(at, to, lens=50, shift=(0, 0)):
    c = D.objects.new("Camera", D.cameras.new("Camera"))
    c.location, c.data.lens = at, lens
    c.data.shift_x, c.data.shift_y = shift
    bpy.context.scene.collection.objects.link(c)
    bpy.context.scene.camera = c
    aim(c, to)
    bpy.context.view_layer.update()
    return c


def human(gender=.5, targets=()):
    """Neutral adult body from MPFB (plug-in, CC0 mesh), helpers removed. Nobody is portrayed."""
    plugin("mpfb")
    from bl_ext.user_default.mpfb.services.humanservice import HumanService
    from bl_ext.user_default.mpfb.services.targetservice import TargetService
    info = TargetService.get_default_macro_info_dict()
    info.update(gender=gender, age=.5, muscle=.55, weight=.42)
    body = HumanService.create_human(macro_detail_dict=info)
    base = os.path.join(os.path.dirname(sys.modules["bl_ext.user_default.mpfb"].__file__), "data/targets")
    for path, w in targets:
        TargetService.load_target(body, os.path.join(base, path + ".target.gz"), weight=w, name=path.split("/")[-1])
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    if body.data.shape_keys:
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    # Points for lids, lashes and lips, read before the helper parts go.
    co = crown(body)
    for g in body.vertex_groups:
        if any(k in g.name for k in ("lash", "lips", "joint-l-eye", "joint-r-eye")):
            MARKS[g.name] = co[[v.index for v in body.data.vertices if any(q.group == g.index for q in v.groups)]]
    for m in list(body.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    body.data.materials.clear()
    body.data.shade_smooth()
    return body


def crown(body):
    co = np.empty(len(body.data.vertices) * 3, F)
    body.data.vertices.foreach_get("co", co)
    return co.reshape(-1, 3)


def shoot(name, w, h, samples=64, bounces=4):
    """Renders and returns the linear picture"""
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    c = s.cycles
    c.samples, c.max_bounces, c.use_denoising = max(8, int(samples * min(1, SCALE * 1.3))), bounces, True
    c.device = "CPU"
    r = s.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, int(100 * SCALE)
    s.view_settings.view_transform = "Raw"
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, name + ".blend"), compress=True)
    r.image_settings.file_format, r.image_settings.color_depth = "OPEN_EXR", "16"
    r.filepath = os.path.join(OUT, name + ".exr")
    # AGAIN=1 keeps the last render and repeats only the signal damage.
    if not (os.environ.get("AGAIN") and os.path.exists(r.filepath)):
        bpy.ops.render.render(write_still=True)
    img = np.asarray(oiio.ImageInput.open(r.filepath).read_image(0, 0, 0, 3, "float"), F)
    return np.nan_to_num(img)


def save(img, name):
    img = np.clip(img, 0, None)
    img = np.where(img < .7, img, .7 + .3 * (1 - np.exp(-(img - .7) / .3)))
    img = np.clip(img, 0, 1)
    out = np.where(img <= .0031308, img * 12.92, 1.055 * img ** (1 / 2.4) - .055)
    out = out + np.random.default_rng(1).normal(0, .006, out.shape[:2])[..., None]
    f = os.path.join(OUT, name + ".png")
    o = oiio.ImageOutput.create(f)
    o.open(f, oiio.ImageSpec(img.shape[1], img.shape[0], 3, "uint8"))
    o.write_image(np.ascontiguousarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)))
    o.close()
    print("picture", f, img.shape[1], img.shape[0], flush=True)


class Signal:
    """The failing transmission. k scales every length, so a preview looks like the final picture."""

    def __init__(self, img, seed=3, width=1920):
        self.i = img.astype(F)
        self.h, self.w = img.shape[:2]
        self.k = self.w / width
        self.r = np.random.default_rng(seed)
        self.y, self.x = np.mgrid[0:self.h, 0:self.w]

    def px(self, v):
        return max(1, int(round(v * self.k)))

    def lum(self):
        return self.i @ np.array([.2126, .7152, .0722], F)

    def blur(self, a, sx, sy=None):
        sy = sx if sy is None else sy
        for ax, s in ((1, sx * self.k), (0, sy * self.k)):
            if s < .4:
                continue
            n = a.shape[ax]
            f = np.fft.rfftfreq(2 * n) * 2 * np.pi
            g = np.exp(-(f * s) ** 2 / 2)
            q = np.moveaxis(a, ax, 0)
            q = np.concatenate([q, q[::-1]])
            t = np.fft.irfft(np.fft.rfft(q, axis=0) * g.reshape(-1, *[1] * (q.ndim - 1)), 2 * n, axis=0)[:n]
            a = np.moveaxis(t, 0, ax).astype(F)
        return a

    def bloom(self, amount=.35, size=(6, 28, 90), at=.55):
        hot = np.clip(self.i - at, 0, 6)
        self.i = self.i + sum(self.blur(hot, s) * a for s, a in zip(size, (amount, amount * .7, amount * .5)))

    def bands(self, lo, hi, amount):
        out, i = np.zeros(self.h, F), 0
        while i < self.h:
            n = self.px(self.r.uniform(lo, hi))
            out[i:i + n] = self.r.normal() if self.r.random() < amount else 0
            i += n
        return out

    def weak(self, *zones):
        """Damage per row: (height 0..1, width, strength)"""
        t = np.arange(self.h) / self.h
        return np.clip(sum(a * np.exp(-((t - c) / w) ** 2) for c, w, a in zones), 0, 1).astype(F)

    def roll(self, shift):
        self.i = self.i[self.y, np.clip(self.x - np.rint(shift * self.k).astype(int)[:, None], 0, self.w - 1)]

    def split(self, gap, y=0):
        """Red one way, blue the other; gap per row or one number"""
        g = np.rint(np.broadcast_to(np.asarray(gap, F), (self.h,)) * self.k).astype(int)[:, None]
        yr = np.clip(self.y - int(y * self.k), 0, self.h - 1)
        self.i = np.stack([self.i[yr, np.clip(self.x - g, 0, self.w - 1), 0], self.i[..., 1], self.i[yr, np.clip(self.x + g, 0, self.w - 1), 2]], -1)

    def drag(self, mask, length, side=1, gain=1., hold=.985):
        """Rows run out sideways: a light trail that starts wherever mask is set"""
        src = self.i * mask[..., None] if mask.ndim == 2 else self.i * mask
        l = np.maximum(np.broadcast_to(np.asarray(length, F), (self.h,)) * self.k, .5)
        fade = np.exp(-1 / l)[:, None]
        acc, out = np.zeros((self.h, 3), F), np.zeros_like(self.i)
        for x in (range(self.w) if side > 0 else range(self.w - 1, -1, -1)):
            acc = np.maximum(acc * fade, src[:, x])
            out[:, x] = acc
        self.i = np.maximum(self.i, out * gain)

    def beads(self, rows, colors, x0=0., x1=1., power=1.6, density=.5):
        """Dropouts: rows of small lights that swell to drops"""
        lay = np.zeros_like(self.i)
        for ry in rows:
            y0, x = int(ry * self.h), x0 * self.w
            while x < x1 * self.w:
                if self.r.random() < density:
                    big = self.r.random() < .12
                    a, b = self.k * (self.r.uniform(14, 34) if big else self.r.uniform(1.5, 7)), self.k * (self.r.uniform(2.4, 4.6) if big else self.r.uniform(.8, 1.9))
                    c = colors[self.r.integers(len(colors))]
                    ys, xs = slice(max(0, int(y0 - 5 * b)), min(self.h, int(y0 + 5 * b) + 1)), slice(max(0, int(x - 3 * a)), min(self.w, int(x + 3 * a) + 1))
                    dx, dy = (self.x[ys, xs] - x) / a, (self.y[ys, xs] - y0) / b
                    g = np.exp(-(dy * (1 + 1.4 * np.abs(dx))) ** 2 - np.abs(dx) ** 1.6 * 1.7)
                    lay[ys, xs] = np.maximum(lay[ys, xs], g[..., None] * c * power * self.r.uniform(.35, 1))
                x += self.k * self.r.uniform(5, 26)
        self.i = self.i + lay

    def weave(self, pitch=4, depth=.75, triad=True):
        """Glass of an old screen: lines, and dots in three colours"""
        p = max(2, self.px(pitch))
        row = .5 + .5 * np.cos(2 * np.pi * (self.y / p))
        self.i = self.i * (1 - depth + depth * 1.75 * row)[..., None]
        if triad:
            ph = 2 * np.pi * self.x / max(3, self.px(pitch * .8))
            m = np.stack([.5 + .5 * np.cos(ph + o) for o in (0, 2.09, 4.19)], -1)
            self.i = self.i * (1 - depth * .6 + depth * .6 * 2 * m)

    def panels(self, n, weak, jump=60, size=((.04, .3), (.006, .05))):
        """Blocks of the picture that have moved"""
        p = (weak + .02) / (weak + .02).sum()
        old = self.i.copy()
        for _ in range(n):
            w, h = int(self.r.uniform(*size[0]) * self.w), max(2, int(self.r.uniform(*size[1]) * self.h))
            y, x = int(np.clip(self.r.choice(self.h, p=p) - h // 2, 0, self.h - h)), int(self.r.uniform(0, 1 - w / self.w) * self.w)
            sx = int(np.clip(x + self.r.normal() * jump * self.k, 0, self.w - w))
            self.i[y:y + h, x:x + w] = old[y:y + h, sx:sx + w] * self.r.uniform(.7, 1.3)

    def segments(self, n, zone, size=((40, 420), (3, 22)), power=1.2, pitch=5):
        """Blocks of rows held at one colour and shown as dots; zone: chance per pixel"""
        z = np.clip(self.blur(zone.astype(F), 3), 0, None).astype(float)
        p = z.ravel() / z.sum()
        src = self.blur(self.i, 10, 2)
        q = max(2, self.px(pitch))
        dots = np.clip(1.5 * np.sin(np.pi * self.x / q) ** 2, 0, 1) * np.clip(1.6 * np.sin(np.pi * self.y / q) ** 2, 0, 1)
        for at in self.r.choice(p.size, n, p=p):
            y, x = divmod(int(at), self.w)
            w, h = self.px(self.r.uniform(*size[0])), self.px(self.r.uniform(*size[1]))
            x0, y0 = max(0, x - w // 2), max(0, y - h // 2)
            b = (slice(y0, min(self.h, y0 + h)), slice(x0, min(self.w, x0 + w)))
            c = src[min(self.h - 1, y), int(np.clip(self.w / 2 + (x - self.w / 2) * .72, 0, self.w - 1))]
            c = c / max(.12, c.max()) * power * self.r.uniform(.25, 1)
            t = np.linspace(-1, 1, b[1].stop - b[1].start)
            a = (np.clip(1.6 - 1.6 * np.abs(t) ** 3, 0, 1) * self.r.uniform(.5, 1))[None, :, None]
            lit = dots[b][..., None] * c if self.r.random() < .75 else np.broadcast_to(c * .6, self.i[b].shape)
            self.i[b] = self.i[b] * (1 - a * .8) + lit * a

    def star(self, x, y, color, power=3., reach=300, tall=6, ray=0.):
        """Lamp flare: hot point, long flat streak, one tilted ray"""
        dx, dy = (self.x / self.w - x) * self.w / self.k, (self.y / self.h - y) * self.h / self.k
        g = np.exp(-np.hypot(dx, dy) / (tall * 2.2)) * 2 + np.exp(-np.abs(dx) / reach - np.abs(dy) / tall) + .35 * np.exp(-np.abs(dx) / (reach * 2.2) - np.abs(dy) / (tall * .35))
        for a in (.5, 2.1, 2.7):
            g += .4 * np.exp(-np.abs(dx * np.sin(a) - dy * np.cos(a)) / 2 - np.hypot(dx, dy) / (tall * 6))
        out = g[..., None] * color * power + (np.exp(-np.hypot(dx, dy) / tall) * power)[..., None]
        if ray:
            out += (np.exp(-np.abs(dx * np.sin(.42) - dy * np.cos(.42)) / 16 - np.hypot(dx, dy) / ray) * .45)[..., None] * lin(0x2038ff) * power
        self.i = self.i + out

    def grain(self, amount=.03):
        self.i = self.i * (1 + self.r.normal(0, amount, self.i.shape[:2] + (1,)).astype(F)) + np.abs(self.r.normal(0, amount * .06, self.i.shape[:2] + (1,))).astype(F)

    def vignette(self, amount=.7):
        d = np.hypot(self.x / self.w - .5, self.y / self.h - .5)
        self.i = self.i * (1 - amount * np.clip((d - .3) / .42, 0, 1) ** 1.5)[..., None]
