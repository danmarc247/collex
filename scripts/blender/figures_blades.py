"""Hard shapes for the bodies of Sectors IV, V and the finale: blades, wedges, cracked plates, ribs, talons.
Loaded after figures.py and figures_limbs.py. Everything here has edges; nothing is a prop.
"""

def blade(m,points,widths,t=16,across=(1,0,0),name='Blade'):
    """A bar with two sharp edges along a line. `widths`: one per point, small at the end for a tip."""
    p=list(map(Vector,points))
    w=list(widths) if isinstance(widths,(list,tuple)) else [widths]*len(p)
    if crowd and len(p)>3:
        keep=[0,len(p)//2,len(p)-1]
        p,w=[p[i] for i in keep],[w[i] for i in keep]
    side=Vector(across).normalized()
    v=[]
    for k,q in enumerate(p):
        along=(p[min(k+1,len(p)-1)]-p[max(0,k-1)]).normalized()
        s=(side-along*side.dot(along)).normalized()
        out=along.cross(s)
        h=min(t/2,w[k]/2)
        v+=[tuple(q-s*w[k]/2),tuple(q-out*h),tuple(q+s*w[k]/2),tuple(q+out*h)]
    part(name,m,(0,0,0),v,skin(4,len(p)))

def shard(m,outline,normal,t=16,rise=14,name='Shard'):
    """A chipped plate: any flat outline with a raised break in the middle."""
    p=list(map(Vector,outline))
    n=Vector(normal).normalized()
    k=len(p)
    top=sum(p,Vector())/k+n*rise
    v=[tuple(q) for q in p]+[tuple(q-n*t) for q in p]+[tuple(top)]
    part(name,m,(0,0,0),v,[(i,(i+1)%k,2*k) for i in range(k)]+[(i,i+k,(i+1)%k+k,(i+1)%k) for i in range(k)]+[tuple(range(2*k-1,k-1,-1))])

def wedge(m,rows,name='Wedge'):
    """A head like an axe: five corners a ring, one of them the edge in front. rows: (y, half width, front z, back z)."""
    v=[]
    for y,w,f,b in rows:
        z=f-(f-b)*.42
        v+=[(0,y,f),(w,y,z),(w*.7,y,b),(-w*.7,y,b),(-w,y,z)]
    part(name,m,(0,0,0),v,skin(5,len(rows)))

def on_wedge(rows,y,u,push=8):
    """A point on the front of a wedge: u from -1 (right cheek) over 0 (the edge) to 1."""
    r=sorted(rows)
    lo,hi=r[0],r[-1]
    for a,b in zip(r,r[1:]):
        if a[0]<=y<=b[0]: lo,hi=a,b
    k=0 if hi[0]==lo[0] else max(0,min(1,(y-lo[0])/(hi[0]-lo[0])))
    w,f,b=(lo[i]+(hi[i]-lo[i])*k for i in (1,2,3))
    return Vector((u*w,y,f-(f-b)*.42*abs(u)))+Vector((math.copysign(.55,u) if u else 0,0,.8))*push

def mask(m,rows,outline,push=8,t=14,rise=8,name='Mask'):
    """A piece of a mask on one side of a wedge. outline: (y, u). It follows the wedge, so nothing pokes through."""
    ys=sorted({y for y,_ in outline}|{r[0] for r in rows if min(q[0] for q in outline)<r[0]<max(q[0] for q in outline)})
    k=len(outline)
    front=[]
    for y in ys:
        u=[outline[i][1] for i in range(k) if outline[i][0]==y]
        for i in range(k):
            (y0,u0),(y1,u1)=outline[i],outline[(i+1)%k]
            if min(y0,y1)<y<max(y0,y1): u.append(u0+(u1-u0)*(y-y0)/(y1-y0))
        front.append([on_wedge(rows,y,q,push+(rise if q==0 else 0)) for q in (min(u),max(u))])
    n=len(front)
    v=[tuple(q) for r in front for q in r]+[tuple(q-Vector((0,0,t))) for r in front for q in r]
    f=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n-1)]+[tuple(2*n+j for j in (2*i+2,2*i+3,2*i+1,2*i)) for i in range(n-1)]
    f+=[(2*i+3,2*i+1,2*n+2*i+1,2*n+2*i+3) if c else (2*i,2*i+2,2*n+2*i+2,2*n+2*i) for i in range(n-1) for c in (0,1)]
    f+=[(1,0,2*n,2*n+1),(2*n-2,2*n-1,4*n-1,4*n-2)]
    part(name,m,(0,0,0),v,f)

