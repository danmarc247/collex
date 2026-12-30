"""Bodies of the minor enemies: the shared bench. One file per Sector loads it (figures_noir.py).

A body is a set of closed pieces. Each piece has one paint (colour, roughness, metal, light) and hangs
on one bone. Dimensions in thousandths of a skeleton unit, +Y up, +Z forward: a figure is 2170 high.
Bone places come from src/game/view/actors/leanProportions.json, never from numbers in a body file.

on(bone)        torso and head: coordinates of the whole standing figure
on(bone, 1|-1)  limbs, left or right: the joint is the origin and the limb hangs down from it, x points
                away from the body, z forward. The same lines build both sides.
"""
import json
from pathlib import Path
from mathutils import Quaternion
exec(Path(__file__).with_name('workshop.py').read_text())
exec(Path(__file__).with_name('soft.py').read_text())
exec(Path(__file__).with_name('occlusion.py').read_text())

lean=json.loads((root/'src/game/view/actors/leanProportions.json').read_text())
bodies={}
crowd=False
small=False
needed=False
lag=None

def seg(n,least=4):
    """Corners of a round piece. The crowd version has about half."""
    return max(least,round(n*(.45 if crowd else .8)))

class core:
    """Pieces made inside hold the figure together: the crowd version never drops them."""
    def __enter__(self):
        global needed
        needed=True
    def __exit__(self,*error):
        global needed
        needed=False

class fine:
    """Pieces made inside are too small for the crowd version."""
    def __enter__(self):
        global small
        self.before,small=small,True
    def __exit__(self,*error):
        global small
        small=self.before

class late:
    """Pieces made inside follow the body a little late (secondary/weights.ts). `kind`: soft, stiff or arm. `share`: how far,
    from 0 to 1, or (share at the height `top`, share at `low`) for a piece that hangs. One share keeps a piece rigid."""
    def __init__(self,kind,share,top=1,low=0):
        a,b=share if isinstance(share,(tuple,list)) else (share,share)
        self.now=(kind,a,b,top*.001,low*.001)
    def __enter__(self):
        global lag
        self.before,lag=lag,self.now
    def __exit__(self,*error):
        global lag
        lag=self.before

