"""Sector III: figures of stacked glass. Run blender -b -t 6 -P scripts/blender/figures_panes.py, then figure_bake.py the
same way, then node scripts/forge-figures.mjs --skin gallery_usher.

Every body is a figure cut into a few thick upright panes, one behind the other, like the slices of a scan. The gaps are
wider than two panes, so that the floor shows between them from the play camera, and each pane is shifted sideways by
another amount, like a picture that slipped in strips. Nobody is inside. The glass is opaque: no sorting, and a gap is a
real gap. The faces are smooth and black; each pane broke in one or two places, like a shell, and only the breaks are
pale or give light. The panes follow the body one after the other (`late`), so that a turn runs through it.
"""
from pathlib import Path
import random
exec(Path(__file__).with_name('figures.py').read_text())

# Values of the Zone palettes of Sector III (zonePalettes.ts) or shades of one. Roughness .135 without metal takes the lamps.
black=paint('Black pane','2c2836',.135,0)
dusk=paint('Violet pane','322e44',.135,0)
smoked=paint('Smoked pane','25212d',.48,0)
blank=paint('Blank pane','17151d',.62,0)
edge=paint('Broken edge','cfcbdc',.4,0)
wire=paint('Pane wire','222227',.6,.2)
violet=paint('Violet fracture','7f62ab',.3,0,1)
bright=paint('Face fracture','ae88e8',.3,0,1)  # the violet of the others, twice as bright
RIM={'g':edge,'v':violet,'w':bright}

def corners(outline):
    """Corners (x, y, kind of the edge that starts here). A corner may bring a break for its edge: a kind of `g` pale, `v`
    lit or `w` lit brightly makes the whole edge broken; `bg`, `bv`, `bw` with (place 0 to 1, half length, depth) bite a shell out."""
    out=[]
    for a,b in zip(outline,outline[1:]+outline[:1]):
        kind=a[2] if len(a)>2 else ''
        if len(kind)<2: out.append((a[0],a[1],kind,1)); continue
        out.append((a[0],a[1],'',1))
        if crowd and kind=='bg': continue
        p,d=Vector(a[:2]),Vector((b[0]-a[0],b[1]-a[1])); u=d.normalized(); inward=Vector((-u.y,u.x))
        t,r,deep=a[3:]
        n=2 if crowd else 9
        dice=random.Random(int(a[0]*7+a[1]*3+r))
        for k in range(n+1):
            # Steep on one side, running out on the other; the rim is widest where the blow went deepest.
            c=-1+2*k/n+(0 if crowd or k in (0,n) else dice.uniform(-.07,.07)); w=max(0,1-abs(c+.22*(1-c*c))**2.2); chip=1 if crowd else dice.uniform(.62,1.25); h=deep*w*chip
            q=p+u*(t*d.length+c*r)+inward*h
            lit=crowd or 1<=k<=6
            out.append((q.x,q.y,'' if k==n else kind[1] if lit else 'g',.12+1.4*w*(1 if crowd else dice.uniform(.6,1.3))))
    return out

