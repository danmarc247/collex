exec((Path(__file__).with_name('occlusion.py')).read_text())
# Blender produces triangulated corners, hard normals and shared mesh IDs.
from mathutils import Vector
def keep_others(path,doc):
    """Entries this run did not build come from kit/ and stay as they are."""
    import fcntl
    with open(root/'.git/collex-kit.lock','w') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX)
        old=json.loads(path.read_text())
        faces={tuple(f):i for i,f in enumerate(doc['faces'])}
        moved={}
        for name,rows in old['models'].items():
            if name in doc['models']:continue
            for row in rows:
                if row[0] not in moved:
                    coords,shape,*soft=old['meshes'][row[0]]
                    moved[row[0]]=len(doc['meshes'])
                    doc['meshes'].append([coords,faces.setdefault(tuple(old['faces'][shape]),len(faces)),*soft])
                doc['paint'].setdefault(row[1],old['paint'][row[1]])
            doc['models'][name]=[[moved[row[0]],*row[1:]] for row in rows]
        doc['faces']=[list(f) for f in faces]
        path.write_text(json.dumps(doc,separators=(',',':'))+'\n')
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
    mesh_ids={mesh:i for i,mesh in enumerate(library.values())}
    for i,(name,objects) in enumerate(models.items()):
        entries=[]
        for o,mask in zip(objects,shade(objects)):
            at=basis.transposed()@o.location*1000-Vector((i*2000,0,0))
            entries.append([mesh_ids[o.data],o.material_slots[0].material.name,*[round(x,1) for x in at],round(-o.rotation_euler.y,4),mask])
        print(name,sum(len(o.data.loop_triangles) for o in objects))
        result[name]=entries
    doc={'paint':{m.name:[m['rgb'],m['light'],round(m.roughness,2),round(m.metallic,2)] for m in mats.values()},'faces':list(faces),'meshes':meshes,'models':result}
    keep_others(root/'src/game/view/actors/foundry.kit',doc)
    bpy.ops.wm.save_as_mainfile(filepath=str(cache/'field-kit.blend'),compress=True)
bake()
