"""Containment column of the Ferrofluid Forge: a spine whose ribs hold a spiny black fluid under a dark shell, broken open.

Detailed master, metres, Z up, front to -Y, 3.2 m high. From the checkout root:
blender-game-assets compose assets-src/machines/ferrofluid_vat.py <new dir> \
  --plugins discombobulator,extra_mesh_objects,tech_cables,tpms_lab,cell_fracture,boltfactory --seed 37
Then scripts/blender/machine_bake.py lays the detail onto game().
"""
import os
import random
import sys
from math import cos, pi, sin, sqrt

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from machine_kit import Kit, bezier, spines

DROP, CORE = (.02, -.04, 1.36), .25
SPINES = spines(37, 78, -.75)
BACK = [(0, .5, .16), (.02, .74, 1.1), (-.03, .6, 2.2), (0, .3, 2.95)]
FOOT = [(0, .8), (.09, .8), (.2, .68), (.24, .5)]
SHELL = [(.26, .6), (.5, .66), (1.3, .69), (2.0, .66), (2.2, .6)]
LEFT = (.62, 2.45)
RIGHT = (-2.45, -1.35)
RIGHT_RINGS = [(.26, .6), (.5, .66), (.98, .68)]
# The head is cut into three slices, the middle one has jumped to the side.
HEAD = [([(2.3, .5), (2.38, .62), (2.58, .67)], (0, 0)), ([(2.6, .67), (2.78, .65)], (.13, -.05)), ([(2.8, .64), (3.08, .61), (3.2, .53), (3.2, .43), (3.06, .4)], (0, 0))]
RING = (.5, 5.2)  # the lit arc in the crown, the rest is dead
RIBS = [(z, side, reach) for z, l, r in ((.62, 1, .8), (.86, 1, .95), (1.1, .95, .42), (1.34, 1, .3), (1.58, .9, .85), (1.82, 1, 1), (2.04, .95, .9)) for side, reach in ((1, l), (-1, r))]
HOSES = [([(-.3, -.25, 2.36), (-.62, -.55, 2.0), (-.42, -.62, .9), (-.5, -.38, .16)], .042), ([(-.42, -.1, 2.36), (-.85, -.35, 1.7), (-.82, -.3, .8), (-.6, -.2, .14)], .055),
         ([(.4, .3, 2.36), (.78, .5, 1.9), (.7, .55, .7), (.5, .42, .16)], .05), ([(.2, .44, 2.36), (.5, .85, 1.5), (.42, .84, .8), (.3, .5, .16)], .038)]
TORN = [([(.34, -.3, 2.36), (.4, -.36, 2.1), (.36, -.42, 1.95), (.44, -.5, 1.74)], .02), ([(.42, -.16, 2.36), (.52, -.2, 2.0), (.62, -.2, 1.8), (.57, -.3, 1.5)], .026),
        ([(.24, -.42, 2.36), (.25, -.5, 2.2), (.3, -.5, 2.12), (.27, -.56, 2.0)], .015)]
TUBES = [((-.24, .2, .5), (-.24, .2, 1.52)), ((-.18, .16, 1.68), (-.31, .24, 2.26))]
GLASS = [(-1.05, .34, .16), (-.72, .1, .14), (-.42, .27, .18), (-.05, .06, .15), (.24, .2, .13), (.52, .42, .17), (.88, .12, .15)]


def rib(z, side, reach, n):
    out = []
    for i in range(n + 1):
        t = i / n
        a = pi - .16 - t * reach * 2.3
        r = .47 + .05 * sin(pi * t)
        out.append((-side * r * sin(a), -r * cos(a) * 1.02 + .02, z + .13 * sin(pi * t * .9) - .16 * t))
    return out


def thick(reach):
    broken = reach < .5
    return lambda t: .046 * (1 - (.25 if broken else .72) * t) * (1 + .25 * sin(pi * min(1, t * 3)))