def pane(m,outline,z,t=34,yaw=0,lean=0,rim=30,slope=11):
    """One upright pane, its middle at depth z. `outline` runs anticlockwise as seen from the front. A broken edge slopes
    `rim` wide on both faces, so that it shows from the front, from behind and from above."""
    assert sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(outline,outline[1:]+outline[:1]))>0,('clockwise',outline)
    p=corners(outline); n=len(p)
    normals=[]
    for a,b in zip(p,p[1:]+p[:1]):
        d=Vector((b[0]-a[0],b[1]-a[1])).normalized(); normals.append(Vector((-d.y,d.x)))
    middle=Vector(((min(q[0] for q in p)+max(q[0] for q in p))/2,(min(q[1] for q in p)+max(q[1] for q in p))/2,0))
    turn=Matrix.Rotation(yaw*pi/180,3,'Y')@Matrix.Rotation(lean*pi/180,3,'X')
    v=[]
    def corner(x,y,depth):
        v.append(tuple(turn@(Vector((x,y,depth))-middle)+middle+Vector((0,0,z)))); return len(v)-1
    rows=[]
    for k,q in enumerate(p):
        if not (q[2] or p[k-1][2]):
            f,b=corner(q[0],q[1],t/2),corner(q[0],q[1],-t/2); rows.append((f,f,b,b)); continue
        u,w=normals[k-1],normals[k]
        # At the end of a break the rim runs out along the whole edge.
        s=(u+w).normalized() if (u+w).length>.1 else w
        s=s*(rim*q[3]/max(s.dot(w),.6))
        rows.append((corner(q[0]+s.x,q[1]+s.y,t/2),corner(q[0],q[1],t/2-slope),corner(q[0],q[1],slope-t/2),corner(q[0]+s.x,q[1]+s.y,-t/2)))
    faces={'':[tuple(r[0] for r in rows),tuple(r[3] for r in reversed(rows))]}
    for k in range(n):
        a,b=rows[k],rows[(k+1)%n]
        for i in range(3):
            f=[]
            for c in (a[i+1],b[i+1],b[i],a[i]):
                if c not in f: f.append(c)
            if len(f)>2: faces.setdefault(p[k][2],[]).append(tuple(f))
    for kind,some in faces.items():
        used=sorted({i for f in some for i in f}); no={i:k for k,i in enumerate(used)}
        with core(): part('Pane',RIM.get(kind,m),(0,0,0),[v[i] for i in used],[tuple(no[i] for i in f) for f in some],0,False)
        if not kind:
            turned=frame.to_3x3()@turn
            half=(max(q[0] for q in p)-min(q[0] for q in p))/2
            body['pieces'][-1][0]['bow']=[*(turned@Vector((0,0,1))),*(turned@Vector((1,0,0))),*((frame@(middle+Vector((0,0,z))))*.001),half*.001]

def bone(a,b,r=11):
    if crowd and r<12: return
    with core(): hose(wire,[Vector(a),Vector(b)],r,3 if crowd else 6)