def torn(m,rows,lo,hi,cut,n=6,t=14,lined=False,name='Torn plate'):
    """A shell whose lower edge is broken: `cut` holds how far each column hangs below the last row."""
    rows=sorted(rows)
    n=seg(n,3)
    step=lambda j:cut[round(j*(len(cut)-1)/n)]
    v=[]
    for depth in (0,t):
        for i,(y,w,d,x,z) in enumerate(rows):
            for j in range(n+1):
                a=lo+(hi-lo)*j/n
                v.append((x+(w-depth)*sin(a),y-(step(j) if i==0 else 0),z+(d-depth)*cos(a)))
    k=len(rows)
    at=lambda depth,i,j:depth*k*(n+1)+i*(n+1)+j
    faces=[(at(0,i,j),at(0,i,j+1),at(0,i+1,j+1),at(0,i+1,j)) for i in range(k-1) for j in range(n)]
    for j in range(n): faces+=[(at(1,0,j),at(1,0,j+1),at(0,0,j+1),at(0,0,j)),(at(0,k-1,j),at(0,k-1,j+1),at(1,k-1,j+1),at(1,k-1,j))]
    for i in range(k-1): faces+=[(at(0,i,n),at(1,i,n),at(1,i+1,n),at(0,i+1,n)),(at(1,i,0),at(0,i,0),at(0,i+1,0),at(1,i+1,0))]
    if lined: faces+=[(at(1,i+1,j),at(1,i+1,j+1),at(1,i,j+1),at(1,i,j)) for i in range(k-1) for j in range(n)]
    part(name,m,(0,0,0),v,faces,0,False)

def pauldron(m,s,reach,top,drop=70,depth=130,inner=120,tip=60,z=-20,t=22,name='Pauldron'):
    """One leaf of shoulder armour: a ridge that runs out to a point, a slope to the front and one to the back."""
    a=[(inner,top,z),(reach+tip,top-drop*.35,z-16),(reach,top-drop*1.6,z+depth*.86),(inner+10,top-drop,z+depth),(reach-14,top-drop*1.7,z-depth*.9),(inner+10,top-drop,z-depth)]
    v=[(s*x,y,q) for x,y,q in a]+[(s*(x-8),y-t,q*.97) for x,y,q in a]
    f=[(0,3,2,1),(0,1,4,5),(6,7,8,9),(6,11,10,7),(3,9,8,2),(2,8,7,1),(1,7,10,4),(4,10,11,5),(5,11,6,0),(0,6,9,3)]
    with core(): part(name,m,(0,0,0),v,f)

def cage(m,rows,r=15,lo=.16,hi=2.7,sides=(-1,1),skip=(),name='Rib'):
    """Ribs: (y at the breast, y at the spine, half width, half depth, centre z). They thin out to the front."""
    for i,(y0,y1,w,d,z) in enumerate(rows):
        for s in sides:
            if (i,s) in skip: continue
            pts=[]
            for k in range(6):
                a=hi+(lo-hi)*k/5
                pts.append((s*w*sin(a),y1+(y0-y1)*(k/5)**1.5,z+d*cos(a)))
            blade(m,pts,[r*1.5,r*2.2,r*2.4,r*2.1,r*1.5,r*.6],r*1.3,(0,1,0),name)