def splinter(a, h, w):
    """Broken glass standing in the lower collar."""
    def at(b, z):
        return (-.4 * sin(b), -.4 * cos(b) + .02, z)
    return [at(a - w, .5), at(a + w, .5), at(a + w * .75, .5 + h * .45), at(a + w * .1, .5 + h), at(a - w * .6, .5 + h * .3)]


def vertebrae():
    path = bezier(BACK, 13)
    return [(p, (path[min(i + 1, 13)] - path[max(i - 1, 0)]).normalized(), 1 - .035 * i) for i, p in enumerate(path)]


def assemble(run, seed, modules, image):
    from generators import settings
    from studio import finish
    ops, c, kit = bpy.ops, bpy.context, Kit()
    rnd = random.Random(seed)

    def lin(h):
        return tuple((v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in ((h >> s & 255) / 255 for s in (16, 8, 0)))
    # "<role>:<tile>" is read by the bake. Colours: palette of ferrofluid_forge, the large shells in its darkest tones.
    second = finish("second:forged", lin(0x332c2a), .8, .4)
    hull = finish("hull:none", lin(0x211c1b), .75, .24)
    base = finish("base:oxide", lin(0x6e4632), .3, .6)
    metal = finish("metal:brushed", lin(0x9aa2aa), 1, .35)
    bone = finish("bone:sinew", lin(0x4a4341), .35, .42)
    ink = finish("ink:rubber", lin(0x130f0d), .1, .6)
    fluid = finish("fluid:none", lin(0x0b0909), .9, .08)
    light = finish("light:none", lin(0xb8683e), 0, .5, 3)

    def done(o, m, bevel=0.0, solid=0.0):
        o.data.materials.clear()
        o.data.materials.append(m)
        if solid:
            o.modifiers.new("solid", "SOLIDIFY").thickness = solid
        if bevel:
            b = o.modifiers.new("bevel", "BEVEL")
            b.width, b.segments, b.limit_method, b.angle_limit = bevel, 3, "ANGLE", .6
            o.modifiers.new("normals", "WEIGHTED_NORMAL")
        return o

    def made(fn):
        before = set(c.scene.objects)
        fn()
        return sorted(set(c.scene.objects) - before, key=lambda o: o.name)

    def greebles(w, d, nx, ny, low, high, place, mats):
        """Discombobulator panels on a flat grid, then each corner moved by place(x, y, height)."""
        def go():
            ops.mesh.primitive_grid_add(x_subdivisions=nx, y_subdivisions=ny, size=1)
            c.object.scale = (w, d, 1)
            ops.object.transform_apply(scale=True)
            cls = modules["discombobulator"].mesh_discombobulator.VIEW3D_OT_tools_discombobulate
            cls.DISC_doodads = c.scene.discombobulator.DISC_doodads
            run(ops.discombobulate.ops, minHeight=low, maxHeight=high, minTaper=.04, maxTaper=.2)
        for o in made(go):
            mw = o.matrix_world.copy()
            for v in o.data.vertices:
                p = mw @ v.co
                v.co = place(p.x, p.y, p.z)
            o.matrix_world = Matrix.Identity(4)
            done(o, mats[0], .0025)
            for m in mats[1:]:
                o.data.materials.append(m)
            for p in o.data.polygons:
                p.material_index = (0, 0, 0, 1, 0, 0, 0, 2)[(p.index // 5) % 8] if len(mats) > 2 else 0

    # Foot, with service gear sunk into the slope.
    done(kit.lathe(FOOT, 8, smooth=False, turn=pi / 8), hull, .012)
    greebles(.86, .86, 9, 9, .004, .03, lambda x, y, z: Vector((x, y, .238 + z)), (second, ink, metal))
    for i in range(8):
        a = pi / 4 * i
        done(kit.box((.795 * sin(a), -.795 * cos(a) * .925, .045), (.3, .03, .05), (0, 0, a), bottom=True), ink, .006)

    # Spine and ribs.
    path = bezier(BACK, 90)
    done(kit.tube(path, .05, 20), ink)
    for p, d, k in vertebrae():
        q = d.to_track_quat("Z", "Y")
        body = done(kit.lathe([(-.075, .085), (-.062, .118), (-.03, .1), (.03, .1), (.062, .118), (.075, .085)], 40, bottom=True), bone)
        body.matrix_world = Matrix.Translation(p) @ q.to_matrix().to_4x4() @ Matrix.Diagonal((k * 1.15, k, k, 1))
        done(kit.tube([p + Vector((0, .06, 0)), p + Vector((0, .17 * k, -.01)), p + Vector((0, .27 * k, -.09))], lambda t, k=k: .036 * k * (1 - .75 * t), 16, flat=1.8), bone)
        for s in (-1, 1):
            done(kit.tube([p + Vector((s * .08, 0, 0)), p + Vector((s * .16 * k, .02, .02)), p + Vector((s * .21 * k, .05, -.02))], lambda t, k=k: .034 * k * (1 - .5 * t), 14), bone)
    for z, side, reach in RIBS:
        done(kit.tube(rib(z, side, reach, 60), thick(reach), 20, flat=1.5), bone)
        for off in (.03, -.03):
            line = [Vector(p) + Vector((0, 0, off)) for p in rib(z, side, reach * .93, 40)]
            done(kit.tube(line, lambda t: .011 * (1 - .5 * t), 8), ink)
    # The socket under the fluid: a grown lattice.
    lattice, = made(lambda: run(ops.mesh.tpms_lab_add))
    size = max(lattice.dimensions)
    lattice.scale = (.86 / size, .86 / size, .52 / size)
    lattice.location = (0, .02, .42)
    done(lattice, bone)
    done(kit.lathe([(.47, .43), (.53, .44), (.54, .4), (.5, .38)], 96, (0, .02, 0), top=False), metal, .004)

    # The fluid.
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=7, radius=1)
    points = [(Vector(d), t) for d, t in SPINES]
    for v in bm.verts:
        d = v.co.normalized()
        h = 0
        for s, tall in points:
            off = sqrt(max(0, 2 - 2 * d.dot(s))) / .24
            if off < 1:
                h = max(h, tall * (1 - off) ** 1.8)
        v.co = d * (CORE + .3 * h)
    done(kit.add(bm, DROP), fluid)

    # Large shells: calm outside, one panel gap, a vent, gear on the inside.
    for (a0, a1), rings in ((LEFT, SHELL), (RIGHT, RIGHT_RINGS)):
        mid = a0 + (a1 - a0) * .58
        for b0, b1 in ((a0, mid - .012), (mid + .012, a1)):
            done(kit.shell(rings, b0, b1, .045, 40), hull, .008)
        done(kit.shell(rings, a0 + .02, a1 - .02, .02, 40, squash=.95), second)
    greebles(1.0, 1.25, 8, 9, .004, .022, lambda x, y, z: Vector((-(.612 - z) * sin(LEFT[0] + .75 + x * 1.3), -(.612 - z) * cos(LEFT[0] + .75 + x * 1.3), 1.2 + y)), (second, ink, metal))
    # Vent in the left shell.
    a = 1.28
    comb, = made(lambda: run(ops.mesh.honeycomb_add, rows=16, cols=9, diam=.045, edge=.011))
    mid = sum((v.co for v in comb.data.vertices), Vector()) / len(comb.data.vertices)
    for v in comb.data.vertices:
        p = v.co - mid
        b = a + p.x / .7
        z = 1.5 + p.y
        v.co = (-(.7 + .012) * sin(b), -(.7 + .012) * cos(b), z)
    done(comb, metal, solid=.02)
    done(kit.shell([(1.12, .712), (1.88, .706)], a - .24, a + .24, .03, 20), ink)
    done(kit.shell([(1.1, .724), (1.13, .73)], a - .27, a + .27, .05, 20), hull, .004)
    done(kit.shell([(1.87, .722), (1.9, .716)], a - .27, a + .27, .05, 20), hull, .004)
    # The right shell has burst: what is left of its upper half lies around the break.
    block = done(kit.shell([(.98, .68), (1.34, .69)], RIGHT[0], RIGHT[1], .045, 30), hull)
    ops.object.select_all(action="DESELECT")
    block.select_set(True)
    c.view_layer.objects.active = block
    bits = made(lambda: run(ops.object.add_fracture_cell_objects, source={"VERT_OWN"}, source_limit=26, source_noise=.8, margin=.002, use_recenter=True))
    bpy.data.objects.remove(block, do_unlink=True)
    for o in bits:
        if o.location.z > 1.1 + .12 * sin(o.location.x * 19 + o.location.y * 13):
            bpy.data.objects.remove(o, do_unlink=True)
        else:
            done(o, hull, .002)
    # Head in three slices. What is inside shows in the two cuts.
    for k, (rings, (x, y)) in enumerate(HEAD):
        done(kit.lathe(rings, 96, (x, y, 0), bottom=True), hull, .007)
    for z in (2.59, 2.79):
        done(kit.lathe([(z - .02, .6), (z + .02, .6)], 64, (.05, -.02, 0)), base)
    done(kit.lathe([(2.585, .61), (2.595, .61)], 64), light)
    greebles(.8, .8, 10, 10, .004, .05, lambda x, y, z: Vector((x, y, 2.33 - z)), (second, ink, metal))
    # Crown, seen most from the game camera: gear in the well, a light ring of which one part is dead.
    greebles(.6, .6, 7, 7, .01, .1, lambda x, y, z: Vector((x, y, 3.04 + z)), (second, ink, metal))
    for (a0, a1), m in ((RING, light), ((RING[1] + .08, RING[0] + 2 * pi - .08), ink)):
        done(kit.shell([(3.1, .405), (3.135, .405)], a0, a1, .03, 60), m)
    for a in (.4, 2.1, 3.3, 5.0):
        done(kit.tube([(.4 * sin(a), .4 * cos(a), 3.12), (.2 * sin(a + .5), .2 * cos(a + .5), 3.19), (.05, .02, 3.12)], .022, 14), ink)
    for i in range(3):
        done(kit.lathe([(2.42 + .05 * i, .652 + .006 * i), (2.426 + .05 * i, .652 + .006 * i)], 96, top=False), ink)

    # Tubes: one lit, one torn out of its socket.
    for i, (p, q) in enumerate(TUBES):
        p, q = Vector(p), Vector(q)
        d = (q - p).normalized()
        done(kit.tube([p, q], .026, 24), light)
        for e, s in ((p, -1), (q, 1)):
            done(kit.tube([e - d * .02 * s, e + d * .07 * s], .036, 24), metal, .004)
    # Hoses with wound cable, and torn ends.
    hosts = []
    for p, r in HOSES:
        path = bezier(p, 80)
        hosts.append(done(kit.tube(path, lambda t, r=r: r * (.9 + .1 * abs(cos(t * 100))), 20), ink))
        for e in (path[1], path[-2]):
            done(kit.ball(e, r * 1.4, 32, 16, (1, 1, .8)), metal)
    for k in (1, 2):
        ops.object.select_all(action="DESELECT")
        hosts[k].select_set(True)
        c.view_layer.objects.active = hosts[k]
        with modules["tech_cables"].props.Suspended():
            settings(hosts[k].tc_system, seed=seed + k, count=7, enabled=True)
            settings(hosts[k].tc_system.style, radius=.008, strands=3, length=1.6, angle=.7, sides=6, smooth=1, twist=.1)
        for i, o in enumerate(made(lambda: run(ops.tech_cables.generate))):
            o.data.materials.clear()
            o.data.materials.append((ink, second, base)[i % 3])
    for p, r in TORN:
        path = bezier(p, 30)
        done(kit.tube(path, r, 14), ink)
        end, d = path[-1], (path[-1] - path[-3]).normalized()
        for i in range(9):
            v = (d + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.6, .4))) * .55).normalized()
            done(kit.tube([end - d * .01, end + d * .04 + v * .02, end + v * rnd.uniform(.07, .12)], r * .16, 6), metal)
    # Glass.
    for a, h, w in GLASS:
        done(kit.shard(splinter(a, h * 1.5, w), .008), fluid, .002)
    # BoltFactory: a few fixings where the shells hang, no rows.
    bolt, = made(lambda: run(ops.mesh.bolt_add, bf_Head_Type="bf_Head_Hex", bf_Bit_Type="bf_Bit_None", bf_Thread_Length=3, bf_Shank_Length=0, bf_Div_Count=24))
    k = .036 / max(bolt.dimensions.x, 1e-6)
    done(bolt, metal)
    for a, z in ((LEFT[1] - .1, .42), (LEFT[1] - .1, 2.05), (LEFT[0] + .1, .42), (RIGHT[0] + .1, .42), (RIGHT[1] - .1, .42)):
        o = bolt.copy()
        c.collection.objects.link(o)
        r = .642 if z < 1 else .652
        o.matrix_world = Matrix.Translation((-r * sin(a), -r * cos(a), z)) @ Matrix.Rotation(-a, 4, "Z") @ Matrix.Rotation(pi / 2, 4, "X") @ Matrix.Scale(k, 4)
    bpy.data.objects.remove(bolt, do_unlink=True)
    for o in c.scene.objects:
        o["machine"] = 1


