"""Hoses, sacks and the finishes that only the sets use. Loaded by sets.py after workshop.py."""
from mathutils import Vector
lining=paint('Worsted','464950',.83,.08)
wine=paint('Hide','58282a',.6,.12)
violet=paint('Diode','b088ff',.23,.1,1.52)
slate=paint('Phosphate','556573',.54,.48)
def hose(m,coords,r,n=5):
    points=list(map(Vector,coords))
    v=[]
    ref=Vector((0,0,1))
    for k,p in enumerate(points):
        tangent=(points[min(k+1,len(points)-1)]-points[max(0,k-1)]).normalized()
        side=tangent.cross(ref).normalized()
        if side.length_squared < .00001: side=tangent.orthogonal().normalized()
        ref=side.cross(tangent).normalized()
        for j in range(n):
            a=2*pi*j/n
            v.append(tuple(p+r*(ref*cos(a)+side*sin(a))))
    part('Umbilical',m,(0,0,0),v,skin(n,len(points)))
def tailor(label,m,sections,n=12,fold=0):
    # y, horizontal and sagittal radii, centre x, centre z
    verts=[]
    for y,w,d,x,z in sections:
        for i in range(n):
            a=2*pi*i/n
            dr=fold*cos(7*a+.001*y)
            verts.append((x+(w+dr)*sin(a),y,z+(d+dr)*cos(a)))
    part(label,m,(0,0,0),verts,skin(n,len(sections)))
