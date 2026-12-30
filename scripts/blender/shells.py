"""Curved housings with chamfered edges: overlapping shells, seams, straps, vents and soft lines. Millimetres."""
import bmesh
stack=[]
deform=None
ground=False
def push(at=(0,0,0),x=0,y=0,z=0):
    """What follows is turned about its own origin and moved. Nests; ends with pop()."""
    global pose
    stack.append(pose)
    local=posed(at,x,y,z)
    pose=local if pose is None else pose@local
def pop():
    global pose
    pose=stack.pop()

def solid(name,m,verts,faces,bevel=0,seg=1,sharp=34):
    """A closed body. Edges turned by more than `sharp` degrees get a chamfer, which the game shows as worn."""
    bm=bmesh.new()
    vs=[bm.verts.new(v) for v in verts]
    for f in faces:bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    if bevel:
        edges=[e for e in bm.edges if len(e.link_faces)==2 and e.calc_face_angle(0)>math.radians(sharp)]
        bmesh.ops.bevel(bm,geom=edges,offset=bevel,segments=seg,affect='EDGES',profile=.5,clamp_overlap=True)
        bmesh.ops.dissolve_degenerate(bm,dist=.05,edges=bm.edges)
    bm.verts.index_update()
    out=[tuple(v.co) for v in bm.verts]
    if deform:out=[tuple(deform(Vector(v))) for v in out]
    skinned=[tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    if ground and pose is not None:
        # Something that sank: what lies under the floor is cut flat, the pivot stays on it.
        out=[(q.x,max(0,q.y),q.z) for q in (pose@Vector(v) for v in out)]
        unposed(name,m,(0,0,0),out,skinned)
    else:part(name,m,(0,0,0),out,skinned)

def dents(*spots):
    """Pushes every point near (x,y,z) by the vector: (centre, reach, push). Ends with dents()."""
    global deform
    def bend(v):
        moved=v.copy()
        for at,reach,by in spots:
            k=1-(v-Vector(at)).length/reach
            if k>0:moved+=Vector(by)*k*k*(3-2*k)
        return moved
    deform=bend if spots else None

def box(m,x,y,z,w,h,d,b=8,top=(1,1),lean=(0,0),seg=1):
    """A plate or housing around its centre; `top` narrows the upper face and `lean` moves it."""
    v=[]
    for s,(kx,kz),(dx,dz) in [(-1,(1,1),(0,0)),(1,top,lean)]:
        for a,c in [(-1,-1),(1,-1),(1,1),(-1,1)]:v.append((x+dx+a*w/2*kx,y+s*h/2,z+dz+c*d/2*kz))
    solid('Housing',m,v,skin(4,2),min(b,w*.3,h*.3,d*.3),seg)

def rim(a,w,d,p):
    s,c=sin(a),cos(a)
    return w*math.copysign(abs(s)**(2/p),s),d*math.copysign(abs(c)**(2/p),c)
def turned_to(axis,t,u,v):return {'x':(t,u,v),'y':(u,t,v),'z':(u,v,t)}[axis]
def hull(m,rows,n=18,p=2,axis='y',b=0,sharp=34):
    """Rows of (height, half width, half depth, centre, centre). p=2 is round, 5 a box with soft corners."""
    v=[]
    for t,w,d,*c in rows:
        cu,cv=c or (0,0)
        for i in range(n):
            u,k=rim(2*pi*(i+.5)/n,w,d,p)
            v.append(turned_to(axis,t,cu+u,cv+k))
    solid('Hull',m,v,skin(n,len(rows)),b,1,sharp)
def cut(m,rows,c=60,axis='y',b=9):
    """A housing of flat planes: rectangles with cut corners. Rows of (height, half width, half depth, centre, centre, cut)."""
    v=[]
    for t,w,d,*o in rows:
        cu,cv=o[:2] if len(o)>1 else (0,0)
        k=min(o[2] if len(o)>2 else c,w*.9,d*.9)
        for a,q in [(w,d-k),(w-k,d),(k-w,d),(-w,d-k),(-w,k-d),(k-w,-d),(w-k,-d),(w,k-d)]:v.append(turned_to(axis,t,cu+a,cv+q))
    solid('Cut housing',m,v,skin(8,len(rows)),b,1,20)
def sheet(m,rows,lo,hi,n=10,t=10,p=2,axis='y',b=0):
    """A bent plate: the arc from lo to hi of such a hull, `t` thick. Angle 0 looks along +z."""
    v,k,r=[],n+1,len(rows)
    for inside in [0,t]:
        for h,w,d,*c in rows:
            cu,cv=c or (0,0)
            for i in range(k):
                u,q=rim(lo+(hi-lo)*i/n,w-inside,d-inside,p)
                v.append(turned_to(axis,h,cu+u,cv+q))
    f=[]
    o=k*r
    for i in range(r-1):
        for j in range(n):
            a=i*k+j
            f+=[(a,a+1,a+k+1,a+k),(o+a,o+a+k,o+a+k+1,o+a+1)]
        f+=[(i*k,i*k+k,o+i*k+k,o+i*k),(i*k+n,o+i*k+n,o+i*k+k+n,i*k+k+n)]
    for j in range(n):f+=[(j,o+j,o+j+1,j+1),(o-k+j,o-k+j+1,2*o-k+j+1,2*o-k+j)]
    solid('Shell',m,v,f,b)

def spline(points,steps=3):
    p=[Vector(q) for q in points]
    p=[2*p[0]-p[1],*p,2*p[-1]-p[-2]]
    out=[]
    for i in range(1,len(p)-2):
        a,b_,c,d=p[i-1:i+3]
        for k in range(steps):
            t=k/steps
            out.append(tuple(.5*(2*b_+(c-a)*t+(2*a-5*b_+4*c-d)*t*t+(3*b_-a-3*c+d)*t**3)))
    return [*out,tuple(p[-2])]
def line(m,points,r,n=6,steps=3):hose(m,spline(points,steps),r,n)
def strap(m,points,across,w,t,steps=1):
    """A flat band along the points; `across` is the direction of its width."""
    pts=[Vector(q) for q in (spline(points,steps) if steps>1 else points)]
    side=Vector(across).normalized()*w/2
    v=[]
    for k,p in enumerate(pts):
        go=(pts[min(k+1,len(pts)-1)]-pts[max(0,k-1)]).normalized()
        up=side.cross(go).normalized()*t/2
        v+=[tuple(p+s*side+q*up) for s,q in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    solid('Band',m,v,skin(4,len(pts)))
def loop(m,y,w,d,h,t,p=2,n=20,cx=0,cz=0,lo=0,hi=2*pi):
    """A clamp around a hull of that size."""
    if hi-lo>6.2:
        v=[]
        for r,s in [(0,-1),(t,-1),(t,1),(0,1)]:
            for i in range(n):
                u,k=rim(2*pi*(i+.5)/n,w+r,d+r,p)
                v.append((cx+u,y+s*h/2,cz+k))
        solid('Clamp',m,v,[(a*n+i,a*n+(i+1)%n,(a+1)%4*n+(i+1)%n,(a+1)%4*n+i) for a in range(4) for i in range(n)])
    else:sheet(m,[(y-h/2,w+t,d+t,cx,cz),(y+h/2,w+t,d+t,cx,cz)],lo,hi,n,t,p)
def bolt(m,x,y,z,r=11,h=12,axis='z'):pin(m,x,y,z,r,h,axis,6)
def vent(frame,slat,w,h,count,deep=24):
    """A recess with slanted slats, facing +z around the origin. Place it with push()."""
    box(ink,0,0,-deep*.3,w,h,deep,0)
    for s in [-1,1]:box(frame,s*(w/2),0,deep*.3,deep*.6,h+deep*.6,deep,5)
    for i in range(count):
        push((0,h*((i+.5)/count-.5),deep*.25),x=.62)
        box(slat,0,0,0,w,h/count*.86,6,0)
        pop()
def lamp(m,x,y,z,r=9):pin(m,x,y,z,r,10,'z',8)

def corner_normals(mesh,limit=46):
    """Soft across chamfers and bends, hard elsewhere; large faces pull harder and so stay flat."""
    around=[[] for _ in mesh.vertices]
    for f in mesh.polygons:
        for v in f.vertices:around[v].append(f)
    least=cos(math.radians(limit))
    def at(t,v):
        own=mesh.polygons[t.polygon_index].normal
        n=Vector()
        for f in around[v]:
            if f.normal.dot(own)>least:n+=f.normal*f.area
        return n.normalized() if n.length else own
    return at
