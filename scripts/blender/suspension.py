"""Suspension. Two folded cellular ribbons tethered to a common frame."""
from math import cos, sin, tau
from pathlib import Path
import bpy
import random
import base64
import struct

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = random.Random(23124)
vertices, edges, exposure = [], [], []

def joint(p, light):
    vertices.append(p)
    exposure.append(round(255*light))
    return len(vertices)-1

def ribbon(n, m, inner):
    # The dual of a triangulated periodic cloth. Move the seams away from both axes.
    def fold(u,v):
        t = u + .14*sin(3*u+.8) + .09*cos(2*u)
        a = v + 2*t + .4*sin(3*t) + .12*cos(5*v-3*t)
        r = (.52 if inner else .73)*(1+.37*cos(3*t+.57)+.18*sin(5*t-1.6)+.15*sin(3*a+2*t))
        x = (2.43 + r*cos(a))*cos(t) + .24*sin(2*t+.45)
        y = (1.43 + .94*r*cos(a))*sin(t) + .32*sin(3*t+1.6) + .19*x
        z = .8*sin(2*t-.3)+r*sin(a)+.21*cos(4*t+v)
        if inner:
            x,y,z = .45*x-.47*y-.21, .94*y+.13*x, z*.81-.3
        return (x,y,z)
    drift = {(i,j):(rng.uniform(-.42,.42),rng.uniform(-.42,.42)) for i in range(n) for j in range(m)}
    def uv(i,j):
        dx,dy=drift[i%n,j%m]
        return (i+dx+.5*(j%2))/n*tau,(j+dy)/m*tau
    cells = {}
    for i in range(n):
        for j in range(m):
            for side in (-1,1):
                corners = (uv(i,j),uv(i+1,j),uv(i+j%2,j+side))
                u,v = [sum(k)/3 for k in zip(*corners)]
                p = fold(u,v)
                cells[i,j,side]=joint(p, (.54 if inner else .77)*(.79+.18*sin(3*u+v)+.03*cos(7*v)))
    for (i,j,s),a in cells.items():
        if s<0:continue
        edges.append((a,cells[i,j,-1]))
        for k in [i+j%2-1,i+j%2]:
            edges.append((a,cells[k%n,(j+1)%m,-1]))
    return list(cells.values())

rim = ribbon(78,20,False)
spine = ribbon(46,14,True)
# Lacings terminate at actual vertices, including both ends of a fork.
for i in range(63):
    t = tau*(i+rng.random()*.7)/63
    dx,dy=cos(t),sin(t)
    def score(k):
        x,y,z=vertices[k]
        return x*dx+y*dy-.85*abs(y*dx-x*dy)+.16*z
    choices=sorted(rim,key=score,reverse=True)[:45]
    a,b=rng.sample(choices,2)
    x,y,z=vertices[a]
    length=rng.uniform(.36,1.35)
    knot=joint((x+dx*length,y+dy*length,z*.85),.59)
    edges.extend([(a,knot),(b,knot)])
    for branch in range(1+int(rng.random()<.42)):
        angle=t+rng.uniform(-.13,.13)
        edges.append((knot,joint((18*cos(angle),18*sin(angle),rng.uniform(-3,1)),.12)))
for i in rng.sample(spine,54):
    p=vertices[i]
    edges.append((i,min(rim,key=lambda k:sum((a-b)**2 for a,b in zip(p,vertices[k])))))

mesh=bpy.data.meshes.new("Tension grid")
mesh.from_pydata([(x,-z,y) for x,y,z in vertices],edges,[])
light=mesh.attributes.new("exposure","FLOAT","POINT")
light.data.foreach_set("value",[v/255 for v in exposure])
obj=bpy.data.objects.new("Suspension",mesh)
bpy.context.scene.collection.objects.link(obj)
bpy.ops.wm.save_as_mainfile(filepath=str(Path.home()/".cache/collex/foundry/suspension.blend"))
# Signed millimetres, one brightness byte per junction and unsigned edge pairs.
data=bytearray(struct.pack("<H",len(vertices)))
for p,v in zip(vertices,exposure):
    data.extend(struct.pack("<hhhB",*(round(x*1000) for x in p),v))
for a,b in edges:
    data.extend(struct.pack("<HH",a,b))
Path("src/game/view/suspension.kit").write_bytes(base64.b64encode(data))
