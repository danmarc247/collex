"""Air gate of the Cyanotype Vault: an opened turbine column, a vented slab and a lintel with one large intake that stopped.

Detailed master, metres, Z up, front to -Y, 3.1 m high. From the checkout root:
blender-game-assets compose assets-src/machines/cyanotype_arch.py <new dir> \
  --plugins discombobulator,extra_mesh_objects,tech_cables,boltfactory --seed 37
Then scripts/blender/machine_bake.py lays the detail onto game().
"""
import os
import sys
from math import cos, pi, sin, tau

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.environ.get("COLLEX_ROOT", os.getcwd()), "scripts/blender"))
from machine_kit import bezier

WORN, EFFORT = .15, .5
TX, SX = -.68, .72  # turbine column and slab
WHEELS = [(.62, 0), (.95, .3), (1.28, .7), (1.61, 1.0), (1.94, 1.5)]  # height and turn of the rotor discs
OPEN = 1.0  # half the angle that is missing from the front of the column
INTAKE, IR = (.2, -.16, 2.64), .46
FAN = [i for i in range(11) if i not in (3, 4)]  # two blades are gone
LINTEL = [(-.96, 2.3), (.98, 2.3), (.98, 2.62), (.72, 2.84), (-.5, 2.84), (-.96, 2.66)]
CRACK = [(-.7, 2.84), (-.76, 2.72), (-.71, 2.58), (-.78, 2.46), (-.73, 2.3)]  # x and z on the front of the lintel
SHIFTED = [(-.93, -.775, 2.43), (-.725, -.3, 2.355)]  # the light line: ends and height on both sides of the crack
SLATS = [(i, .12 if i != 5 else .5) for i in range(9)]
HOSES = [([(-.4, .22, 2.4), (-.3, .3, 1.7), (-.38, .32, .8), (-.5, .26, .1)], .05), ([(.6, .3, 2.7), (.2, .47, 2.9), (-.2, .42, 2.8), (-.55, .25, 2.5)], .055),
         ([(1.0, .1, 2.5), (1.03, .2, 1.9), (.98, .28, 1.2), (.9, .34, .1)], .035)]
TORN = [([(-.12, -.2, 2.34), (-.1, -.26, 2.0), (-.2, -.22, 1.9), (-.16, -.3, 1.62)], .024), ([(.02, -.16, 2.34), (.04, -.2, 2.1), (.1, -.2, 2.0), (.07, -.26, 1.86)], .017)]


def blade(kit, r0, r1, wide, lean, n, thick):
    """One turbine blade along +X in the plane of its disc: (root, tip) chord and pitch."""
    bm = bmesh.new()
    rows = []
    for i in range(n + 1):
        t = i / n
        r, w, a = r0 + (r1 - r0) * t, wide[0] + (wide[1] - wide[0]) * t, lean[0] + (lean[1] - lean[0]) * t
        across, up = Vector((0, cos(a), sin(a))), Vector((0, -sin(a), cos(a)))
        c = Vector((r, .12 * wide[1] * sin(pi * t), 0))
        rows.append([bm.verts.new(p) for p in (c - across * w / 2, c + up * thick, c + across * w / 2, c - up * thick * .4)])
    for a, b in zip(rows, rows[1:]):
        for k in range(4):
            bm.faces.new((a[k], b[k], b[(k + 1) % 4], a[(k + 1) % 4]))
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.add(bm)


def slab(kit, outline, y0, y1):
    """Outline in x and z, pulled from y0 to y1."""
    return kit.shard([(x, y0, z) for x, z in outline], y1 - y0)


def turned(o, m):
    o.matrix_world = m @ o.matrix_world
    return o


TO_FRONT = Matrix.Translation(INTAKE) @ Matrix.Rotation(pi / 2, 4, "X")  # the disc plane faces -Y


def column(kit, n):
    a0, a1 = OPEN, tau - OPEN
    return [kit.shell([(.24, .3), (.34, .33), (1.2, .33)], a0, a1, .03, n, (TX, 0, 0)), kit.shell([(1.24, .33), (2.1, .33), (2.2, .3)], a0 + .35, a1, .03, n, (TX, 0, 0))]


def slat(kit, i, lean, grow=0.0):
    return kit.box((SX - .02, -.3, .5 + i * .17), (.36, .13 + grow, .022 + grow), (.55, lean - .12, 0), bottom=True)


