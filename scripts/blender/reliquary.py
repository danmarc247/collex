"""Mount each AILAB scan in its own purpose-built suspension rig in Blender, retaining PBR maps."""
import bpy,sys,math
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
cache=Path.home()/'.cache/collex/foundry'
bpy.ops.wm.read_factory_settings(use_empty=True)
name=sys.argv[-1]
bpy.ops.import_scene.gltf(filepath=str(cache/(name+'.glb')))
face=next(o for o in bpy.context.scene.objects if o.type=='MESH')
face.name='Witness' if name=='12408' else 'Trace'
# Three-point tension mount. The black cradle is offset toward the back of the head.
def pigment(label,c,metal,rough):
    m=bpy.data.materials.new(label)
    m.diffuse_color=(*c,1)
    m.metallic=metal
    m.roughness=rough
    return m
metal=pigment('Manganese',(.045,.054,.06),.76,.39)
brass=pigment('Tarnish',(.31,.17,.066),.81,.32)
optic=pigment('Indicator',(.8,.025,.02),.1,.19)
optic.use_nodes=True
bs=optic.node_tree.nodes.get('Principled BSDF')
bs.inputs['Emission Color'].default_value=(1,.025,.02,1)
bs.inputs['Emission Strength'].default_value=1.5
def box(at,size,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=at)
    o=bpy.context.object
    o.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(m)
    mod=o.modifiers.new('Corner','BEVEL');mod.width=.003;mod.segments=2
    return o
def cord(points,r,m):
    data=bpy.data.curves.new('Tension','CURVE')
    data.dimensions='3D';data.bevel_depth=r;data.bevel_resolution=1;data.resolution_u=4
    path=data.splines.new('BEZIER');path.bezier_points.add(len(points)-1)
    for p,v in zip(path.bezier_points,points):
        p.co=v
        p.handle_left_type=p.handle_right_type='AUTO'
    o=bpy.data.objects.new('Return',data)
    bpy.context.collection.objects.link(o);data.materials.append(m)
box((0,.24,.83),(.78,.28,.078),metal)
box((0,.24,.777),(.67,.14,.026),brass)
for s in [-1,1]:
    box((s*.277,.145,.756),(.092,.08,.102),metal)
    for j in range(5):
        d=j*.016
        cord([(s*(.26+d),.15,.783),(s*(.36+d),.13,.53),(s*(.41+d),.05,.26),(s*(.35+.3*d),.026,.067),(s*.227,.03,-.084+d)],.011 if j%2==0 else .005,brass if j==2 else metal)
    cord([(s*.094,.24,.781),(s*.09,.24,.42),(s*.163,.21,.23)],.017,metal)
    box((s*.279,.1,.76),(.052,.009,.012),optic)
# Partial circles around the temples. Sectors are left empty as if parts were removed.
for radius,lo,hi,mat,r in [(.586,.04,1.14,brass,.012),(.586,1.23,3.98,metal,.018),(.617,1.55,4.57,brass,.005),(.589,4.83,6.17,metal,.012)]:
    cord([(radius*cos(a),.214,radius*sin(a)+.045) for a in [lo+(hi-lo)*i/22 for i in range(23)]],r,mat)
for j in range(17):
    a=pi*.62+j*.092
    box((.617*cos(a),.193,.617*sin(a)+.045),(.006,.017,.024 if j%4 else .056),brass).rotation_euler.y=pi/2-a
for j in range(6):
    cord([((j-2.5)*.043,.18,-.25),((j-2.5)*.05,.18,-.49),((j-3)*.07,.15,-.62),((j-4)*.03,.25,-.75-j*.016)],.009 if j%2 else .015,metal if j!=3 else brass)
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects:
    if o!=face:o.select_set(True)
bpy.context.view_layer.objects.active=next(o for o in bpy.context.selected_objects)
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
bpy.context.object.name='Suspension'
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(cache/(name+'.blend')),compress=True)
bpy.ops.export_scene.gltf(filepath=str(cache/(name+'-finished.glb')),export_format='GLB',export_tangents=True)
