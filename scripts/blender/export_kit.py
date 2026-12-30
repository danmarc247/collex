exec((Path(__file__).with_name('occlusion.py')).read_text())
# Blender produces triangulated corners, hard normals and shared mesh IDs.
from mathutils import Vector
def bake():
    bpy.context.view_layer.update()
    meshes=[]
    # Reuse triangle order across equal topology, store coordinates in tenths of a mm.
    faces={}
    for mesh in library.values():
        mesh.calc_loop_triangles()
        coords=[round(round(x*1000,1)*10) for v in mesh.vertices for x in basis.transposed()@v.co]
        indices=[v for t in mesh.loop_triangles for v in t.vertices]
        meshes.append([coords,faces.setdefault(tuple(indices),len(faces))])
    result={}
    limbs={}
    mesh_ids={mesh:i for i,mesh in enumerate(library.values())}
    for i,(name,objects) in enumerate(models.items()):
        entries=[]
        total=0
        for o,mask in zip(objects,shade(objects)):
            at=basis.transposed()@o.location*1000-Vector((i*2000,0,0))
            entries.append([mesh_ids[o.data],o.material_slots[0].material.name,*[round(x,1) for x in at],round(-o.rotation_euler.y,4),mask])
            total+=len(o.data.loop_triangles)
            if o.get('limb_end'):limbs.setdefault(name,[]).append(total*3)
        print(name,total)
        result[name]=entries
    doc={'limbs':limbs,'paint':{m.name:[m['rgb'],m['light'],round(m.roughness,2),round(m.metallic,2)] for m in mats.values()},'faces':list(faces),'meshes':meshes,'models':result}
    (root/'src/game/view/actors/foundry.kit').write_text(json.dumps(doc,separators=(',',':'))+'\n')
    bpy.ops.wm.save_as_mainfile(filepath=str(cache/'field-kit.blend'),compress=True)
bake()
