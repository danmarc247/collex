"""Hard shapes for enemies that must look dangerous: keeled wedges, blades, ribs, talons, roofs of armour.
Loaded after figures.py and figures_limbs.py. Used by the Sectors I to III.

Rules (the owner: "not too whimsical and goofy, more edgy"): no hat, no costume, no prop. A head is a wedge that sits low and
forward and is never wider at the crown than at the cheek. Light is a narrow seam. Shoulders at least 2.4 heads wide, the
waist thin. Two thirds of a body near black, one mid tone, bare metal only on edges.
"""

def hull(m,rings,name='Hull'):
    """A closed body from rings of points. All rings have the same number of corners."""
    part(name,m,(0,0,0),[p for r in rings for p in r],skin(len(rings[0]),len(rings)))

def prow(m,rows,name='Prow',flat=.56):
    """A hull with a sharp keel in front. rows: (y, half width, front z, back z) and, if wanted, the centre x."""
    def ring(y,w,f,b,x=0):
        d=f-b
        if crowd: return [(x,y,f),(x+w,y,f-d*.58),(x,y,b),(x-w,y,f-d*.58)]
        return [(x,y,f),(x+w*flat,y,f-d*.24),(x+w,y,f-d*.58),(x+w*.66,y,b),(x-w*.66,y,b),(x-w,y,f-d*.58),(x-w*flat,y,f-d*.24)]
    hull(m,[ring(*r) for r in rows],name)

