"""What every plug-in master needs: finishes by palette role, one call per finished part, panels bent onto a shape."""
import bpy
from mathutils import Matrix
from machine_kit import Kit


def lin(h):
    return tuple((v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in ((h >> s & 255) / 255 for s in (16, 8, 0)))


class Master:
    def __init__(self, run, seed, modules):
        self.run, self.seed, self.modules, self.kit = run, seed, modules, Kit()

    def finish(self, role, colour, metal, rough, glow=0):
        """role is "<role>:<tile>", read by machine_bake.py."""
        from studio import finish
        return finish(role, lin(colour), metal, rough, glow) if glow else finish(role, lin(colour), metal, rough)

    def done(self, o, m, bevel=0.0, solid=0.0):
        o.data.materials.clear()
        o.data.materials.append(m)
        if solid:
            o.modifiers.new("solid", "SOLIDIFY").thickness = solid
        if bevel:
            b = o.modifiers.new("bevel", "BEVEL")
            b.width, b.segments, b.limit_method, b.angle_limit = bevel, 3, "ANGLE", .6
            o.modifiers.new("normals", "WEIGHTED_NORMAL")
        return o

    def made(self, fn):
        before = set(bpy.context.scene.objects)
        fn()
        return sorted(set(bpy.context.scene.objects) - before, key=lambda o: o.name)

    def bend(self, o, place):
        """Moves each corner by place(x, y, z)."""
        w = o.matrix_world.copy()
        for v in o.data.vertices:
            v.co = place(*(w @ v.co))
        o.matrix_world = Matrix.Identity(4)
        return o

    def panels(self, w, d, nx, ny, low, high, place, mats):
        """Discombobulator panels on a flat grid, bent by place. mats: field, gap, bright part."""
        ops, c = bpy.ops, bpy.context

        def go():
            ops.mesh.primitive_grid_add(x_subdivisions=nx, y_subdivisions=ny, size=1)
            c.object.scale = (w, d, 1)
            ops.object.transform_apply(scale=True)
            cls = self.modules["discombobulator"].mesh_discombobulator.VIEW3D_OT_tools_discombobulate
            cls.DISC_doodads = c.scene.discombobulator.DISC_doodads
            self.run(ops.discombobulate.ops, minHeight=low, maxHeight=high, minTaper=.04, maxTaper=.2)
        for o in self.made(go):
            self.done(self.bend(o, place), mats[0], .0025)
            for m in mats[1:]:
                o.data.materials.append(m)
            for p in o.data.polygons:
                p.material_index = (0, 0, 0, 1, 0, 0, 0, 2)[(p.index // 5) % 8]

    def comb(self, rows, cols, diam, edge, place, m, solid=.02):
        """Honeycomb screen, centred, bent by place."""
        o, = self.made(lambda: self.run(bpy.ops.mesh.honeycomb_add, rows=rows, cols=cols, diam=diam, edge=edge))
        n = len(o.data.vertices)
        mid = [sum(v.co[k] for v in o.data.vertices) / n for k in range(3)]
        self.bend(o, lambda x, y, z: place(x - mid[0], y - mid[1], 0))
        return self.done(o, m, solid=solid)

    def wind(self, host, mats, seed, **style):
        """Tech Cables wound around a hose."""
        from generators import settings
        ops, c = bpy.ops, bpy.context
        ops.object.select_all(action="DESELECT")
        host.select_set(True)
        c.view_layer.objects.active = host
        with self.modules["tech_cables"].props.Suspended():
            settings(host.tc_system, seed=seed, count=7, enabled=True)
            settings(host.tc_system.style, **{"radius": .008, "strands": 3, "length": 1.6, "angle": .7, "sides": 6, "smooth": 1, "twist": .1, **style})
        for i, o in enumerate(self.made(lambda: self.run(ops.tech_cables.generate))):
            o.data.materials.clear()
            o.data.materials.append(mats[i % len(mats)])

    def bolts(self, spots, size, m):
        """BoltFactory heads at (matrix) spots."""
        o, = self.made(lambda: self.run(bpy.ops.mesh.bolt_add, bf_Head_Type="bf_Head_Hex", bf_Bit_Type="bf_Bit_None", bf_Thread_Length=3, bf_Shank_Length=0, bf_Div_Count=24))
        k = size / max(o.dimensions.x, 1e-6)
        self.done(o, m)
        for at in spots:
            q = o.copy()
            bpy.context.collection.objects.link(q)
            q.matrix_world = at @ Matrix.Scale(k, 4)
        bpy.data.objects.remove(o, do_unlink=True)

    def close(self):
        for o in bpy.context.scene.objects:
            o["machine"] = 1