def usher(key):
    """Tall and narrow, a doorkeeper of glass, as wide as a mantle by the panes that slipped out of it. The pane that should
    carry the face is missing: its frame is left, lit along the break, and behind it stands a blank one. The right forearm
    runs out into one long blade."""
    figure(key)
    on('chest')
    bone((0,1240,-50),(0,1800,-40),14)
    # Strips of one picture: long, upright, cut off aslant, none in line with the next.
    with late('stiff',.02): pane(black,[(-250,1834),(-262,1470),(-196,1290,'g'),(-70,1210),(-22,1330,'bg',.42,120,48),(-8,1812,'g')],128,34,-6,2)
    with late('stiff',.3): pane(dusk,[(-96,1866),(-104,1260),(40,1090,'g'),(168,1180),(232,1420,'bg',.42,110,44),(248,1822)],8,36,5,0)
    with late('stiff',.55): pane(black,[(-214,1880),(-226,1330,'g'),(-60,1160),(74,1240),(88,1860,'bg',.5,70,40)],-112,34,-5,0)
    # The slab behind the shoulder stands as high as the head.
    with late('stiff',.8): pane(dusk,[(150,1990),(138,1440,'g'),(250,1240),(336,1400,'bv',.44,215,52),(352,2090,'g')],-232,34,9,-4)
    # One side of the mantle: a single long pane from the shoulder to the knee.
    with late('soft',(.12,.8),1800,640): pane(black,[(-380,1800),(-392,900,'g'),(-300,600,'g'),(-190,760,'bv',.42,230,54),(-168,1600),(-180,1850)],-214,32,-10,-4)
    on('hips')
    bone((0,960,-40),(0,1290,-46),14)
    with late('stiff',.1): pane(dusk,[(-30,1236),(-38,900),(60,600,'g'),(150,760,'bg',.5,90,38),(172,1190)],126,34,-7,2)
    with late('stiff',.3): pane(black,[(-196,1230),(-204,960,'g'),(-90,800),(14,880),(26,1240)],6,34,5,0)
    with late('soft',(.1,.6),1200,420): pane(black,[(70,1230),(62,680,'g'),(180,400),(262,560,'bg',.4,110,42),(276,1200)],-112,32,-9,-3)
    with late('soft',(.12,.8),1180,250): pane(dusk,[(-130,1210),(-138,520,'g'),(-20,230),(74,420,'bg',.36,130,42),(92,1190)],-226,32,7,-5)
    on('head')
    bone((0,1740,-46),(0,1920,-50),13)
    pane(black,[(-98,1884),(-46,1816),(50,1814),(104,1884,'g'),(98,1946,'g'),(10,1902,'g'),(-46,1936,'w'),(-40,2020,'w'),(-50,2150,'g'),(-30,2180,'g'),(-92,2222),(-106,2030)],112,32,-4,3,34)
    with late('stiff',.2): pane(blank,[(-72,1890),(-20,1836),(66,1836),(118,1900),(126,2040),(112,2160,'g'),(-66,2204),(-80,2030)],2,32,4,0,24)
    with late('stiff',.42): pane(dusk,[(-136,1960),(-90,1850),(10,1840),(58,1910),(70,2080),(40,2180,'bg',.5,50,34),(-112,2234)],-112,32,-6,-3,24)
    for side in (1,-1):
        on('upperarm',side)
        bone((0,10,0),(0,-330,-6),11)
        a=[(-54,-40),(-60,-230),(-14,-350),(50,-300),(74,-90),(84,66,'g'),(20,120),(-30,90)] if not crowd else [(-58,-60),(-14,-350),(70,-200),(70,100)]
        pane(dusk if side>0 else black,a,54,28,-6*side)
        with late('arm',.0): pane(black if side>0 else dusk,[(q[0]+18,q[1]-28,*q[2:]) for q in a],-54,28,6*side)
    on('lowerarm',1)
    bone((0,10,0),(0,-300,0),10)
    f=[(-48,-40),(-46,-210),(-8,-336),(44,-250),(62,-60),(30,70),(-24,60)] if not crowd else [(-48,-40),(-8,-336),(58,-150),(30,70)]
    pane(black,f,50,28,8)
    with late('arm',.3): pane(dusk,[(q[0]-14,q[1]-20) for q in f],-50,28,-6)
    # A hand of three slivers.
    for x,l,z in ((10,300,52),(-6,340,-4),(-20,250,-60))[:1 if crowd else 3]:
        with late('arm',(.1,.4),-300,-640): pane(black,[(x-24,-290),(x-20,-300-l*.6,'g'),(x,-300-l),(x+26,-300-l*.45),(x+24,-290)] if not crowd else [(x-24,-290),(x,-300-l),(x+24,-290)],z,20,0,0,14,6)
    on('lowerarm',-1)
    bone((0,10,0),(0,-300,0),10)
    pane(black,[(-60,60),(-76,-240),(-50,-640,'g'),(0,-940),(56,-640,'bv',.42,180,36),(84,-160),(64,110),(0,150)],32,30,-6,0,26)
    with late('arm',.35): pane(dusk,[(-84,30),(-92,-200),(-40,-600),(40,-300),(58,-60),(20,170,'g')],-70,30,8)
    for side in (1,-1):
        on('upperleg',side)
        bone((0,0,0),(0,-480,-4),12)
        b=[(-70,-50),(-62,-300),(-22,-486),(42,-456),(74,-240),(86,-20),(24,40)] if not crowd else [(-70,-50),(-22,-486),(60,-420),(86,-10)]
        pane(black if side>0 else dusk,b,58,30,-6*side)
        pane(smoked,[(q[0]-16,q[1]-24) for q in b],-56,30,6*side)
        on('lowerleg',side)
        bone((0,10,-4),(0,-440,-10),10)
        c=[(-52,-40),(-42,-290),(-14,-446),(26,-436),(52,-210),(62,10,'g'),(8,104)] if not crowd else [(-52,-40),(-14,-446),(40,-400),(50,70)]
        pane(dusk if side>0 else black,c,52,28,6*side)
        pane(smoked,[(q[0]+14,q[1]-26) for q in c],-54,28,-6*side)
        on('foot',side)
        if crowd:
            # From afar the slices close up to one wedge.
            with core(): part('Foot',black,(0,0,0),[(x*w,y,z) for z,w,h in ((172,26,44),(-48,38,116)) for x,y in ((-1,-135),(1,-135),(.7,-135+h),(-.7,-135+h))],skin(4,2))
            continue
        for z,h,w,m in ((158,48,34,black),(58,94,46,dusk),(-42,124,38,black)): pane(m,[(-w,-135),(w,-135),(w*.92,-135+h*.7),(w*.3,-135+h),(-w*.8,-135+h*.9)],z,30)
        with core(): part('Sole',wire,(0,0,0),[(x,y,z) for z,w in ((166,22),(-56,30)) for x,y in ((-w,-135),(w,-135),(w,-113),(-w,-113))],skin(4,2))

if __name__=='__main__': publish(dict(gallery_usher=usher))