def thinned(points,*lists):
    """The crowd version keeps the first, the middle and the last point of a long line."""
    if not crowd or len(points)<4: return (points,*lists)
    keep=[0,len(points)//2,len(points)-1]
    return tuple([l[i] for i in keep] for l in (points,*lists))

def line(points):
    p=list(map(Vector,points))
    return p,[(p[min(k+1,len(p)-1)]-p[max(0,k-1)]).normalized() for k in range(len(p))]

def spread(value,count):
    """One number per point: a list, or a pair that runs from the first to the last."""
    if isinstance(value,(list,)): return value
    a,b=value if isinstance(value,tuple) else (value,value)
    return [a+(b-a)*k/(count-1) for k in range(count)]

def horn(m,points,r,n=5,name='Horn'):
    """A tapered bar along a curve: rib, claw, spine, exhaust. `r`: (start, end) or one radius per point."""
    r=spread(r,len(points))
    points,r=thinned(points,r)
    p,along=line(points)
    n=3 if crowd else n
    up=along[0].orthogonal().normalized()
    v=[]
    for q,t,k in zip(p,along,r):
        up=(up-t*up.dot(t)).normalized()
        side=t.cross(up)
        v+=[tuple(q+(up*cos(2*pi*j/n)+side*sin(2*pi*j/n))*k) for j in range(n)]
    part(name,m,(0,0,0),v,skin(n,len(p)))

def blade(m,points,widths,t=16,across=(1,0,0),name='Blade',spine=0):
    """A strip with two cutting edges. `spine` moves the thick line towards one edge (-1 to 1)."""
    widths=spread(widths,len(points))
    points,widths=thinned(points,widths)
    p,along=line(points)
    want=Vector(across).normalized()
    v=[]
    for q,d,w in zip(p,along,widths):
        s=(want-d*want.dot(d)).normalized()
        out=d.cross(s)
        k=t*min(1,max(w,1)/max(widths)*1.4)/2
        v+=[tuple(q+a) for a in (s*-w/2,s*spine*w/2-out*k,s*w/2,s*spine*w/2+out*k)]
    part(name,m,(0,0,0),v,skin(4,len(p)))

def shard(m,points,t=14,name='Shard'):
    """A flat broken plate with any outline, `t` thick."""
    p=list(map(Vector,points))
    normal=sum((p[i].cross(p[(i+1)%len(p)]) for i in range(len(p))),Vector()).normalized()
    hull(m,[[tuple(q-normal*t/2) for q in p],[tuple(q+normal*t/2) for q in p]],name)

def fragment(m,o,d,l,w,t=24,flat=(0,0,1),cut=0,edge=None):
    """A piece of a broken pane or slab: root at `o`, tip at `l` along `d`, face towards `flat`. `cut` (0 to 3) chooses one
    of four breaks, so that no two neighbours are alike. `edge`: bright paint along the longer cutting edge."""
    o,d,flat=Vector(o),Vector(d).normalized(),Vector(flat).normalized()
    s=d.cross(flat).normalized()
    breaks=(((0,-.24),(.3,-.5),(1,-.12),(.66,.2),(.6,.42),(.2,.46)),((0,-.3),(.52,-.4),(.6,-.16),(1,.16),(.42,.5),(.08,.34)),
        ((0,-.2),(.16,-.5),(.78,-.36),(1,-.02),(.5,.34),(.12,.3)),((0,-.34),(.4,-.3),(.46,-.5),(1,.3),(.7,.44),(.16,.36)))[cut%4]
    p=[o+d*l*k+s*w*q for k,q in breaks]
    shard(m,[tuple(q) for q in p],t,'Fragment')
    if edge and not crowd:
        i=max(range(6),key=lambda j:(p[j]-p[(j+1)%6]).length)
        a,b=p[i],p[(i+1)%6]
        blade(edge,[tuple(a),tuple(a.lerp(b,.4)),tuple(b)],[3,11,3],t*1.15,tuple(flat.cross(b-a)),'Ground edge')

def tent(m,a,b,c,d,e,f,name='Roof plate'):
    """Armour like a roof: ridge a-b, front eave c-d, back eave e-f. Eight triangles, hard edges."""
    part(name,m,(0,0,0),[a,b,c,d,e,f],[(0,1,3,2),(0,4,5,1),(2,3,5,4),(0,2,4),(1,5,3)])

def pauldron(side,paints,x=150,y=1850,reach=230,drop=210,deep=170,step=(34,62),lift=0,edge=None):
    """Stacked roofs over one shoulder, in the frame of the chest. Each lower one reaches further out. `edge`: bare
    metal under the lowest rim."""
    s=side
    for i,m in enumerate(paints):
        o,k=i*step[0],i*step[1]
        def roof(mat,g):
            tent(mat,(s*(x+o*.3-g),y-k,-20),(s*(x+reach+o+g),y-k+lift-drop*.28,-46),
                (s*(x-20-g),y-k-drop*.42-g*.5,deep*.86+g),(s*(x+reach*.7+o+g*.6),y-k-drop-g,deep*.62+g),
                (s*(x-20-g),y-k-drop*.36-g*.5,-deep-g),(s*(x+reach*.7+o+g*.6),y-k-drop*.92-g,-deep*.9-g),'Pauldron')
        roof(m,0)
        if edge and not crowd and i==len(paints)-1: tent(edge,(s*(x+reach*.35+o*.6),y-k-drop*.3,-20),(s*(x+reach+o+7),y-k+lift-drop*.315,-46),
            (s*(x+reach*.2+o*.6),y-k-drop*.76,deep*.7),(s*(x+reach*.7+o+7),y-k-drop-8,deep*.62+6),
            (s*(x+reach*.2+o*.6),y-k-drop*.7,-deep*.92),(s*(x+reach*.7+o+12),y-k-drop*.92-8,-deep*.9-6),'Bare rim')

def sink(down=45,forward=32):
    """Right after on('head'): the head sits lower and further forward, between the shoulders."""
    global frame
    frame=Matrix.Translation((0,-down,forward))@frame

def seam(m,points,w=26,proud=16,name='Seam'):
    """The light of a head: a narrow line that ends in points."""
    with core(): blade(m,points,[w*.45]+[w]*(len(points)-2)+[w*.3],proud,(1,0,0),name)

def cage(m,rows,sides=(-1,1),r=(15,6),gap=.3,skip=(),n=4):
    """Open ribs from the spine around the chest. rows: (y at the spine, half width, front z, back z, fall). The crowd version
    keeps every second one."""
    for i,(y,w,f,b,fall) in enumerate(rows):
        for s in sides:
            if (i,s) in skip or crowd and i%2: continue
            horn(m,[(s*18,y+30,b),(s*w*.72,y+16,b+(f-b)*.12),(s*w,y-fall*.3,b+(f-b)*.5),(s*w*.72,y-fall*.75,f*.88),(s*w*gap,y-fall,f)],[r[0]*.8,r[0],r[0],r[0]*.8,r[1]],n,'Rib')

def column(m,points,size=(26,40),spike=None,length=90,n=4):
    """Vertebrae along a line, each with a spine that points back. Too small for the crowd version."""
    if crowd: return
    p,along=line(points)
    for k,(q,d) in enumerate(zip(p,along)):
        w=size[0]+(size[1]-size[0])*k/max(1,len(p)-1)
        block(m,q.x,q.y,q.z,w*1.5,w*.9,w*1.3,5,0,'Vertebra')
        if spike: horn(spike,[tuple(q),(q.x,q.y+length*.12,q.z-length*.55),(q.x,q.y+length*.5,q.z-length)],[w*.34,w*.28,2],n,'Spine')

def carcass(flesh,bone,cord,w=1,d=1,ribs=5,hump=1,skip=()):
    """What every body has under its plates: a thin waist, an open rib cage, tendons, a raised back. Ends on the chest."""
    on('hips')
    loft(flesh,[(965,62*w,60,0,0),(1034,112*w,82*d,0,0),(1100,106*w,76*d,0,-6),(1192,62*w,52*d,0,-10)],9,name='Pelvis')
    on('spine')
    if crowd: limb(flesh,[(1170,62*w,52*d,-66*d),(1290,54*w,48*d,-66*d),(1440,90*w,64*d,-80*d)],'Waist')
    else: loft(flesh,[(1176,56*w,48*d,0,-14),(1290,50*w,44*d,0,-18),(1436,82*w,58*d,0,-16)],8,name='Waist')
    column(bone,[(0,1200,-74*d),(0,1282,-78*d),(0,1364,-84*d)],(24,30))
    for s in (-1,1):
        with fine():
            cable(cord,[(s*74*w,1160,24),(s*52*w,1290,34),(s*92*w,1440,34)],12,4)
            cable(cord,[(s*36*w,1170,46),(s*26*w,1300,42),(s*46*w,1430,54)],9,4)
    on('chest')
    if crowd: limb(flesh,[(1390,80*w,54*d,-76*d),(1610,186*w,74*d,-126*d),(1720,206*w,64*d,-140*d),(1870,90*w,0,-140*d)],'Trunk')
    else: loft(flesh,[(1390,66*w,48*d,0,-20),(1480,104*w,68*d,0,-22),(1610,168*w,86*d,0,-30),(1710,190*w,92*d,0,-40),(1790,140*w,84*d*hump,0,-60),(1870,80*w,58*d*hump,0,-76)],9,name='Trunk')
    cage(bone,[(1440+i*(270/max(1,ribs-1)),(104+i*(92/max(1,ribs-1)))*w,(86+i*5)*d,-96*d,46) for i in range(ribs)],skip=skip)

def limb(m,rows,name):
    """A limb of the crowd version: four edges, no round parts."""
    with core(): prow(m,rows,name)

def limb_leg(side,flesh,shin,hinge,thigh=78,calf=50,fold=0):
    """Thigh and shin, four-edged in the crowd version. Ends on the lower leg."""
    if not crowd: return leg(side,flesh,shin,hinge,thigh,calf,fold)
    t,c=thigh,calf
    on('upperleg',side)
    limb(flesh,[(50,t*.9,t,-t*.9),(-140,t*1.04,t*1.24,-t),(-470,t*.62,t*.86,-t*.6)],'Thigh')
    on('lowerleg',side)
    limb(shin,[(-20,c*.8,c*.8,-c),(-170,c*.9,c*.8,-c*1.4),(-458,c*.6,c*.6,-c*.9)],'Shin')

def shoulder_arm(side,flesh,hinge,r=46):
    """Shoulder joint and upper arm, four-edged in the crowd version. Ends on the upper arm."""
    if not crowd: return upper_arm(side,flesh,hinge,r,0)
    on('upperarm',side)
    limb(flesh,[(r,r*.8,r*.8,-r*.8),(-60,r*1.1,r*1.2,-r*1.2),(-330,r*.7,r*.8,-r*.8)],'Upper arm')

def limb_arm(side,flesh,bone,cord,r=42):
    """Upper arm and an open forearm: two bones and a tendon. Ends on the lower arm."""
    shoulder_arm(side,flesh,bone,r)
    on('lowerarm',side)
    pin(bone,0,0,0,r*.72,r*1.9,'x',7,'Elbow')
    with core(): horn(flesh,[(8,0,2),(16,-120,6),(6,-316,2)],[r*.66,r*.82,r*.56],6,'Forearm')
    if crowd: return
    horn(bone,[(-r*.5,-14,-16),(-r*.64,-150,-22),(-r*.3,-310,-6)],[r*.36,r*.3,r*.3],5,'Forearm bone')
    cable(cord,[(r*.2,20,r*.9),(r*.5,-150,r*1.1),(0,-310,r*.6)],9,4)

def talons(m,palm,y=-330,count=3,length=230,w=20,curl=70,thumb=True,reach=1):
    """A hand that is only claws: long, jointed, bent forward. In the frame of the lower arm."""
    hull(palm,[[(-w*1.6,y+24,-w*2),(w*1.4,y+24,-w*2),(w*1.4,y+24,w*2),(-w*1.6,y+24,w*2)],[(-w*1.2,y-52,-w*2.4),(w*1.2,y-52,-w*2.4),(w*1.2,y-52,w*2.6),(-w*1.2,y-52,w*2.6)]],'Palm')
    for j in range(count):
        z=(j-(count-1)/2)*w*2
        k=length*(1-.13*abs(j-(count-1)/2)+(.08 if j==0 else 0))
        horn(m,[(4,y-34,z),(20*reach,y-34-k*.36,z*1.35),(8,y-34-k*.72,z*1.55+curl*.4),(-curl*.6,y-34-k,z*1.6+curl)],[w*.62,w*.66,w*.44,1.5],4,'Talon')
    if thumb: horn(m,[(-w,y-6,w*2),(-w*1.6,y-70,w*3.6),(-w*3,y-130,w*3.8)],[w*.55,w*.45,1.5],4,'Thumb claw')

def sabaton(m,claw,w=46,toe=176,heel=-76,high=70):
    """A pointed iron foot. Origin at the ankle, 135 above the floor."""
    def ring(y,k,f,b): return [(0,y,f),(w*k,y,f*.5),(w*k*.86,y,b),(-w*k*.86,y,b),(-w*k,y,f*.5)]
    rows=[(-135,1.08,toe,heel),(-100,1.05,toe*.96,heel*.98),(-46,.86,toe*.42,heel*.76),(high,.74,w*.8,-w*.8)]
    with core(): hull(m,[ring(*r) for k,r in enumerate(rows) if k!=1 or not crowd],'Sabaton')
    for x in (-w*.62,w*.62): horn(claw,[(x,-96,toe*.52),(x*1.1,-104,toe*.92),(x*1.05,-128,toe*1.18)],[w*.26,w*.22,2],4,'Toe claw')

def greave(m,edge,calf=48,spike=120,low=-440):
    """A keeled shin plate with a spike over the knee. In the frame of the lower leg."""
    c=calf
    prow(m,[(low,c*.8,c*.9,-c*.7),(low*.55,c*1.12,c*1.5,-c*.5),(-40,c*1.1,c*1.56,-c*.3),(34,c*.9,c*1.5,0),(34+spike,c*.12,c*1.08,c*.7)],'Greave')
    if edge and not crowd: blade(edge,[(0,low+16,c*.94),(0,low*.55,c*1.54),(0,-30,c*1.62),(0,30+spike*.7,c*1.3)],[10,17,19,6],12,(1,0,0),'Keel')

def cuisse(m,thigh=78,turn=.25):
    """A thigh plate that ends in a point. In the frame of the upper leg."""
    t=thigh
    shell(m,[(-350,t*.72,t*.86,5,6,turn-.2,turn+.25),(-230,t*1.02,t*1.12,3,4,turn-.8,turn+1.0),(-90,t*1.16,t*1.28,0,2,turn-1.05,turn+1.35),(24,t*1.08,t*1.2,-4,0,turn-.8,turn+1.4)],0,1,5,15,name='Cuisse')

def rags(m,rows,t=8):
    """Burnt or torn strips. rows: (angle, length, width, paint or None). They hang from the belt and end in points."""
    for a,l,w,own in rows:
        s,c=sin(a),cos(a)
        blade(own or m,[(100*s,1146,78*c-4),(146*s,1140-l*.36,120*c-10),(178*s,1140-l*.7,152*c-20),(196*s+w*.2*c,1140-l,174*c-30-w*.2*s)],[w*.7,w,w*.72,w*.06],t,(c,0,-s),'Rag')