def backbone(m,tip,rows,r=34,name='Vertebra'):
    """Vertebrae with a thorn each. rows: (y, z, length of the thorn)."""
    for i,(y,z,l) in enumerate(rows):
        with core() if i%2==0 else fine(): lathe(m,(0,y-15,z),(0,1,0),[(0,r*.72),(8,r),(24,r),(32,r*.72)],7,name)
        blade(tip,[(0,y,z-r*.5),(0,y+l*.12,z-r-l*.5),(0,y-l*.2,z-r-l)],[34,26,3],17,(0,1,0),'Thorn')

def tendon(m,a,b,r=9,bow=(0,0,0),n=4):
    a,b=Vector(a),Vector(b)
    cable(m,[a,(a+b)/2+Vector(bow),b],r,n,2)

def piston(sleeve,bar,a,b,r=15):
    a,b=Vector(a),Vector(b)
    rod(sleeve,a,a.lerp(b,.58),r,r,7)
    rod(bar,a.lerp(b,.5),b,r*.55,r*.55,6)

def talons(m,joint,y=-330,length=250,count=3,spread=34,w=30,lean=0,x=0,name='Talon'):
    """Fingers that are blades. Hangs below y in the frame of the lower arm."""
    for j in range(count):
        k=j-(count-1)/2
        l=length*(1-.13*abs(k)-(.08 if j==0 else 0))
        z=k*spread
        with fine(): pin(joint,x,y-8,z,w*.42,w*1.1,'x',6,'Knuckle')
        with core(): blade(m,[(x,y,z),(x+20,y-l*.36,z*1.45+lean*.3),(x+8,y-l*.7,z*1.75+lean*.7),(x-42,y-l,z*1.6+lean)],[w*.8,w,w*.72,3],w*.62,(0,0,1),name)

def raptor_leg(side,cloth,plate,hinge,spur,thigh=74,calf=42,edge=1):
    """A leg that seems to bend back below the knee: the hock stands behind, a spur grows from it."""
    on('upperleg',side)
    loft(cloth,[(56,thigh*.8,thigh*.95,-14,0),(-40,thigh,thigh*1.18,-2,0),(-200,thigh*.8,thigh*.92,3,4),(-390,thigh*.5,thigh*.6,6,10),(-452,thigh*.5,thigh*.56,7,12)],9,2,name='Thigh')
    torn(plate,[(-330,thigh*.7,thigh*.86,4,12),(-190,thigh*.94,thigh*1.12,3,8),(-40,thigh*1.1,thigh*1.24,0,2)],-.5,1.9,(60,8,40,0),4,14,name='Thigh plate')
    on('lowerleg',side)
    lathe(hinge,(-calf,0,0),(1,0,0),[(0,calf*.6),(8,calf*.86),(calf*2-8,calf*.86),(calf*2,calf*.6)],8,'Knee joint')
    with core():
        blade(plate,[(0,-90,40),(0,10,74),(0,110*edge,60)],[60,74,4],44,(1,0,0),'Knee blade')
        loft(cloth,[(-14,calf*.84,calf*.92,0,0),(-130,calf*.92,calf*1.1,0,-36),(-262,calf*.62,calf*.74,1,-66),(-380,calf*.46,calf*.54,2,-46),(-462,calf*.56,calf*.64,3,-24)],8,name='Shin')
    torn(plate,[(-340,calf*.8,calf*.9,1,-42),(-210,calf*1.06,calf*1.16,0,-36),(-60,calf*1.1,calf*1.24,0,-6)],-1.1,1.1,(70,0,46,10),4,12,name='Shin plate')
    piston(hinge,spur,(0,-50,-42),(0,-380,-88),11)
    with core(): blade(spur,[(0,-300,-80),(0,-236,-150),(0,-120,-206)],[46,40,3],20,(0,.6,1),'Spur')