def game(kit):
    """The model the game draws, at most 3,000 triangles. The master is baked onto it."""
    kit.lathe(FOOT, 8, smooth=False, turn=pi / 8)
    for p, d, k in vertebrae():
        o = kit.lathe([(-.075, .1), (.0, .112), (.075, .1)], 6)
        o.matrix_world = Matrix.Translation(p) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Diagonal((k * 1.15, k, k, 1))
        kit.spike(p, (0, .27, -.07), .06, .29 * k, .05 * k, 3)
        for s in (-1, 1):
            kit.spike(p, (s * .21, .05, 0), .06, .23 * k, .045 * k, 3)
    for z, side, reach in RIBS:
        kit.tube(rib(z, side, reach, 6 if reach > .5 else 3), lambda t, f=thick(reach): f(t) * 1.15, 4, tip=False, flat=1.5)
    kit.lathe([(.22, .3), (.36, .42), (.5, .44), (.54, .4)], 12, (0, .02, 0))
    kit.ball(DROP, CORE * 1.06, 12, 7)
    for d, tall in SPINES:
        kit.spike(DROP, d, CORE * .9, CORE + .3 * tall, .052, 3)
    kit.shell(SHELL, *LEFT, .045, 9)
    kit.shell([(1.1, .725), (1.9, .719)], 1.01, 1.55, .03, 3)
    kit.shell(RIGHT_RINGS + [(1.08, .682)], *RIGHT, .045, 6)
    for rings, (x, y) in HEAD:
        kit.lathe(rings, 18, (x, y, 0), bottom=True)
    kit.shell([(3.1, .41), (3.14, .41)], *RING, .035, 14)
    for p, q in TUBES:
        kit.tube([p, q], .03, 5)
    for p, r in HOSES:
        kit.tube(bezier(p, 9), r * 1.12, 5, tip=False)
    for p, r in TORN:
        kit.tube(bezier(p, 5), r * 1.1, 3)
    for a, h, w in GLASS:
        kit.shard(splinter(a, h * 1.5, w), .008)
