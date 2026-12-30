"""Light volumes, floor plates, cast wall panels and the finale. Blender 5.3."""
from math import sin, cos, pi, tau, acos, radians
from pathlib import Path
import bpy, json
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

bpy.ops.wm.read_factory_settings(use_empty=True)
out = {}
root = Path(__file__).resolve().parents[2]
cache = Path.home()/'.cache/collex/foundry'
cache.mkdir(parents=True,exist_ok=True)

def save(name,points,faces,uv=None):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(x,-z,y) for x,y,z in points],[],faces)
    mesh.update()
    if uv:
        layer=mesh.uv_layers.new(name='Film')
        for loop in mesh.loops:
            layer.data[loop.index].uv=uv[loop.vertex_index]
    obj=bpy.data.objects.new(name,mesh)
    obj.location=(6*(len(out)%5),6*(len(out)//5),0)
    bpy.context.scene.collection.objects.link(obj)
    mesh.calc_loop_triangles()
    xyz=[round(v*100000) for p in mesh.vertices for v in (p.co.x,p.co.z,-p.co.y)]
    indices=[i for t in mesh.loop_triangles for i in t.vertices]
    assert len(indices) and max(indices)<len(points)
    out[name]=[xyz,indices]
    if uv:
        out[name].append([round(v*65535) for pair in uv for v in pair])
    print(name,len(indices)//3)

def film(key,n,levels,flute=0,slit=0):
    # Duplicate the join for UV sampling. In broken projections each slat has independent edges.
    v,f,uv=[],[],[]
    for i in range(n if slit else 1):
        start=len(v)
        stride=2 if slit else n+1
        for j,(y,r,turn) in enumerate(levels):
            for k in range(stride):
                u=(i+k*(1-slit))/n
                a=tau*u+turn
                w=r*(1-flute*(.5+.5*cos(5*a+3*y)))
                v.append((sin(a)*w,y,cos(a)*w))
                uv.append((u,y+.5))
                if j and k:
                    p=len(v)-1
                    f.append((p-stride-1,p-stride,p,p-1))
    save(key,v,f,uv)

film('follow',32,[(-.5,1.15,0),(.5,.22,0)],.008)
film('drop',12,[(-.5,1,0),(.5,.71,.12)],.08)
film('mist',20,[(-.5,.8,0),(.5,1,.09)],.12)
film('slag',18,[(-.5,1,0),(.5,1,0)],0,.065)
film('vent',14,[(-.5,.72,0),(.5,.45,-.17)],.19)
film('pylon',14,[(-.5,.32,0),(.5,.32,.11)],0,.14)
film('memory',18,[(-.5,.73,0),(-.39,.86,0),(.17,.8,.08),(.39,.86,.05),(.5,.73,0)],0,.043)
film('echo',18,[(-.5,.84,0),(-.25,.78,.095),(.02,.84,.12),(.39,.74,.16),(.5,.84,.17)],0,.09)
film('jet',10,[(-.5,.18,0),(.5,.5,.18)],.13)
film('arc',8,[(-.5,.5,0),(.5,.5,.19)],.045)
film('optic',8,[(-.5,1,0),(.5,1,.12)],.028)
film('shaft',12,[(-.5,.5,0),(.5,.5,.14)],.072)
film('shore',72,[(y,1,0) for y in [-.5,-.32,-.13,.1,.32,.5]])

def armour(name,n,rings,soft=1):
    v=[(0,-1,0)]
    f=[]
    def ease(x):return (-1 if x<0 else 1)*abs(x)**soft
    for j,(lat,turn) in enumerate(rings):
        for i in range(n):
            angle=i*tau/n+turn
            v.append((ease(cos(lat)*sin(angle)),ease(sin(lat)),ease(cos(lat)*cos(angle))))
            a,b=j*n+i+1,j*n+(i+1)%n+1
            if j:f.append((a-n,b-n,b,a))
            else:f.append((0,b,a))
    top=len(v)
    v.append((0,1,0))
    for k in range(n):
        a=top-n+k
        f.append((a,top-n+(k+1)%n,top))
    save(name,v,f)

armour('stasis',10,[(radians(t),a) for t,a in [(-57,0),(-14,.23),(14,.39),(57,.62)]])
armour('silhouette',8,[(radians(t),0) for t in [-61,-36,0,36,61]],.6)
save('compact',[(x,y,z) for y in [-1,1] for x,z in [(-1,-1),(-1,1),(1,1),(1,-1)]],
     [(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)])
# The hex perimeter uses exact half-steps. Game axes rescale by apothem and radius.
# Run the long diagonal down the Z axis. This keeps the finale floor stable under FXAA.
save('deck',[(1,0,-.5),(1,0,.5),(0,0,1),(-1,0,.5),(-1,0,-.5),(0,0,-1)],
     [(2,4,3),(2,5,4),(2,1,5),(1,0,5)])
# A flush seam on each edge. The reveal stays inside the wall so collision space never shrinks.
for key,profile in [('plain',[(0,0),(1,0)]),
                    ('joint',[(0,0),(.16,0),(.23,-.032),(.32,0),(1,0)]),
                    ('fold',[(0,0),(.72,0),(.83,-.045),(.91,0),(1,0)])]:
    v,f=[],[]
    for (a,z),(b,w) in zip(profile,profile[1:]):
        p=len(v)
        v.extend([(a,0,z),(b,0,w),(b,1,w),(a,1,z)])
        f.append((p,p+1,p+2,p+3))
    save(key,v,f)

# Cast in two halves. Splayed edges catch light from the shore. Keep the centreline,
# aperture and split invariant at the throat of each opening.
def slab(opening):
    def contours(bevel):
        right=3.8-bevel
        inner=.25+bevel
        outer=[(inner,-2),(right,-2),(right,7.88),(right-.12,8),(inner,8)]
        if not opening:return [outer]
        radius=1.75+bevel
        a=acos(inner/radius)
        def arc(r,start,end,n):
            return [(r*cos(t),3.3+r*sin(t)) for i in range(n+1) for t in [start+(end-start)*i/n]]
        outer+=arc(radius,a,-a,27)
        t=radians(70)
        hole=arc(2.6+bevel,t,-t,23)+arc(2.25-bevel,-t,t,23)
        return [outer,hole]
    v,f=[],[]
    for z,b in [(0,.046),(.095,0),(.7,0)]:
        loops=contours(b)
        start=len(v)
        for loop in loops:
            k=len(v)
            v.extend((x,y,z) for x,y in loop)
            if start:
                for i in range(len(loop)):
                    a=k+i
                    j=k+(i+1)%len(loop)
                    f.append((a-size,j-size,j,a))
        size=len(v)-start
        if z in (0,.7):
            tris=tessellate_polygon([[Vector((x,y,0)) for x,y in loop] for loop in loops])
            for tri in tris:
                a,c,d=[start+i for i in tri]
                normal=(Vector(v[c])-Vector(v[a])).cross(Vector(v[d])-Vector(v[a])).z
                f.append((a,c,d) if (normal>0)==(z>0) else (a,d,c))
    # Form ties, inspection rails, and a weather joint along the outer arris.
    def strip(x,y,w,h,depth):
        k=len(v)
        for z,s in [(0,1),(-depth,.73)]:
            v.extend((x+dx*w*s,y+dy*h*s,z) for dx,dy in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)])
        f.append((k+4,k+7,k+6,k+5))
        for i in range(4):
            a,j=k+i,k+(i+1)%4
            f.append((a,a+4,j+4,j))
    strip(3.55,3,.105,9.78,.09)
    for y in [-.35,1.52,5.08,6.95]:
        strip(3.23,y,.22,.11,.06)
    if not opening:
        strip(2.53,3,.117,9.84,.11)
        for i in range(5):strip(.89,5.22+i*.25,.74,.071,.082)
    save('oculus' if opening else 'blind',v,f)
slab(True)
slab(False)
# Folded, fork-tailed silhouettes behind the concrete.
save('swift',[(0,0,0),(-.54,.91,0),(-1,.96,0),(-.49,.62,0),
              (.54,.91,0),(1,.96,0),(.49,.62,0),(-.21,-.37,0),(0,-.17,0),(.21,-.37,0)],
     [(0,3,1),(3,2,1),(0,4,6),(4,5,6),(3,6,9,8,7)])
# The screen, decals and sprites use the same precisely edged two-triangle stock.
def sheet(name,n):
    uv=[(x/n,1-y/n) for y in range(n+1) for x in range(n+1)]
    f=[]
    for y in range(n):
        for x in range(n):
            k=y*(n+1)+x
            f.extend([(k,k+n+1,k+1),(k+n+1,k+n+2,k+1)])
    save(name,[(u-.5,v-.5,0) for u,v in uv],f,uv)

sheet('screen',1)
sheet('veil',20)

# Etch marks cut the inner edge only. The live damage boundary stays circular.
def gauge(name,inner,n,marks=0):
    v,f=[],[]
    if not inner:v.append((0,0,0))
    for i in range(n):
        t=tau*i/n
        if inner:
            r=inner-(1-inner)*.45 if marks and i%marks==0 else inner
            v.append((r*cos(t),r*sin(t),0))
            j,k=i*2,((i+1)%n)*2
            f.extend([(j,j+1,k),(k,j+1,k+1)])
        else:
            f.append((0,i+1,(i+1)%n+1))
        v.append((cos(t),sin(t),0))
    save(name,v,f,[((x+1)*.5,(y+1)*.5) for x,y,z in v])

gauge('aim',.28/.305,32,8)
gauge('centre',0,12)
gauge('destination',.24/.34,24,6)
gauge('phaseRim',.9,64,8)
gauge('phaseField',0,64)
gauge('warning',.955,64,4)
gauge('warningField',0,48)
gauge('pool',0,32)
gauge('ventDisc',0,36)
gauge('pylonRim',.93,40,5)
gauge('nimbus',.17/.21,4)

save('direction',[(.34,0,0),(.12,0,0),(-.2,0,-.44),(-.36,0,-.32),(-.2,0,.44),(-.36,0,.32)],
     [(0,2,3),(0,3,1),(0,1,5),(0,5,4)])
# A chamfered pair of slugs replaces the octahedra on the contact indicator.
for name,base,neck in [('stem',-.98,.42),('stop',-.86,.09)]:
    v=[(0,base,0),(0,1,0)]
    f=[]
    for i in range(4):
        t=tau*i/4
        v.extend([(cos(t),neck,sin(t)),(.72*cos(t),neck+.26,.72*sin(t))])
        a,b=i*2+2,((i+1)%4)*2+2
        f.extend([(0,a,b),(a,a+1,b+1,b),(a+1,1,b+1)])
    save(name,v,f,[(.5+x*.5,.5+y*.5) for x,y,z in v])

bpy.ops.wm.save_as_mainfile(filepath=str(cache/'atmosphere.blend'),compress=True)
(root/'src/game/view/atmosphere.kit').write_text(json.dumps(out,separators=(',',':'))+'\n')