def rig_places(rig):
    """Bone places of a source file, for bodies that keep its short skeleton."""
    import struct
    raw=(root/f'public/assets/characters/{rig}.glb').read_bytes()
    nodes=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])['nodes']
    above={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
    def world(i):
        n=nodes[i]
        x,y,z,w=n.get('rotation',(0,0,0,1))
        own=Matrix.Translation(n.get('translation',(0,0,0)))@Quaternion((w,x,y,z)).to_matrix().to_4x4()
        return world(above[i])@own if i in above else own
    return {n['name'].removesuffix('.l'):tuple(world(i).translation) for i,n in enumerate(nodes) if not n.get('name','').endswith('.r')}

def figure(key,flies=False,short=None):
    """`short`: (source file of the skeleton, file of its clips) for a body that does not stand on the lean one."""
    global body,frame,flip,joint,places
    places=rig_places(short[0]) if short else lean['bones']
    body=bodies[(key,crowd)]=dict(flies=flies,short=short,pieces=[],joints={})
    if flies: on_node('body')

def on(bone,side=0):
    global frame,flip,joint
    flip=side<0
    joint=bone if side==0 else bone+('.l' if side>0 else '.r')
    body['joints'].setdefault(joint,None)
    if side==0:
        frame=Matrix.Identity(4)
        return
    place=Vector(places[bone])*1000
    turn=Matrix.Identity(4)
    if 'arm' in bone or bone=='hand':
        # Hanging arm to T-pose: down becomes outwards, the outside becomes the upper side.
        turn=Matrix(((0,-1,0,0),(1,0,0,0),(0,0,1,0),(0,0,0,1)))
    frame=Matrix.Translation(place)@turn
    if flip: frame=Matrix.Scale(-1,4,(1,0,0))@frame

def on_node(name,pivot=(0,0,0),yaw=0,motion=None,stiff=False):
    """A part of an enemy that flies. It moves around its pivot, see kits/motion.ts. `stiff`: none of it trails like a loose
    strip, which the game would else guess from long thin pieces (secondary/weights.ts)."""
    global frame,flip,joint
    flip,joint=False,name
    frame=Matrix.Translation(Vector(pivot))@Matrix.Rotation(yaw,4,'Y')
    body['joints'][name]=dict(matrix=[frame[r][c]*(.001 if c==3 and r<3 else 1) for c in range(4) for r in range(4)],motion=motion,**(dict(stiff=True) if stiff else {}))

def volume(points,faces):
    total=0
    for f in faces:
        for j in range(1,len(f)-1):
            total+=points[f[0]].dot(points[f[j]].cross(points[f[j+1]]))
    return total

def part(name,mat,pos,verts,faces,rot=0,closed=True):
    if small and crowd: return
    place=frame@Matrix.Translation(Vector(pos))@Matrix.Rotation(rot,4,'Z')
    points=[place@Vector(v) for v in verts]
    middle=sum(points,Vector())/len(points)
    inside=volume([p-middle for p in points],faces)<0 if closed else flip
    if inside: faces=[tuple(reversed(f)) for f in faces]
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([basis@p*.001 for p in points],[],faces)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.scene.collection.objects.link(obj)
    if lag: obj['sway']=[dict(soft=0,stiff=1,arm=3 if flip else 2)[lag[0]],*lag[1:]]
    body['pieces'].append((obj,mat,joint,needed or mat['light']>0))

def loft(m,rows,n=12,fold=0,waves=7,box=1,name='Hull'):
    """A body of rings: (y, half width, half depth, centre x, centre z). `box` below 1 squares it."""
    n=seg(n,5)
    v=[]
    for y,w,d,x,z in rows:
        for j in range(n):
            a=2*pi*(j+.5)/n
            s,c=sin(a),cos(a)
            r=fold*cos(waves*a+.011*y)
            v.append((x+(w+r)*math.copysign(abs(s)**box,s),y,z+(d+r)*math.copysign(abs(c)**box,c)))
    part(name,m,(0,0,0),v,skin(n,len(rows)))

def shell(m,rows,lo,hi,n=6,t=14,lined=False,name='Shell'):
    """A curved plate over a body: rows as in loft, cut from angle lo to hi (0 front, + towards +x).
    A row may bring its own pair of angles. Open at the back unless lined."""
    if rows[0][0]>rows[-1][0]: rows=rows[::-1]
    n=seg(n,2)
    v=[]
    for depth in (0,t):
        for row in rows:
            y,w,d,x,z=row[:5]
            a0,a1=row[5:7] if len(row)>5 else (lo,hi)
            for j in range(n+1):
                a=a0+(a1-a0)*j/n
                v.append((x+(w-depth)*sin(a),y,z+(d-depth)*cos(a)))
    k=len(rows)
    at=lambda depth,i,j:depth*k*(n+1)+i*(n+1)+j
    faces=[(at(0,i,j),at(0,i,j+1),at(0,i+1,j+1),at(0,i+1,j)) for i in range(k-1) for j in range(n)]
    for j in range(n):
        faces.append((at(1,0,j),at(1,0,j+1),at(0,0,j+1),at(0,0,j)))
        faces.append((at(0,k-1,j),at(0,k-1,j+1),at(1,k-1,j+1),at(1,k-1,j)))
    for i in range(k-1):
        faces.append((at(0,i,n),at(1,i,n),at(1,i+1,n),at(0,i+1,n)))
        faces.append((at(1,i,0),at(0,i,0),at(0,i+1,0),at(1,i+1,0)))
    if lined: faces+=[(at(1,i+1,j),at(1,i+1,j+1),at(1,i,j+1),at(1,i,j)) for i in range(k-1) for j in range(n)]
    part(name,m,(0,0,0),v,faces,0,False)

def ribbon(m,points,widths,t=9,across=(1,0,0),name='Strip'):
    """Cloth or a blade along a line. `widths` is one number or one per point."""
    if crowd and len(points)>3: 
        keep=[0,len(points)//2,len(points)-1]
        widths=[widths[i] for i in keep] if isinstance(widths,(list,tuple)) else widths
        points=[points[i] for i in keep]
    p=list(map(Vector,points))
    if not isinstance(widths,(list,tuple)): widths=[widths]*len(p)
    side=Vector(across).normalized()
    v=[]
    for k,q in enumerate(p):
        along=(p[min(k+1,len(p)-1)]-p[max(0,k-1)]).normalized()
        s=(side-along*side.dot(along)).normalized()
        out=along.cross(s)
        w=widths[k]/2
        v+=[tuple(q+s*a+out*b) for a,b in ((-w,-t/2),(w,-t/2),(w,t/2),(-w,t/2))]
    part(name,m,(0,0,0),v,skin(4,len(p)))

def cable(m,points,r,n=4,steps=2):
    """A hose with its corners rounded off."""
    p=list(map(Vector,points))
    if not crowd and len(p)>2:
        q=[]
        for i in range(len(p)-1):
            a,b,c,d=p[max(0,i-1)],p[i],p[i+1],p[min(len(p)-1,i+2)]
            for s in range(steps):
                u=s/steps
                q.append(.5*((2*b)+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u**3))
        p=q+[p[-1]]
    hose(m,p,r,3 if crowd else n)

def rod(m,a,b,r0,r1=None,n=8):
    """A straight round bar between two points, tapering from r0 to r1."""
    a,b=Vector(a),Vector(b)
    r1=r0 if r1 is None else r1
    z=(b-a).normalized()
    x=z.orthogonal().normalized()
    y=z.cross(x)
    n=seg(n,4)
    v=[tuple(p+(x*cos(2*pi*j/n)+y*sin(2*pi*j/n))*r) for p,r in((a,r0),(b,r1)) for j in range(n)]
    part('Bar',m,(0,0,0),v,skin(n,2))

def lathe(m,start,axis,profile,n=12,name='Turned'):
    """Turned around any axis: profile of (distance along the axis, radius)."""
    start,z=Vector(start),Vector(axis).normalized()
    x=z.orthogonal().normalized()
    y=z.cross(x)
    n=seg(n,5)
    v=[tuple(start+z*h+(x*cos(2*pi*j/n)+y*sin(2*pi*j/n))*r) for h,r in profile for j in range(n)]
    part(name,m,(0,0,0),v,skin(n,len(profile)))

def fingers(m,y,z=0,x=0,count=3,length=104,curl=26,w=21):
    """A hand below y in the frame of the lower arm: slim fingers and a thumb, slightly closed."""
    for j in range(count):
        c=z+(j-(count-1)/2)*(w+5)
        ribbon(m,[(x+4,y,c),(x,y-length*.52,c+2),(x-curl,y-length*(.98-.05*abs(j-1)),c+4)],[w,w*.94,w*.6],19,(0,0,1),'Finger')
    ribbon(m,[(x-6,y+22,z+count*w*.5),(x-20,y-length*.4,z+count*w*.5+17)],[w,w*.66],17,(0,0,1),'Thumb')

def reduced(obj,ratio):
    """Triangles of a piece in game axes, decimated for the crowd."""
    if ratio<1 and len(obj.data.polygons)>(8 if crowd else 14):
        mod=obj.modifiers.get('Crowd') or obj.modifiers.new('Crowd','DECIMATE')
        mod.ratio=ratio
    evaluated=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh=evaluated.to_mesh()
    mesh.calc_loop_triangles()
    points=[tuple(basis.transposed()@(obj.matrix_world@v.co)) for v in mesh.vertices]
    tris=[tuple(t.vertices) for t in mesh.loop_triangles if t.area>1e-9]
    evaluated.to_mesh_clear()
    return points,tris

RAYS=[Vector((cos(j*2.39996)*sin(a),sin(j*2.39996)*sin(a),cos(a))) for j in range(64) for a in [math.acos(1-(2*j+1)/64)]]
def seen(meshes,joints_of):
    """Drops the triangles that other pieces of the same bone always hide. Only those: another bone may move
    away. `meshes` holds (points, triangles) per piece."""
    result=[None]*len(meshes)
    for name in set(joints_of):
        mine=[i for i,j in enumerate(joints_of) if j==name]
        points,tris=[],[]
        for i in mine:
            k=len(points)
            points+=[Vector(p) for p in meshes[i][0]]
            tris+=[tuple(k+j for j in t) for t in meshes[i][1]]
        tree=BVHTree.FromPolygons(points,tris)
        for i in mine:
            kept=[]
            for t in meshes[i][1]:
                p=[Vector(meshes[i][0][j]) for j in t]
                normal=(p[1]-p[0]).cross(p[2]-p[0]).normalized()
                middle=(p[0]+p[1]+p[2])/3
                spots=[middle]+[middle.lerp(q,.85) for q in p]
                if any(normal.dot(r)>.05 and tree.ray_cast(q+normal*.0006,r)[0] is None for q in spots for r in RAYS): kept.append(t)
            result[i]=(meshes[i][0],kept)
    return result

def size_of(points):
    return max(max(p[k] for p in points)-min(p[k] for p in points) for k in range(3))

def cast(key,limit):
    """Bakes the shading and returns the pieces of a body without its hidden sides. The crowd version loses its
    smallest pieces first, then detail, until it is within the limit."""
    from mathutils.kdtree import KDTree
    made=bodies[key]
    bpy.context.view_layer.update()
    objects=[p[0] for p in made['pieces']]
    joints_of=[p[2] for p in made['pieces']]
    masks=shade(objects)
    ratio,least=1,0
    while True:
        meshes=[reduced(o,ratio) for o in objects]
        if key[1]: meshes=[(p,t if size_of(p)>=least or made['pieces'][i][3] else []) for i,(p,t) in enumerate(meshes)]
        meshes=seen(meshes,joints_of)
        count=sum(len(t) for _,t in meshes)
        if count<=limit: break
        if key[1] and least<.15: least+=.015
        else: ratio*=.95
        assert ratio>(.2 if key[1] else .7),f'{key}: {count} triangles, limit {limit}: leave something out'
    pieces=[]
    for (o,mat,joint_name,_),mask,(points,tris) in zip(made['pieces'],masks,meshes):
        if not tris: continue
        tree=KDTree(len(o.data.vertices))
        for i,v in enumerate(o.data.vertices): tree.insert(basis.transposed()@v.co,i)
        tree.balance()
        dark=[int(mask[tree.find(p)[1]],16) for p in points]
        # Street dirt climbs up the legs.
        dirty=not made['flies'] and joint_name.split('.')[0] in ('upperleg','lowerleg','foot') and not mat['light']
        grime=[max(0,1-p[1]/.62)*.55 if dirty else 0 for p in points]
        pieces.append(dict(joint=joint_name,paint=mat.name,rough=mat.roughness,metal=mat.metallic,light=mat['light'],
            color=[round(c,5) for c in mat.diffuse_color[:3]],pos=[round(c,5) for p in points for c in p],
            tri=[i for t in tris for i in t],ao=[round(1-.05*d,3) for d in dark],grime=[round(g,3) for g in grime],**{k:list(o[k]) for k in ('sway','bow') if k in o}))
    print(key[0],'crowd' if key[1] else 'full',count,'triangles',len(pieces),'pieces',f'decimated to {ratio:.2f}, smallest {least:.3f}')
    for o in objects: bpy.data.objects.remove(o,do_unlink=True)
    return dict(flies=made['flies'],short=made['short'],joints=made['joints'],pieces=pieces)

def publish(recipes,full=3500,few=700):
    """recipes: {file id: function}. Builds each body in both versions, or only the ids after `--`."""
    global crowd
    import sys
    only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for key in only or recipes:
        versions={}
        for crowd in (False,True):
            recipes[key](key)
            versions['crowd' if crowd else 'parts']=cast((key,crowd),few if crowd else full)
        (cache/f'figure-{key}.json').write_text(json.dumps(versions,separators=(',',':')))