def assemble(run, seed, modules, image):
    from master import Master
    b = Master(run, seed, modules)
    kit, done = b.kit, b.done
    hull = b.finish("hull:forged", 0x2c4a70, .6, .36)
    base = b.finish("base:oxide", 0x3a5c88, .4, .5)
    second = b.finish("second:brushed", 0x5b7391, .85, .36)
    pale = b.finish("pale:none", 0xa9b6c2, .5, .4)
    metal = b.finish("metal:brushed", 0x8ea2b8, 1, .3)
    ink = b.finish("ink:rubber", 0x0a1426, .1, .6)
    light = b.finish("light:none", 0xdce8f5, 0, .5, 2.6)

    # Feet.
    done(kit.lathe([(0, .34), (.1, .34), (.18, .33), (.25, .31)], 8, (TX, 0, 0), smooth=False, turn=pi / 8), hull, .01)
    done(kit.box((SX, .02, .1), (.58, .8, .2), taper=.9), hull, .014)
    # Turbine column: opened shell, shaft, five discs of blades.
    for o in column(kit, 60):
        done(o, hull, .006)
    done(kit.shell([(.3, .295), (2.12, .295)], OPEN + .05, tau - OPEN - .05, .01, 60, (TX, 0, 0)), ink)
    done(kit.lathe([(.2, .07), (2.3, .07)], 40, (TX, 0, 0)), metal)
    for z, turn in WHEELS:
        done(kit.lathe([(z - .07, .085), (z - .05, .13), (z + .05, .13), (z + .07, .085)], 48, (TX, 0, 0)), second, .004)
        done(kit.lathe([(z - .012, .134), (z + .012, .134)], 48, (TX, 0, 0), top=False), ink)
        for i in range(22):
            o = done(blade(kit, .12, .272, (.05, .07), (.5, .95), 8, .005), metal)
            turned(o, Matrix.Translation((TX, 0, z)) @ Matrix.Rotation(turn + tau * i / 22, 4, "Z"))
    for z in (.785, 1.445):
        done(kit.lathe([(z - .012, .2), (z + .012, .2)], 48, (TX, 0, 0), bottom=True), ink, .003)
    for z in (.36, 1.2, 1.24, 2.08):
        done(kit.shell([(z - .02, .335), (z - .016, .35), (z + .016, .35), (z + .02, .335)], OPEN + .02, tau - OPEN, .03, 60, (TX, 0, 0)), second, .003)
    done(kit.shell([(.42, .334), (1.14, .334)], OPEN + .012, OPEN + .036, .012, 4, (TX, 0, 0)), light)
    b.comb(14, 14, .036, .009, lambda x, y, _: Vector((TX - .338 * sin(1.95 + x / .33), -.338 * cos(1.95 + x / .33), .78 + y)), metal, .014)
    b.panels(.5, .62, 6, 7, .003, .018, lambda x, y, z: Vector((TX - (.33 + z) * sin(4.2 + x * 2.4), -(.33 + z) * cos(4.2 + x * 2.4), 1.68 + y)), (second, ink, metal))

    # Vented slab: a frame, a dark duct behind nine slats of which one hangs.
    for x in (-.235, .235):
        done(kit.box((SX + x, .03, 1.24), (.075, .66, 2.16), bottom=True), hull, .01)
    done(kit.box((SX, .16, 1.24), (.42, .4, 2.14), bottom=True), ink)
    done(kit.box((SX, -.03, 2.17), (.42, .56, .28), bottom=True), base, .01)
    done(kit.box((SX, -.03, .3), (.42, .56, .18), bottom=True), base, .01)
    for i, lean in SLATS:
        done(slat(kit, i, lean), pale if i in (1, 2, 6) else second, .005)
    done(kit.box((SX + .185, -.31, 1.24), (.012, .02, 1.3), bottom=True), light)
    b.comb(26, 10, .044, .011, lambda x, y, _: Vector((SX + .277, .04 + x, 1.3 + y)), metal, .014)
    for z in (.55, 2.0):
        done(kit.box((SX + .28, .04, z), (.03, .5, .035), bottom=True), second, .004)
    b.panels(.4, 1.5, 6, 14, .003, .03, lambda x, y, z: Vector((SX - x, .36 + z, 1.2 + y)), (second, ink, metal))

    # Lintel with ducts, plates on top and below.
    done(slab(kit, LINTEL, -.24, .26), hull, .014)
    done(kit.box((-.42, -.25, 2.55), (.5, .03, .3), bottom=True), base, .006)
    for i in range(6):
        done(kit.box((-.6 + i * .07, -.27, 2.55), (.03, .03, .22), (0, .2, 0), bottom=True), ink, .003)
    b.panels(1.1, .4, 12, 5, .003, .035, lambda x, y, z: Vector((.1 + x, y, 2.838 + z)), (second, ink, metal))
    b.panels(1.0, .36, 10, 4, .003, .03, lambda x, y, z: Vector((x, y, 2.302 - z)), (second, ink, metal))

    # A crack through the lintel, and the one light line that no longer meets across it.
    for path, r in ((CRACK, .013), ([CRACK[2], (CRACK[2][0] + .07, 2.6), (CRACK[2][0] + .1, 2.66)], .007)):
        done(kit.tube([(x, -.247, z) for x, z in path], lambda t, r=r: r * (.6 + .5 * abs(cos(t * 9))), 6), ink)
    for x0, x1, z in SHIFTED:
        done(kit.box(((x0 + x1) / 2, -.25, z), (x1 - x0, .014, .026), bottom=True), light)

    # Intake: drum, liner, fan, a light ring of which a third still burns.
    turned(done(kit.lathe([(-.4, .36), (-.34, IR - .03), (.12, IR), (.2, IR), (.24, IR - .03), (.22, IR - .06), (.02, IR - .075)], 96, top=False), hull, .005), TO_FRONT)
    turned(done(kit.lathe([(-.06, .4), (-.05, 0.001)], 96, top=False), ink), TO_FRONT)
    for r in (.36, .29, .22):
        turned(done(kit.lathe([(-.05, r), (-.03, r - .008), (-.03, r - .03), (-.05, r - .038)], 64, top=False), second), TO_FRONT)
    turned(done(kit.lathe([(-.03, .13), (.12, .13), (.2, .1), (.25, .05), (.262, .001)], 64), second, .003), TO_FRONT)
    turned(done(kit.lathe([(.05, .134), (.075, .134)], 64, top=False), ink), TO_FRONT)
    for i in FAN:
        o = done(blade(kit, .12, .375, (.1, .17), (.95, .45), 14, .011), metal if i != 7 else pale)
        turned(o, TO_FRONT @ Matrix.Translation((0, 0, .08)) @ Matrix.Rotation(tau * i / 11, 4, "Z"))
    for a0, a1, m in ((.4, 2.7, light), (2.75, tau + .35, ink)):
        turned(done(kit.shell([(.21, .398), (.226, .402)], a0, a1, .016, 60), m), TO_FRONT)
    b.bolts([TO_FRONT @ Matrix.Rotation(a, 4, "Z") @ Matrix.Translation((IR - .03, 0, .236)) for a in (.2, 1.3, 2.2, 3.4, 4.1, 5.5)], .036, metal)

    # Hoses and torn ends.
    for i, (p, r) in enumerate(HOSES):
        path = bezier(p, 80)
        host = done(kit.tube(path, lambda t, r=r: r * (.9 + .1 * abs(cos(t * 90))), 20), ink)
        for e in (path[1], path[-2]):
            done(kit.ball(e, r * 1.35, 32, 16, (1, 1, .8)), metal)
        if i < 2:
            b.wind(host, (ink, second, base), seed + i)
    for p, r in TORN:
        path = bezier(p, 30)
        done(kit.tube(path, r, 14), ink)
        end = path[-1]
        for i in range(7):
            v = Vector((.5 * cos(i * 2.4), .5 * sin(i * 2.4), -.8 - .1 * (i % 3)))
            done(kit.tube([end, end + v * .03, end + v * (.07 + .01 * (i % 4))], r * .17, 6), metal)
    b.close()


