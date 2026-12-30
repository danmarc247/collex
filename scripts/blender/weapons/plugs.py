"""Detail that installed Blender extensions make for the master: greebled panels, honeycomb vents, wound cable."""
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path.home() / ".claude/skills/blender-game-assets/scripts"))
from generators import enable, settings

WANTED = ("discombobulator", "extra_mesh_objects", "tech_cables")


class Plugs:
    def __init__(self, bench):
        self.b, self.used = bench, set()
        self.mods = {k: enable(k) for k in WANTED}

    def _made(self, op, **kw):
        before = set(bpy.context.scene.objects)
        if "FINISHED" not in op(**kw):
            raise RuntimeError(op.idname())
        self.used.add(op.idname())
        return sorted(set(bpy.context.scene.objects) - before, key=lambda o: o.name)

    def greebles(self, corner, size, nx, ny, low, high, paints, sides=(1, -1)):
        """Raised service panels on the sides of a body: corner (x, y, z), size (along x, along y)."""
        for s in sides:
            bpy.ops.mesh.primitive_grid_add(x_subdivisions=nx, y_subdivisions=ny, size=1)
            grid = bpy.context.object
            cls = self.mods["discombobulator"].mesh_discombobulator.VIEW3D_OT_tools_discombobulate
            cls.DISC_doodads = bpy.context.scene.discombobulator.DISC_doodads
            new = self._made(bpy.ops.discombobulate.ops, minHeight=low / 40, maxHeight=high / 40, minTaper=.05, maxTaper=.2)
            for o in new:
                mw = o.matrix_world.copy()
                for v in o.data.vertices:
                    p = mw @ v.co
                    v.co = Vector((corner[0] + (p.x + .5) * size[0], corner[1] + (p.y * s + .5) * size[1], s * (corner[2] + p.z * 40)))
                o.matrix_world = Matrix.Identity(4)
                o.data.materials.clear()
                o["paints"] = list(paints)
            self.b.adopt(new, paints[0], .5)
            bpy.data.objects.remove(grid, do_unlink=True)

    def comb(self, centre, size, cell, paint, thick=2.5, sides=(1, -1)):
        """Honeycomb screen on the sides of a body."""
        for s in sides:
            new = self._made(bpy.ops.mesh.honeycomb_add, rows=max(2, int(size[1] / cell)), cols=max(2, int(size[0] / cell)), diam=1, edge=.22)
            for o in new:
                at = [o.matrix_world @ v.co for v in o.data.vertices]
                lo, hi = [min(p[i] for p in at) for i in (0, 1)], [max(p[i] for p in at) for i in (0, 1)]
                for v, p in zip(o.data.vertices, at):
                    v.co = Vector((centre[0] + ((p.x - lo[0]) / (hi[0] - lo[0]) - .5) * size[0], centre[1] + ((p.y - lo[1]) / (hi[1] - lo[1]) - .5) * size[1], s * centre[2]))
                o.matrix_world = Matrix.Identity(4)
            self.b.adopt(new, paint, solid=thick)

    def wind(self, host, count, radius, paints):
        """Strands of thin cable that run along a hose of the bench."""
        bpy.ops.object.select_all(action="DESELECT")
        host.select_set(True)
        bpy.context.view_layer.objects.active = host
        with self.mods["tech_cables"].props.Suspended():
            settings(host.tc_system, seed=37, count=count, enabled=True)
            settings(host.tc_system.style, radius=radius, strands=2, length=90, angle=.5, sides=6, smooth=1, twist=.1)
        for i, o in enumerate(self._made(bpy.ops.tech_cables.generate)):
            o.data.materials.clear()
            self.b.adopt([o], paints[i % len(paints)])
