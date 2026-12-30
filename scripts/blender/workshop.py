"""Rebuild the Collex field kit in Blender 5.3. Run blender -b -t 4 -P scripts/blender/field_kit.py.
Dimensions in mm in game axes. The .blend keeps named linked parts, the web build gets only
indexed mesh prototypes and their placements. No Blender runtime or GLTF setup at equip time.
"""
import bpy, json, math, os
from math import sin, cos, pi
from pathlib import Path
from mathutils import Matrix

bpy.ops.wm.read_factory_settings(use_empty=True)
root = Path(__file__).resolve().parents[2]
cache = Path.home()/'.cache/collex/foundry'
cache.mkdir(parents=True, exist_ok=True)
mats, models, library = {}, {}, {}
def paint(name, rgb, rough=.42, metal=.62, emission=0):
    m = bpy.data.materials.new(name)
    color = [((int(rgb[i:i+2],16)/255+.055)/1.055)**2.4 for i in [0,2,4]]
    m.diffuse_color = (*color,1)
    m.roughness,m.metallic = rough, metal
    m['light']=emission
    m['rgb']=int(rgb,16)
    mats[name]=m
    return m

iron=paint('Parkerised','414850')
ink=paint('Anodised','232329',.52)
grip=paint('Woven','0e1014',.83,.04)
tin=paint('Nickel','b1b8bf',.29,.88)
bone=paint('Vitroceramic','aca99c',.31,.1)
bronze=paint('Oxide','845139')
brass=paint('Brass','a78657')
ochre=paint('Safety','9f682d',.48,.23)
red=paint('Lacquer','86182a',.26,.26)
ice=paint('Arc','5be8fc',.19,.1,2.1)
amber=paint('Meter','ffb347',.22,.05,1.8)
pink=paint('Gel','ff3986',.22,.05,1.65)
lens=paint('Coated glass','17404c',.09,.6)
trim=paint('Tier','ffffff',.34,.4,.18)

def begin(key):
    global collection
    collection=bpy.data.collections.new(key)
    bpy.context.scene.collection.children.link(collection)
    models[key]=[]

# Transform the collection for the editable layout only. Export positions relative to its origin.
basis = Matrix(((1,0,0),(0,0,-1),(0,1,0)))
def part(name,mat,pos,verts,faces,rot=0):
    key=(tuple(verts),tuple(faces))
    if key not in library:
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata([basis@__import__('mathutils').Vector(v)*.001 for v in verts],[],faces)
        mesh.update()
        mesh.materials.append(mat)
        library[key]=mesh
    obj=bpy.data.objects.new(name,library[key])
    collection.objects.link(obj)
    obj.material_slots[0].link='OBJECT'
    obj.material_slots[0].material=mat
    obj.location=(pos[0]*.001+2*(len(models)-1),-pos[2]*.001,pos[1]*.001)
    obj.rotation_euler.y=-rot
    models[collection.name].append(obj)

def skin(n,layers):
    return [tuple(reversed(range(n))),tuple(range((layers-1)*n,layers*n))]+[
        (i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j)
        for i in range(layers-1) for j in range(n)]

def panel(name,m,x,y,z,outline,d,b=0,rot=0):
    # Convex side plates, with a bright chamfer cut into each edge.
    n=len(outline)
    x0,x1=min(a for a,c in outline),max(a for a,c in outline)
    y0,y1=min(c for a,c in outline),max(c for a,c in outline)
    layers=[(-d/2,0),(d/2,0)] if not b else [(-d/2,b),(-d/2+b,0),(d/2-b,0),(d/2,b)]
    v=[(a+(x0+x1-2*a)*r/(x1-x0),c+(y0+y1-2*c)*r/(y1-y0),h) for h,r in layers for a,c in outline]
    part(name,m,(x,y,z),v,skin(n,len(layers)),rot)

def block(m,x,y,z,w,h,d,b=0,rot=0,name='Plate'):
    u,v=w/2,h/2
    panel(name,m,x,y,z,[(-u,-v),(u,-v),(u,v),(-u,v)],d,b,rot)

def turned(name,m,x,y,z,profile,axis='y',n=12):
    v=[]
    for h,r in profile:
        for i in range(n):
            a,c=r*cos(2*pi*i/n),r*sin(2*pi*i/n)
            v.append({'x':(h,a,c),'y':(c,h,a),'z':(a,c,h)}[axis])
    part(name,m,(x,y,z),v,skin(n,len(profile)))
def pin(m,x,y,z,r,h,axis='y',n=10,name='Collar'):
    turned(name,m,x,y,z,[(-h/2,r),(h/2,r)],axis,n)
def ribs(m,x,y,z,w,h,d,count,pitch,angle=0):
    for i in range(count):block(m,x+pitch*i,y,z,w,h,d,0,angle,'Louvre')
