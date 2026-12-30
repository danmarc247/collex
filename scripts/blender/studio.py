"""Non-destructive detail pass on field-kit.blend. Render transparent catalogue masters."""
import bpy, math, sys
from pathlib import Path
from mathutils import Vector
out=Path(bpy.data.filepath).parent
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.cycles.use_denoising=True
scene.cycles.max_bounces=4
cycles=bpy.context.preferences.addons['cycles'].preferences
cycles.compute_device_type='CUDA'
cycles.get_devices()
for gpu in cycles.devices:
    gpu.use=gpu.type=='CUDA'
    print(gpu.name,gpu.use)
if any(g.use for g in cycles.devices): scene.cycles.device='GPU'
scene.render.resolution_x=scene.render.resolution_y=2048
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.color_mode='RGBA'
scene.render.image_settings.file_format='PNG'
scene.world=bpy.data.worlds.new('North window')
scene.world.color=(.24,.28,.34)
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
oxide=bpy.data.images.load(str(Path(__file__).resolve().parents[2]/'public/assets/field/press.webp'))
oxide.colorspace_settings.name='Non-Color'
oxide.pack()
for mat in bpy.data.materials:
    if 'rgb' not in mat:continue
    mat.use_nodes=True
    tree=mat.node_tree
    bs=tree.nodes.get('Principled BSDF')
    def connect(a,b):tree.links.new(a,b)
    def node(t,x,y):
        m=tree.nodes.new('ShaderNode'+t)
        m.location=(x,y)
        return m
    bs.inputs['Base Color'].default_value=mat.diffuse_color
    bs.inputs['Roughness'].default_value=mat.roughness
    bs.inputs['Metallic'].default_value=mat.metallic
    if mat['light']:
        bs.inputs['Emission Color'].default_value=mat.diffuse_color
        bs.inputs['Emission Strength'].default_value=mat['light']*1.7
    coord=node('TexCoord',-1200,0)
    mapping=node('VectorMath',-1000,0)
    mapping.operation='MULTIPLY'
    mapping.inputs[1].default_value=(1,3,14 if mat.metallic>.45 else 1)
    connect(coord.outputs['Object'],mapping.inputs[0])
    noise=node('TexNoise',-770,0)
    noise.inputs['Scale'].default_value=128
    noise.inputs['Detail'].default_value=5
    connect(mapping.outputs[0],noise.inputs['Vector'])
    bump=node('Bump',-300,-420)
    bump.inputs['Strength'].default_value=.21
    bump.inputs['Distance'].default_value=.00012
    connect(noise.outputs['Fac'],bump.inputs['Height'])
    connect(bump.outputs[0],bs.inputs['Normal'])
    remap=node('MapRange',-450,0)
    remap.inputs[1].default_value=.27
    remap.inputs[2].default_value=.77
    remap.inputs[3].default_value=max(.05,mat.roughness-.16)
    remap.inputs[4].default_value=min(.94,mat.roughness+.19)
    connect(noise.outputs['Fac'],remap.inputs[0])
    connect(remap.outputs[0],bs.inputs['Roughness'])
    # Uneven dry-brushed nickel on the exposed edges.
    if not mat['light'] and mat.name not in ['Woven','Coated glass']:
        geom=node('NewGeometry',-1010,530)
        wear=node('Math',-740,490);wear.operation='MULTIPLY'
        connect(geom.outputs['Pointiness'],wear.inputs[0])
        connect(noise.outputs[0],wear.inputs[1])
        ramp=node('ValToRGB',-565,490)
        ramp.color_ramp.elements[0].position=.35
        ramp.color_ramp.elements[0].color=mat.diffuse_color
        ramp.color_ramp.elements[1].position=.43
        ramp.color_ramp.elements[1].color=(.42,.39,.33,1)
        connect(wear.outputs[0],ramp.inputs[0])
        stamp=node('TexImage',-810,860)
        stamp.image=oxide
        stamp.projection='BOX'
        stamp.projection_blend=.23
        uv=node('VectorMath',-1030,850);uv.operation='SCALE'
        uv.inputs['Scale'].default_value=2.84
        connect(coord.outputs['Object'],uv.inputs[0])
        connect(uv.outputs[0],stamp.inputs['Vector'])
        channels=node('SeparateColor',-571,840)
        connect(stamp.outputs[0],channels.inputs[0])
        patina=node('ValToRGB',-370,740)
        patina.color_ramp.elements[0].position=.24
        patina.color_ramp.elements[0].color=(.16,.11,.08,1)
        patina.color_ramp.elements[1].position=.67
        connect(channels.outputs[0],patina.inputs[0])
        base=node('MixRGB',-169,562);base.blend_type='MULTIPLY'
        base.inputs[0].default_value=.79
        connect(ramp.outputs[0],base.inputs[1]);connect(patina.outputs[0],base.inputs[2])
        transfer=node('MixRGB',39,552)
        transfer.inputs[2].default_value=(.51,.44,.33,1)
        connect(channels.outputs[2],transfer.inputs[0]);connect(base.outputs[0],transfer.inputs[1])
        connect(transfer.outputs[0],bs.inputs['Base Color'])
for obj in list(scene.objects):
    bevel=obj.modifiers.new('Machined lip','BEVEL')
    bevel.width=.0018
    bevel.segments=5
    bevel.harden_normals=True
    bevel.limit_method='ANGLE'
    bevel.angle_limit=.49
    obj.modifiers.new('Flat castings','WEIGHTED_NORMAL')
def add(name,data):
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    return obj
cam=add('Catalogue',bpy.data.cameras.new('Studio'))
scene.camera=cam
cam.data.type='ORTHO'
lights=[]
for k,(x,y,z,watts,size,color) in enumerate([(0,-2,3,150,2.1,(1,.87,.72)),(-1,1,1,175,1.3,(.6,.81,1)),(2,-.4,-1,90,1,(1,.59,.38)),(-1,-2,0,50,2,(.71,.82,1))]):
    l=add('Strip',bpy.data.lights.new('Softbox','AREA'))
    l.data.energy=watts;l.data.shape='RECTANGLE';l.data.size=size;l.data.size_y=size*.33;l.data.color=color
    lights.append((l,Vector((x,y,z))))
bpy.ops.wm.save_as_mainfile(filepath=str(out/'studio.blend'),compress=True)
for model in sys.argv[sys.argv.index('--')+1:]:
    for c in bpy.data.collections:c.hide_render=c.name!=model
    objs=bpy.data.collections[model].objects
    pts=[o.matrix_world@Vector(v) for o in objs for v in o.bound_box]
    mid=Vector([(max(v[i] for v in pts)+min(v[i] for v in pts))*.5 for i in range(3)])
    cam.location=mid+Vector((1.5,-4,1.3))
    cam.rotation_euler=(mid-cam.location).to_track_quat('-Z','Y').to_euler()
    angle=.92 if model in ['halberd','baton','proptool'] else -.66 if model in ['rifle','shotgun'] else 0
    cam.rotation_euler.rotate_axis('Z',angle)
    local=cam.rotation_euler.to_matrix().transposed()
    cam.data.ortho_scale=max(max(abs((local@(v-mid))[i]) for i in [0,1]) for v in pts)*2.12
    for l,d in lights:
        l.location=mid+d;l.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=str(out/(model+'-2k.png'))
    bpy.ops.render.render(write_still=True)