def game(kit):
    """The model the game draws, at most 3,000 triangles. The master is baked onto it."""
    kit.lathe([(0, .34), (.1, .34), (.25, .31)], 8, (TX, 0, 0), smooth=False, turn=pi / 8)
    kit.box((SX, .02, .1), (.58, .8, .2), taper=.9)
    column(kit, 12)
    kit.lathe([(.2, .075), (2.3, .075)], 7, (TX, 0, 0), top=False)
    for z, turn in WHEELS:
        kit.lathe([(z - .05, .13), (z + .05, .13)], 9, (TX, 0, 0), bottom=True)
        for i in range(11):
            o = blade(kit, .12, .275, (.07, .105), (.5, .95), 1, .006)
            turned(o, Matrix.Translation((TX, 0, z)) @ Matrix.Rotation(turn + tau * (i * 2 + .5) / 22, 4, "Z"))
    for x in (-.235, .235):
        kit.box((SX + x, .03, 1.24), (.077, .665, 2.16), bottom=True)
    kit.box((SX, .16, 1.24), (.42, .43, 2.14), bottom=True)
    kit.box((SX, -.03, 2.17), (.42, .57, .28), bottom=True)
    kit.box((SX, -.03, .3), (.42, .57, .18), bottom=True)
    for i, lean in SLATS:
        slat(kit, i, lean, .004)
    slab(kit, LINTEL, -.25, .265)
    turned(kit.lathe([(-.4, .36), (-.34, IR - .03), (.12, IR), (.22, IR), (.24, IR - .03), (.02, IR - .075)], 24, top=False), TO_FRONT)
    turned(kit.lathe([(-.045, .4), (-.04, .001)], 24, top=False), TO_FRONT)
    turned(kit.lathe([(-.03, .132), (.12, .132), (.2, .1), (.262, .01)], 12), TO_FRONT)
    for i in FAN:
        turned(blade(kit, .12, .377, (.105, .175), (.95, .45), 4, .012), TO_FRONT @ Matrix.Translation((0, 0, .08)) @ Matrix.Rotation(tau * i / 11, 4, "Z"))
    for p, r in HOSES:
        kit.tube(bezier(p, 8), r * 1.15, 5, tip=False)
    for p, r in TORN:
        kit.tube(bezier(p, 5), r * 1.1, 3)
