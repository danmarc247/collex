"""The library on body shapes at real size, rendered by Cycles on the processor: torso, limb and a bevelled plate.

  blender -b -t 4 --python-exit-code 1 -P scripts/materials/bodies.py -- out.png [samples] [material ...]
"""
import json
import math
import sys
from pathlib import Path
import bpy

ROOT=Path(__file__).resolve().parents[2]/'assets-src/materials'
args=sys.argv[sys.argv.index('--')+1:]; out=Path(args[0]).resolve(); samples=int(args[1]) if len(args)>1 else 64
names=args[2:] or [m['name'] for m in json.loads((ROOT/'materials.json').read_text())['materials']]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
def linear(h): return [c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in (int(h[i:i+2],16)/255 for i in (0,2,4))]
def material(name):
    made=json.loads((ROOT/name/'made.json').read_text()); m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; n,l=t.nodes,t.links
    def image(file):
        x=n.new('ShaderNodeTexImage'); x.image=bpy.data.images.load(str(ROOT/name/f'{file}.webp')); x.image.colorspace_settings.name='Non-Color'; return x.outputs[0]
    def vector(op,a,b):
        x=n.new('ShaderNodeVectorMath'); x.operation=op
        for s,v in zip(x.inputs,(a,b)):
            if isinstance(v,(list,tuple)): s.default_value=v
            else: l.new(v,s)
        return x.outputs[0]
    def mix(f,a,b):  # a*(1-f)+b*f
        return vector('ADD',vector('MULTIPLY',vector('SUBTRACT',(1,1,1),f),a),vector('MULTIPLY',f,b))
    wear,cavity=image('wear'),image('cavity'); p=n['Principled BSDF']
    base=mix(wear,linear(made['showHue']),linear('8b9096'))
    base=vector('MULTIPLY',base,vector('MULTIPLY',image('grey'),(2,2,2)))
    base=vector('MULTIPLY',base,vector('SUBTRACT',(1,1,1),vector('MULTIPLY',cavity,(.7,.7,.7)))); l.new(base,p.inputs['Base Color'])
    k=made['metal']; l.new(mix(wear,(k,k,k),(1,1,1)),p.inputs['Metallic']); l.new(image('roughness'),p.inputs['Roughness'])
    q=n.new('ShaderNodeNormalMap'); l.new(image('normal'),q.inputs['Color']); l.new(q.outputs[0],p.inputs['Normal']); return m
def mesh(name,verts,faces,uvs,mat,at,turn=(0,0,0)):
    d=bpy.data.meshes.new(name); d.from_pydata(verts,[],faces); d.update(); u=d.uv_layers.new(name='UVMap')
    for f in d.polygons:
        f.use_smooth=True
        for c,i in zip(f.loop_indices,range(f.loop_total)): u.data[c].uv=uvs[f.index][i]
    d.materials.append(mat); o=bpy.data.objects.new(name,d); o.location=at; o.rotation_euler=turn; scene.collection.objects.link(o); return o
def lathe(name,profile,around,mat,at,flat=1,turn=(0,0,0)):
    """profile: (radius, height) in metres; `around` tiles go round it, so the grain has its true size at the widest place."""
    ring=96; pts=[]  # smooth curve through the given points
    for i in range(len(profile)-1):
        a,b,c,d=(profile[max(0,min(len(profile)-1,i+k))] for k in (-1,0,1,2))
        for s in range(10):
            t=s/10; pts.append(tuple(.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t**3) for k in (0,1)))
    pts.append(profile[-1]); run=[0]
    for p,q in zip(pts,pts[1:]): run.append(run[-1]+math.dist(p,q)/.3)
    verts=[(max(r,1e-4)*math.sin(2*math.pi*j/ring),-max(r,1e-4)*flat*math.cos(2*math.pi*j/ring),z) for r,z in pts for j in range(ring)]
    faces=[];uvs=[]
    for i in range(len(pts)-1):
        for j in range(ring):
            k=(j+1)%ring; faces.append((i*ring+j,i*ring+k,(i+1)*ring+k,(i+1)*ring+j)); u,v=j/ring*around,(j+1)/ring*around
            uvs.append(((u,run[i]),(v,run[i]),(v,run[i+1]),(u,run[i+1])))
    return mesh(name,verts,faces,uvs,mat,at,turn)
def plate(name,mat,at,turn):
    w,h,t=.11,.17,.018; o=mesh(name,[(x*w,y*t,z*h) for x in (-1,1) for y in (-1,1) for z in (-1,1)],
        [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],[[(0,0)]*4]*6,mat,at,turn)
    b=o.modifiers.new('edge','BEVEL'); b.width=.012; b.segments=4
    bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.modifier_apply(modifier='edge'); o.select_set(False)
    d=o.data; u=d.uv_layers[0]
    for l in d.loops:
        c=d.vertices[l.vertex_index].co; u.data[l.index].uv=((c.x+c.y)/.3,(c.z+c.y*.3)/.3)
wide,high=.68,.74; cols=min(5,len(names)); rows=math.ceil(len(names)/cols)
for i,name in enumerate(names):
    m=material(name); x,z=(i%cols-(cols-1)/2)*wide-.04,((rows-1)/2-i//cols)*high
    lathe(name+' torso',[(.0,-.27),(.085,-.265),(.115,-.2),(.105,-.1),(.15,.05),(.168,.15),(.13,.235),(.055,.27),(.045,.31),(.0,.315)],3,m,(x-.1,0,z),.72,(0,0,.35))
    lathe(name+' limb',[(.0,-.27),(.032,-.265),(.036,-.2),(.05,-.1),(.04,-.01),(.046,.02),(.055,.12),(.05,.2),(.0,.235)],1,m,(x+.13,-.06,z),1,(0,-.08,0))
    plate(name+' plate',m,(x+.235,.16,z+.09),(.12,0,-.45))
def lamp(at,size,power,hue):
    d=bpy.data.lights.new('lamp','AREA'); d.size=size; d.energy=power; d.color=hue; o=bpy.data.objects.new('lamp',d); o.location=at; scene.collection.objects.link(o)
    o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
lamp((-3,-3.2,2.6),1.2,260,(1,.86,.7)); lamp((3.4,1.2,1.2),1.4,240,(.72,.9,1)); lamp((0,-1.2,4),2.4,120,(1,1,1)); lamp((1,-5,-1),4,45,(.85,.92,1))
w=bpy.data.worlds.new('dark'); w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.02,.023,.028,1); scene.world=w
c=bpy.data.cameras.new('camera'); c.type='ORTHO'; c.ortho_scale=max(cols*wide,rows*high*cols*wide/(rows*high)); o=bpy.data.objects.new('camera',c); o.location=(0,-6,0); o.rotation_euler=(math.pi/2,0,0); scene.collection.objects.link(o); scene.camera=o
r=scene.render; r.engine='CYCLES'; scene.cycles.device='CPU'; scene.cycles.samples=samples; scene.cycles.use_denoising=False; scene.cycles.max_bounces=4
r.resolution_x=cols*440; r.resolution_y=round(rows*440*high/wide); r.filepath=str(out); r.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
bpy.ops.render.render(write_still=True)