def claw_foot(side,m,tip,w=30,reach=196):
    """Three toes and a heel, flat on the floor. Origin at the ankle, 135 above it."""
    on('foot',side)
    with core():
        loft(m,[(-128,w*1.25,92,0,34),(-92,w*1.2,84,0,26),(-40,w*.9,50,0,4),(34,w*.8,w*.95,0,-4)],8,name='Foot')
        for x,a in ((-w*.9,-.24),(w*.05,0),(w*1,.26)):
            blade(tip,[(x,-96,70),(x+sin(a)*70,-92,132),(x+sin(a)*reach*.72,-130,reach)],[w*.95,w*.8,4],34,(1,0,0),'Toe')

def heavy_leg(side,cloth,shin,plate,hinge,face,thigh=100,calf=66):
    """A pillar: plates that overlap downwards, a ram behind the shin."""
    leg(side,cloth,shin,hinge,thigh,calf,3)
    with core(): blade(plate,[(0,-110,calf*1.25),(0,0,calf*1.6),(0,104,calf*1.3)],[calf*1.5,calf*1.9,calf*.5],60,(1,0,0),'Knee plate')
    torn(plate,[(-400,calf*1.02,calf*1.2,2,-12),(-250,calf*1.3,calf*1.48,0,-6),(-120,calf*1.22,calf*1.42,0,0)],-1.6,1.6,(0,34,8,40,4),6,16,name='Greave')
    blade(face,[(0,-440,calf*1.1),(0,-300,calf*1.55),(0,-130,calf*1.42)],[18,calf*.8,calf*.5],26,(1,0,0),'Shin edge')
    piston(hinge,face,(0,-40,-calf*1.2),(0,-400,-calf*1.3),15)
    on('upperleg',side)
    torn(plate,[(-330,thigh*.84,thigh*.94,4,6),(-190,thigh*1.02,thigh*1.16,2,4),(-60,thigh*1.12,thigh*1.26,0,2)],-.7,1.8,(40,0,54,12,30),5,16,name='Thigh plate')

def ribbons(m,rows,angles,widths,lengths,every=None,t=8):
    """Cloth cut into strips with pointed ends. rows as in pleats; angles, widths and lengths per strip."""
    for j,(a,w,l) in enumerate(zip(angles,widths,lengths)):
        s,c=sin(a),cos(a)
        top=rows[0][0]
        pts=[((rx+(j*37%5-2)*5)*s,top-(top-y)*l,z+rz*c) for y,rx,rz,z in rows]
        k=len(pts)
        with core() if j%2==0 else fine(): ribbon(every(j) if every else m,pts,[w*(.7+.4*i/(k-1)) for i in range(k-1)]+[w*.08],t,(c,0,-s),'Strip')

def gorget(m,back,high=1890,wide=150,low=1730,cut=0,front=70):
    """Plates that stand up around the jaw instead of a collar: one per side, one behind. `cut` lowers the right one."""
    for s in (-1,1):
        h=high-(cut if s<0 else 0)
        with core(): shard(m,[(s*wide*.5,low,front+44),(s*wide*.86,h-70,front),(s*wide*1.08,h,-30),(s*wide*.9,h-24,-130),(s*wide*.72,low-10,-120)],(s,.1,.15),20,10,'Gorget')
    with core(): shard(back,[(-wide*.62,low,-118),(-wide*.7,high-90,-150),(-wide*.1,high-20,-172),(wide*.66,high-50,-150),(wide*.62,low,-118)],(0,.1,-1),18,14,'Nape')

def slit(m,rows,y,x=0,h=90,w=12,rot=0,push=9):
    """The one light of a head: a cut along the edge of the wedge. It leans with the edge and stands in it."""
    v=[]
    for k in (-1,0,1):
        at=y+k*h/2
        z=on_wedge(rows,at,0,0)[2]+push
        c=x-rot*k*h/2
        v+=[(c-w/2,at,z),(c+w/2,at,z),(c+w/2,at,z-22),(c-w/2,at,z-22)]
    part('Slit',m,(0,0,0),v,skin(4,3))
