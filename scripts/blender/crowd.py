"""Reduce each moving assembly in isolation. Keep the high resolution cavity field on the new vertices."""
from mathutils.kdtree import KDTree
def crowd_cast(key,source):
    points=list(zip(*[iter(source['pos'])]*3))
    enemy,joint=key.split('.',1)
    luminous=bindings[enemy]['parts'][joint]['finish']=='optic'
    if len(points)<=108 or (luminous and len(points)<=936):return source
    tree=KDTree(len(points))
    for j,p in enumerate(points):tree.insert(p,j)
    tree.balance()
    mesh=bpy.data.meshes.new(key)
    mesh.from_pydata(points,[],[(k,k+1,k+2) for k in range(0,len(points),3)])
    import bmesh
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.00001)
    bm.to_mesh(mesh)
    bm.free()
    obj=bpy.data.objects.new(key,mesh)
    bpy.context.scene.collection.objects.link(obj)
    mod=obj.modifiers.new('Crowd','DECIMATE')
    ratio=.29 if enemy in ('drafting_drone','monochrome_auditor','cryo_lock_warden','vellum_phantom') else .35
    mod.ratio=max(.57 if luminous else ratio,72/len(points))
    mod.use_collapse_triangulate=True
    evaluated=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    reduced=evaluated.to_mesh()
    reduced.calc_loop_triangles()
    pos,ao=[],[]
    for tri in reduced.loop_triangles:
        for j in tri.vertices:
            p=reduced.vertices[j].co
            pos.extend(round(x,5) for x in p)
            ao.append(source['ao'][tree.find(p)[1]])
    evaluated.to_mesh_clear()
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.meshes.remove(mesh)
    assert pos,key
    return dict(pos=pos,ao=ao)
(cache/'crowd.json').write_text(json.dumps({k:crowd_cast(k,v) for k,v in castings.items()},separators=(',',':')))
