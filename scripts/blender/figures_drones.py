"""The machines that fly, one lead shape each, in the baked finish of the sculpted family.
Run blender -b -t 6 -P scripts/blender/figures_drones.py, then figure_bake.py the same way, then node scripts/forge-figures.mjs --skin
sodium_arc_drone prism_caster synaptic_weaver astrolabe_arbiter. One body only: add -- prism_caster to both Blender commands.
The drone of Sector I shares its skull with the soldiers there and is in figures_noir.py.

arc drone  a crooked open fork, torn out of a switchyard and drowned at its root in black glass
prism      a pillar of black glass that snapped; its upper half slid aside and never fell
weaver     a cage of ribs torn open: long flat blades to one side, stumps to the other, a cracked kernel inside
arbiter    a girder rammed through a body, which carries it askew
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())
exec(Path(__file__).with_name('figures_limbs.py').read_text())
exec(Path(__file__).with_name('figures_blades.py').read_text())
exec(Path(__file__).with_name('figures_warden.py').read_text())

# Every paint is a value of the Zone palettes of its Sector (zonePalettes.ts) or a shade of one. Polished parts have a twin
# for the crowd version, which has no map that breaks the streak and is only a little smoother than its neighbours.
def gloss(name,colour,rough=.14,metal=0): return paint(name,colour,rough,metal),paint(name+' far',colour,.32,metal*.7)
def shine(pair): return pair[1 if crowd else 0]

# Sector II.
tar=paint('Soot rubber','2a2623',.82,.02)
corroded=paint('Corroded plate','6e5444',.66,.25)
verdigris=paint('Verdigris shell','6c7873',.5,.15)
patina=paint('Pale patina','a09a8d',.55,.1)
fused=paint('Fused iron','6b6259',.44,.75)
ground=paint('Ground steel','a39d90',.34,.85)
melt=paint('Glassy slag','6f747a',.13,.85)
sodium=paint('Sodium seam','d69a50',.3,0,1)
# Sector III.
rubber=paint('Rubber','1f1c26',.84,.02)
lacquer=paint('Black lacquer','35303f',.42,.2)
slate=paint('Violet slate','7b768d',.55,.25)
nickel=paint('Bare nickel','9c95ab',.34,.85)
pane=paint('Ground glass','b4b6bc',.42,.1)
obsidian=gloss('Polished obsidian','4b4559')
violet=paint('Violet seam','7f62ab',.3,0,1)
# Sector V.
winding=paint('Ink rubber','2c2f34',.8,.02)
blueslate=paint('Blue slate plate','4d596d',.5,.3)
iron=paint('Dull iron','4c5055',.46,.72)
steel=paint('Raw steel','9fb0c6',.3,.82)
ceramic=paint('Bare ceramic','aeb6bf',.6,.02)
bone=paint('Ash steel','7f8a98',.5,.1)
sinew=paint('Tensile sinew','a6a8b0',.34,.02)
skull=gloss('Polished ceramic','aeb6bf')
deep=gloss('Polished slate','525f74')
amber=paint('Amber lamp','9d7844',.3,0,1)
cerulean=paint('Cerulean lamp','3f9097',.3,0,1)

def girder(m,points,w,h,up=(0,0,1),web=.24,lip=.2,name='Girder'):
    """A rolled beam along a line: two flanges and a web. `h` runs along `up`, `w` across it. Far away it is a bar."""
    p=list(map(Vector,points))
    up=Vector(up)
    a,b,c,d=w/2,h/2,w*web/2,h*(.5-lip)
    ring=((-a,b),(a,b),(a,-b),(-a,-b)) if crowd else ((-a,b),(a,b),(a,d),(c,d*.9),(c,-d*.9),(a,-d),(a,-b),(-a,-b),(-a,-d),(-c,-d*.9),(-c,d*.9),(-a,d))
    v=[]
    for k,q in enumerate(p):
        along=(p[min(k+1,len(p)-1)]-p[max(0,k-1)]).normalized()
        s=(up-along*up.dot(along)).normalized()
        v+=[tuple(q+along.cross(s)*x+s*y) for x,y in ring]
    part(name,m,(0,0,0),v,skin(len(ring),len(p)))

def stack(at,axis,count,r,step,dark,pale,odd=2):
    """Insulators in a row, scorched; one of them kept its glaze and one lost half its rim."""
    at,axis=Vector(at),Vector(axis).normalized()
    with core(): rod(dark,at-axis*step*.4,at+axis*step*(count+.2),r*.42,r*.36,7)
    for i in range(count):
        q=r*(.74 if i==count-2 else 1-.05*i)
        with core() if i%2==0 else fine(): lathe(pale if i==odd else dark,at+axis*step*i,axis,[(0,q*.5),(step*.16,q),(step*.38,q*.98),(step*.62,q*.5)],10,'Insulator')

def frayed(m,core_m,points,r,n=4):
    """A cable torn off: two bright strands stand out of its end."""
    with core(): cable(m,points,r,n,2)
    a,b=Vector(points[-2]),Vector(points[-1])
    d=(b-a).normalized()
    with fine():
        for k in (-1,1): rod(core_m,b-d*6,b+d*r*3+Vector((k*r,0,r*.4)),r*.34,r*.1,4)

def arc_drone(key):
    """Millimetres of the world, the floor at 0. The arc is the only light."""
    global frame
    figure(key,True)
    on_node('body',(0,1330,0),stiff=True)
    level=frame
    # Two bare rails that no longer run side by side: a long one that leans away, a short one that was kinked and sheared off. Neither may droop: a fold with something under it looks like a head.
    with core():
        girder(fused,[(90,-330,-80),(30,-60,-60),(-90,260,-50),(-170,520,-40),(-390,730,-10)],112,136)
        girder(corroded,[(180,-310,-70),(290,-40,-50),(470,120,-30),(560,330,10),(530,560,60)],104,124)
    # Their ends were sheared off: raw steel, no two splinters alike.
    with core():
        blade(ground,[(-350,730,-30),(-460,764,10),(-590,740,60)],[90,60,3],30,(0,1,.3),'Raw end')
        blade(fused,[(-300,680,-10),(-390,810,0),(-404,910,-30)],[70,54,3],26,(1,.4,0),'Raw end')
        blade(ground,[(500,540,60),(470,650,80),(400,730,110)],[96,62,3],30,(.6,.8,0),'Raw end')
    # The root is drowned in black glass that ran down and froze in drops.
    with core(): pour(melt,[[(84,-330,-80,112),(128,-190,-60,150),(180,-60,-50,108),(262,0,-40,70),(360,60,-30,44),(440,110,-24,24)],[(60,-210,-30,130),(20,-10,-30,84),(-36,130,-10,44)],[(70,-390,-70,74),(56,-520,-60,38),(62,-620,-50,14)],[(168,-370,-50,62),(196,-470,-40,20)],[(-40,-230,40,80),(-110,-180,90,64)]],330,'Black glass')
    # A block with a dead lens, off to one side. It hangs askew and looks down.
    frame=level@Matrix.Translation((-176,-214,150))@Matrix.Rotation(-.3,4,'Y')@Matrix.Rotation(.26,4,'Z')@Matrix.Rotation(.22,4,'X')
    with core():
        loft(tar,[(-118,86,96,0,0),(-60,112,128,0,0),(70,112,128,0,0),(118,84,96,0,-8)],8,box=.5,name='Lens block')
        shard(patina,[(-120,-30,136),(-118,112,120),(20,138,122),(122,104,124),(118,60,140),(30,84,146),(-66,64,146)],(0,.15,1),30,8,'Brow plate')
        shard(verdigris,[(124,96,110),(130,-70,96),(126,-112,-40),(126,60,-110),(122,122,-20)],(1,0,0),18,10,'Side plate')
        blade(patina,[(-118,-40,132),(-60,-112,142),(60,-122,134)],[56,50,14],28,(0,1,0),'Cheek')
    lens(fused,tar,(8,-14,112),(0,-.06,1),74,42,14)
    with fine():
        blade(ground,[(-40,20,166),(10,-10,170),(52,-58,164)],[3,7,3],5,(0,1,0),'Crack')
    # The back of its housing is gone; black glass got in there.
    with core():
        shard(fused,[(-110,122,60),(60,130,70),(90,124,-60),(10,122,-150),(-60,124,-90),(-120,120,-120)],(0,1,0),20,12,'Torn lid')
        blade(fused,[(-128,60,40),(-150,90,-90),(-130,150,-210)],[120,90,4],20,(0,1,0),'Torn wall')
    frame=level
    # Scorched insulators: one stack around the long rail, one broken bushing out of the glass.
    d=Vector((-120,320,10)).normalized()
    stack((4,10,-58),d,4,122,58,tar,patina,2)
    stack((190,-170,-130),(.62,.28,-.72),4,92,52,tar,patina,1)
    with core(): rod(ground,(330,-106,-292),(400,-74,-374),17,5,6)
    # What is left of the yoke that once held the rails apart.
    with core(): blade(corroded,[(-40,170,-20),(50,196,-60),(150,170,-70)],[90,74,6],36,(0,1,0),'Yoke')
    with fine():
        for y in (-10,70): lathe(ground,(330+y*1.1,y+40,38),(0,0,1),[(0,18),(18,18),(18,10)],6,'Bolt')
        for i in range(5): blade(fused,[(-60-i*17,210+i*50,66+i*5),(-98-i*17,220+i*50,84+i*5)],[22,4],14,(0,1,0),'Notch')
    bared(tar,[(330,16,34),(420,96,40),(440,150,44),(360,90,38)],(-.2,-.1,1),6)
    # The arc: it leaves the long rail, tears twice and reaches the kink of the short one.
    ember(sodium,[(-116,480,34),(-30,530,40),(20,440,50),(120,500,44),(190,404,54),(290,470,50),(350,400,44),(500,440,56)],((0,.30),(.36,.66),(.74,1)),24)
    ember(sodium,[(-30,170,26),(-80,310,28),(-112,440,32)],((.0,.3),(.44,.52)),15)
    # Cables from the block over the glass.
    loom(tar,fused,[(-150,-110,40),(-130,60,-60),(-10,60,-130),(90,-120,-190)],3,17,(12,14,-8))
    loom(tar,fused,[(-130,-330,120),(-40,-430,60),(80,-380,20)],2,15,(6,-16,6))
    # A string of insulators still hangs from the kink, with a torn plate at its end.
    on_node('string',(486,1400,-30),.4,dict(type='swing',axis=[1,0,0],speed=1.35,amplitude=.13))
    pin(ground,0,0,0,24,70,'x',7,'Hinge')
    stack((0,-60,0),(0,-1,0),4,74,56,tar,patina,1)
    with core(): shard(corroded,[(-70,-290,0),(64,-300,10),(84,-400,6),(20,-520,-4),(-16,-430,0),(-80,-420,4)],(0,0,1),18,8,'Torn plate')
    for i,(x,z,l,r) in enumerate(((60,-70,560,22),(150,-10,380,18),(-120,110,460,16))):
        on_node(f'line{i+1}',(x,980 if i<2 else 1010,z),i*1.9,dict(type='swing',axis=[1,0,0],speed=round(1.15+.24*i,2),amplitude=.14))
        frayed(tar if i!=1 else fused,ground,[(0,60,0),(16,-l*.3,16),(-14,-l*.66,28),(10,-l,-12)],r)
        if i==0:
            with core(): lathe(corroded,(4,-l*.46,20),(0,-1,0),[(0,r*1.2),(8,r*2),(46,r*2),(54,r*1.2)],8,'Sleeve')

def pillar(m,rows,cut=.2,name='Pillar'):
    """Three sides with blunt corners. rows: (y, radius, x, z, turn, how far the ring slopes along x, along z)."""
    v=[]
    for y,r,x,z,turn,kx,kz in rows:
        for j in range(3):
            for e in (-cut,cut):
                a=turn+2*pi*j/3+e
                q=r*(1 if cut<.3 else .92)
                v.append((x+q*sin(a),y+kx*q*sin(a)+kz*q*cos(a),z+q*cos(a)))
    part(name,m,(0,0,0),v,skin(6,len(rows)))

def prism(key):
    """The corner with the light looks forward."""
    global frame
    figure(key,True)
    on_node('body',(0,1190,0),stiff=True)
    level=frame
    # The lower half: a long wedge that ends in nothing.
    low=[(-880,8,30,20,.5,0,0),(-600,72,20,8,.42,0,0),(-220,146,6,0,.3,0,0),(-70,168,0,0,.24,.55,-.2)]
    with core(): pillar(lacquer,low,.2,'Lower half')
    # The upper half slid aside, turned a little and tips over.
    tilt=level@Matrix.Translation((146,40,-40))@Matrix.Rotation(-.27,4,'Z')@Matrix.Rotation(.04,4,'X')
    high=[(0,172,0,0,.02,.60,.2),(260,182,0,0,-.03,.1,0),(520,168,0,0,-.06,.2,.1),(730,140,-10,0,-.08,1.25,.4)]
    frame=tilt
    with core(): pillar(shine(obsidian),high,.2,'Upper half')
    # The glass came off in layers: panes that stand away from two faces, each broken differently.
    def on_face(m,j,turn,r,outline,off,name='Pane',t=20,rise=6):
        a=turn+2*pi*j/3+pi/3
        n=Vector((sin(a),0,cos(a))); s=Vector((cos(a),0,-sin(a)))
        shard(m,[n*(r*.5+off)+s*(u*.8)+Vector((0,y*1.12,0)) for u,y in outline],n,t,rise,name)
    with core():
        on_face(slate,0,-.03,182,[(-150,90),(-60,30),(70,110),(150,60),(168,420),(90,560),(20,500),(-60,640),(-150,520)],26)
        on_face(slate,1,-.03,182,[(-130,300),(-20,220),(130,260),(150,560),(40,690),(-90,600)],24)
        on_face(pane,2,-.03,182,[(-120,120),(-40,60),(30,170),(-20,330),(60,470),(-60,600),(-140,430)],24,'Pale pane')
    with fine():
        on_face(nickel,0,-.03,182,[(40,430),(150,300),(160,410),(90,540)],48,'Second layer',10,4)
        for i in range(5): on_face(nickel,1,-.03,182,[(-90,330+i*34),(60,322+i*34),(60,334+i*34),(-90,342+i*34)],40,'Groove',8,2)
    # Bright cut edges, as far as they still are whole.
    def edge(m,rows,j,parts,w,out=4):
        q=[Vector((x+(r+out)*sin(turn+2*pi*j/3),y+kx*r*sin(turn+2*pi*j/3)+kz*r*cos(turn+2*pi*j/3),z+(r+out)*cos(turn+2*pi*j/3))) for y,r,x,z,turn,kx,kz in rows]
        for a,b in parts:
            k=lambda t:q[min(int(t),len(q)-2)].lerp(q[min(int(t),len(q)-2)+1],t-min(int(t),len(q)-2))
            blade(m,[k(a),k((a+b)/2),k(b)],[w*.3,w,w*.4],w*.7,(q[0].z-q[1].z+.3,0,1),'Cut edge')
    with core():
        edge(pane,high,0,((.1,1.2),(1.5,2.95)),30)
        edge(pane,high,1,((.0,1.9),),26)
    with fine(): edge(nickel,high,2,((.6,2.6),),22)
    # The crown broke too.
    with core():
        blade(slate,[(50,700,-20),(84,880,-30),(100,960,-20)],[96,60,3],34,(1,0,.4),'Crown splinter')
        blade(pane,[(-10,640,60),(10,780,76),(0,840,80)],[70,44,3],24,(1,0,-.3),'Crown splinter')
    frame=level
    with core():
        on_face(slate,2,.3,140,[(-120,-90),(-140,-260),(-60,-520),(20,-640),(40,-360),(110,-240),(60,-60),(-20,-130)],24)
        on_face(slate,0,.3,140,[(-100,-60),(-60,-420),(10,-560),(70,-300),(130,-100),(20,-160)],22)
        edge(pane,low,0,((.2,1.5),(1.8,2.9)),28)
    with fine(): edge(nickel,low,1,((.7,2.7),),22)
    # Splinters stand up out of the break, and the halves hang on what ran through the pillar.
    for x,z,h,w,m in ((-150,60,170,74,pane),(-96,-90,120,60,slate),(60,150,96,52,slate),(-176,-10,90,50,nickel)):
        with core() if h>100 else fine(): blade(m,[(x,-110,z),(x*1.06,-10,z*1.04),(x*1.12,h-60,z*1.1)],[w,w*.8,3],24,(z,0,-x),'Splinter')
    with core(): lathe(rubber,(20,-90,-10),(.45,1,0),[(0,84),(60,96),(150,92),(220,70)],9,'Works')
    loom(rubber,nickel,[(-60,-130,50),(-90,10,110),(20,150,90)],3,17,(26,0,-14))
    loom(rubber,nickel,[(-120,-150,-60),(-170,20,-70),(-10,170,-80)],3,16,(12,0,-22))
    # Three dead lenses crowd in the gap; the light is a crack beside them.
    with core(): loft(rubber,[(-80,54,54,6,92),(0,70,64,4,100),(80,54,50,20,92)],8,box=.7,name='Socket')
    for x,y,r in ((44,-24,40),(-32,34,30),(52,52,20)):
        with core() if r>25 else fine(): lathe(nickel,(x,y,150),(x*.003,0,1),[(-20,r*.9),(12,r),(20,r*.9),(20,r*.66),(2,r*.5)],10,'Dead lens')
    slot(violet,(-30,-44,172),(-6,-2,176),17,30)
    ember(violet,[tuple(Vector((q[2]+(q[1]+16)*sin(q[4]),q[0]+q[6]*q[1],q[3]+(q[1]+16)*cos(q[4])))) for q in low],((.30,.56),(.62,.68),(.80,.97)),17)
    frame=tilt
    ember(violet,[((r+14)*sin(t+2*pi*2/3)+x,y,(r+14)*cos(t+2*pi*2/3)+z) for y,r,x,z,t,_,_ in high],((.08,.40),(.62,.86)),16)
    # Two slices came loose and keep their distance.
    for name,at,yaw,out,m,speed in (('slice1',(-290,1330,60),-.35,[(-10,-440),(44,-250),(60,120),(20,430),(-34,250),(-56,-60)],pane,.8),('slice2',(300,880,60),.5,[(0,-330),(34,-130),(44,110),(-6,290),(-40,80)],slate,1.1)):
        on_node(name,at,yaw,dict(type='slide',axis=[.28,.96,0],speed=speed,amplitude=.03),stiff=True)
        with core(): shard(m,[(x,y,0) for x,y in out],(0,0,1),24,10,'Slice')
        with fine(): shard(nickel,[(x*.6,y*.6,16) for x,y in out],(0,0,1),8,3,'Slice layer')
    for i,(x,z,l) in enumerate(((-120,-60,520),(-60,90,360))):
        on_node(f'line{i+1}',(x,1080,z),i*2.2,dict(type='swing',axis=[1,0,0],speed=round(1.2+.3*i,2),amplitude=.13))
        frayed(rubber,nickel,[(0,50,0),(-60,-l*.3,-20),(-50,-l*.66,14),(-70,-l,-8)],17)

def weaver(key):
    """A cage of ribs torn open along the spine. The blades of one side are whole and hold what they closed on. No tail and no legs: nothing of it is an animal."""
    global frame
    figure(key,True)
    on_node('body',(0,1330,0),stiff=True)
    # The spine is a stack of slabs that slipped, broken off at both ends.
    slabs=((520,-34,66,iron),(400,-6,80,blueslate),(270,22,92,iron),(130,30,96,blueslate),(-20,20,94,iron),(-170,-4,84,blueslate),(-310,-34,66,iron))
    with core(): cable(winding,[(-50,600,-110),(0,330,-120),(24,60,-120),(-10,-200,-120),(-60,-430,-110)],46,6)
    for i,(y,x,w,m) in enumerate(slabs):
        with core(): hull(m,[(y-52,w*.8,70,x,-116),(y-34,w,92,x,-116),(y+30,w*.96,88,x+6,-118),(y+50,w*.72,62,x+8,-118)],8,.6,'Vertebra')
        if i%2:
            with core(): blade(blueslate,[(x,y+30,-180),(x+16,y+20,-270-(i*37%4)*22),(x+20,y-46,-330-(i*37%4)*30)],[86,64,4],26,(0,1,0),'Spinous plate')
    # The ribs: broad flat blades, nearly parallel, bent forward at the end like a hand that is about to close.
    ribs=((450,590,30,110,170,ceramic),(205,880,40,170,200,shine(skull)),(-45,740,-10,200,190,ceramic),(-285,400,-40,90,160,bone))
    tips=[]
    for j,(y,reach,drop,fore,w,m) in enumerate(ribs):
        arc=[(-10,y,-120),(-reach*.45,y+24,-130),(-reach*.8,y+20+drop*.3,-120+fore*.35),(-reach,y+drop,-120+fore)]
        on_node(f'rib{j+1}',(0,1330,0),0,dict(type='swing',axis=[0,1,0],speed=round(.8+.17*j,2),amplitude=.05),stiff=True)
        with core(): blade(m,arc,[w*.62,w,w*.98,5 if j not in (0,3) else w*.72],56,(0,1,.12),'Rib')
        # A bare edge as far as it is whole, and a joint that shows where the blade begins.
        with core() if j in (1,2) else fine(): blade(ceramic,[Vector(arc[1])+Vector((-20,-w*.46,8)),Vector(arc[2])+Vector((0,-w*.47,8)),Vector(arc[2]).lerp(Vector(arc[3]),.6)+Vector((0,-w*.28,8))],[6,24,4],22,(0,1,0),'Bare edge')
        lathe(iron,(-70,y+4,-120),(-1,.16,0),[(0,w*.44),(16,w*.62),(56,w*.62),(72,w*.44)],9,'Rib joint')
        tips.append((Vector(arc[1]),Vector(arc[2]),Vector(arc[3])))
        if j in (0,3):
            # Broken off: the inner layers stand out of the stump.
            e=Vector(arc[3]); d=(e-Vector(arc[2])).normalized()
            with core(): blade(steel,[e-d*50+Vector((0,14,0)),e+d*70+Vector((0,26,0)),e+d*130+Vector((0,10,0))],[44,34,3],18,(0,1,0),'Raw end')
            with fine(): blade(iron,[e-d*40-Vector((0,20,0)),e+d*60-Vector((0,40,0))],[36,3],14,(0,1,0),'Raw end')
        else:
            with fine():
                for t in (.25,.5,.75): 
                    q=Vector(arc[1]).lerp(Vector(arc[2]),t)
                    blade(bone,[q+Vector((0,-w*.36,30)),q+Vector((0,w*.36,30))],[16,16],14,(1,0,0),'Rung')
    on_node('body',(0,1330,0),stiff=True)
    # Bare cords between the blades: two still taut, one torn.
    with core():
        tendon(sinew,tips[1][1],tips[2][1],8,(20,0,-30))
        tendon(sinew,tips[2][0],tips[3][1],8,(10,0,-30))
    # What they closed on hangs between them on bare cords: a dark kernel, cracked open in front.
    level=frame
    # It stays inside the cage: anything round that sticks out of the outline looks like a head.
    frame=level@Matrix.Translation((-490,-56,40))@Matrix.Diagonal((.66,.66,.66,1))
    c=Vector((236,190,-20))
    with core():
        hull(winding,[(-40,50,50,c.x-10,c.z),(40,112,112,c.x,c.z),(190,140,136,c.x,c.z),(330,112,108,c.x-6,c.z),(400,50,46,c.x-14,c.z)],10,name='Kernel')
        shell(shine(deep),[(-10,86,90,c.x,c.z,.25,3.0),(80,134,134,c.x,c.z,.16,3.05),(210,152,150,c.x,c.z,.24,3.1),(330,124,122,c.x,c.z,.12,3.0),(408,66,64,c.x-8,c.z,.3,2.9)],0,0,9,24,name='Cortex')
        shell(blueslate,[(90,136,136,c.x,c.z,-1.5,-.30),(210,154,152,c.x,c.z,-1.7,-.22),(320,128,126,c.x,c.z,-1.5,-.36)],0,0,6,22,name='Cortex')
    with fine():
        for i in range(5): cable(winding if i%2 else iron,[(c.x-50,70+i*56,c.z+112),(c.x-4,86+i*56,c.z+140-abs(i-2)*8),(c.x+44,68+i*56,c.z+120)],12,4,1)
    ember(amber,[(c.x-26,20,c.z+118),(c.x-2,140,c.z+146),(c.x-20,226,c.z+148),(c.x+2,326,c.z+122)],((.02,.36),(.44,.52),(.62,.97)),22)
    frame=level
    for a,b,w in (((-250,140,20),(-10,300,-40),(0,20,30)),((-260,0,20),(0,-120,-40),(0,-20,30)),((-400,150,40),tips[1][1],(0,20,30)),((-410,30,40),tips[2][1],(0,-20,30))):
        with core(): tendon(sinew,a,b,9,w)
    # On the other side the ribs broke off, each at another length.
    for y,l,m in ((410,250,blueslate),(190,390,blueslate),(-60,170,blueslate)):
        with core():
            blade(m,[(20,y,-120),(l*.55,y+26,-134),(l,y+14,-90)],[92,120,84],50,(0,1,.12),'Rib stump')
            blade(steel,[(l-30,y+34,-96),(l+66,y+50,-70),(l+120,y+36,-40)],[46,34,3],18,(0,1,0),'Raw end')
        with fine(): blade(iron,[(l-30,y-8,-92),(l+50,y-22,-66)],[40,3],16,(0,1,0),'Raw end')
        lathe(iron,(60,y+2,-122),(1,.1,0),[(0,44),(14,64),(50,64),(64,44)],9,'Rib joint')
    ember(amber,[tips[1][0]+Vector((0,94,4)),tips[1][1]+Vector((0,92,4))],((.0,.36),(.48,.56),(.7,.96)),14)
    # The top was sheared off at a slant; the plates that ran on from there are gone.
    with core():
        blade(steel,[(-60,560,-110),(-30,690,-130),(20,800,-150)],[110,90,3],40,(1,0,0),'Raw end')
        blade(blueslate,[(30,560,-90),(90,650,-90),(110,720,-80)],[80,60,3],34,(1,0,0),'Raw end')
        shard(blueslate,[(-90,540,-20),(80,560,-14),(104,300,-4),(40,130,4),(-60,210,4),(-104,360,-8)],(0,0,1),30,12,'Spine plate')
        shard(iron,[(-70,120,-8),(70,90,-6),(80,-160,-6),(-10,-300,-14),(-90,-120,-10)],(0,0,1),28,10,'Spine plate')
    # Its lower end was torn off.
    with core():
        blade(steel,[(-60,-340,-90),(-40,-470,-70),(-50,-570,-40)],[80,60,3],30,(1,0,0),'Raw end')
        blade(blueslate,[(-100,-330,-130),(-140,-450,-140),(-130,-520,-120)],[70,50,3],26,(1,0,0),'Raw end')
    for n,(x,y,z,l) in enumerate(((-10,960,-120,470),(60,1000,-120,300))):
        on_node(f'line{n+1}',(x,y,z),n*1.7,dict(type='swing',axis=[1,0,0],speed=round(1.1+.23*n,2),amplitude=.13))
        frayed(winding if n!=1 else iron,steel,[(0,40,0),(16,-l*.3,14),(-12,-l*.66,24),(8,-l,-12)],20-n*2)

def arbiter(key):
    """It cannot put the girder down. The body hangs on it at one end, the other end is breaking up."""
    global frame
    figure(key,True)
    body['joints'].clear()
    # The girder goes in below the left collar and comes out of the right shoulder blade. The play camera looks down at 50
    # degrees: anything flatter than that looks level from some side.
    skew=Matrix.Translation((0,1400,0))@Matrix.Translation((90,190,-40))@Matrix.Rotation(-.10,4,'Y')@Matrix.Rotation(-.98,4,'Z')
    on_node('line1',skew@Vector((-600,-120,0)),0,dict(type='swing',axis=[1,0,0],speed=1.3,amplitude=.13))
    frayed(winding,steel,[(0,40,0),(20,-160,16),(-10,-330,20),(14,-470,-10)],18)
    on_node('body',(0,1400,0),0,dict(type='slide',axis=[0,1,0],speed=1.1,amplitude=.035),stiff=True)
    level=frame
    frame=skew
    with core():
        girder(blueslate,[(-820,0,0),(-300,0,0),(160,0,0),(470,-10,0)],180,230,(0,1,0),.3,.18)
        # Plates riveted over the web, none as long as the next.
        shard(shine(deep),[(-790,76,102),(-330,84,102),(-300,-70,102),(-520,-88,102),(-600,-30,102),(-700,-84,102)],(0,0,1),24,10,'Web plate')
        shard(iron,[(200,80,100),(452,70,100),(400,-20,100),(470,-80,100),(190,-86,100)],(0,0,1),22,8,'Web plate')
        shard(iron,[(-700,80,-100),(-190,84,-100),(-240,-80,-100),(-640,-60,-100)],(0,0,-1),22,8,'Web plate')
        blade(steel,[(-760,134,0),(-420,146,0),(-150,132,0)],[60,150,40],24,(0,0,1),'Top plate')
        # Torn ends: long tongues of the flanges.
        blade(steel,[(-800,112,40),(-920,140,50),(-1010,110,70)],[120,80,3],30,(0,0,1),'Tongue')
        blade(blueslate,[(-800,-112,-20),(-900,-150,-10),(-950,-230,0)],[130,80,3],30,(0,0,1),'Tongue')
        blade(steel,[(440,100,-10),(560,120,10),(620,70,40)],[130,80,3],30,(0,0,1),'Tongue')
    with fine():
        for x in (-740,-640,-540,-440): lathe(steel,(x,46,112),(0,0,1),[(0,17),(12,17),(12,8)],6,'Rivet')
        for x in (260,360): lathe(steel,(x,40,110),(0,0,1),[(0,17),(12,17),(12,8)],6,'Rivet')
        for i in range(4): blade(iron,[(-770+i*40,-90,20),(-780+i*40,90,20)],[24,24],60,(1,0,0),'Stiffener')
    ember(cerulean,[(-800,-128,100),(-560,-130,104),(-300,-128,104)],((.03,.34),(.42,.47),(.60,.92)),17)
    ember(cerulean,[(220,126,98),(460,120,98)],((.1,.6),),14)
    # Where it broke through, the chest burst outwards.
    for a,l,m in ((.3,150,ceramic),(1.4,110,blueslate),(2.5,160,blueslate),(3.6,120,ceramic),(5.0,140,blueslate)):
        with core() if l>125 else fine(): blade(m,[(-150,120*sin(a)*1.05,110*cos(a)),(-215,(120+l*.6)*sin(a),(110+l*.6)*cos(a)),(-290,(120+l)*sin(a),(110+l*.8)*cos(a))],[90,64,3],22,(0,cos(a),-sin(a)),'Burst rim')
    frame=level
    # The body: a chest of open works, white cords for a belly, then only the spine.
    with core(): hull(winding,[(-230,50,48,0,-20),(-120,96,76,0,-16),(60,142,104,0,-20),(230,136,96,0,-30),(310,76,66,0,-34)],11,name='Core')
    cage(steel,[(-196,-150,112,100,-8),(-128,-78,136,120,-10),(-60,-8,152,128,-14)],16,.14,2.6,skip=((1,1),))
    with core():
        shell(blueslate,[(10,150,124,0,-12,.10,1.2),(130,178,132,0,-18,.06,1.5),(250,150,108,0,-26,.14,1.3),(300,100,80,0,-30,.3,1.0)],0,0,7,24,name='Breast')
        shell(iron,[(-10,150,122,0,-12,-1.3,-.16),(80,168,128,0,-16,-1.2,-.10),(150,160,120,0,-20,-.9,-.3)],0,0,5,20,name='Breast')
        shell(blueslate,[(-60,130,108,0,-20,2.2,4.1),(120,172,122,0,-26,2.0,4.3),(280,120,96,0,-34,2.3,4.0)],0,0,7,20,name='Back')
    for s in (-1,1):
        with core(): lathe(iron,(s*140,210,-20),(s,-.2,0),[(0,78),(46,84),(66,60),(50,40)],10,'Shoulder socket')
        loom(winding,steel,[(s*196,200,-10),(s*250,110,20),(s*240,-40,30)],3 if s>0 else 2,15,(s*10,-14,12))
    for x,b in ((-64,40),(-22,10),(26,-14),(66,-40)): tendon(sinew,(x,-190,30),(x*.2,-430,-20),11,(b*.3,0,30))
    for i in range(6):
        with core() if i%2==0 else fine(): lathe(iron if i%2 else steel,(0,-240-i*66,-50+i*8),(0,-1,.1),[(0,40-i*3),(12,58-i*4),(34,58-i*4),(46,38-i*3)],8,'Vertebra')
        with core() if i%3==0 else fine(): blade(blueslate,[(0,-256-i*66,-84+i*8),(0,-280-i*66,-190+i*18)],[44,3],18,(0,1,0),'Thorn')
    with core():
        blade(steel,[(0,-620,-6),(4,-800,10),(0,-1080,60)],[76,84,3],46,(1,0,0),'Spike')
        blade(blueslate,[(44,-560,0),(84,-700,10),(70,-880,40)],[50,42,3],24,(1,0,0),'Spike')
    # The head was pushed forward and down by the girder. A smooth skull, half of it under a plate, no mouth.
    frame=level@Matrix.Translation((-60,400,90))@Matrix.Rotation(.16,4,'Z')@Matrix.Rotation(.30,4,'X')
    with core():
        rod(winding,(20,-150,-90),(0,-40,-20),62,58,8)
        hull(winding,[(-130,44,56,0,50),(-60,74,98,0,34),(20,92,126,0,18),(90,86,118,0,4)],10,.95,'Skull')
        hull(shine(skull),[(36,102,140,0,18,34,-12),(86,108,150,0,8,14,0),(140,96,136,0,-6),(180,66,98,0,-22),(200,26,46,0,-34)],14,.95,'Dome')
        shell(blueslate,[(-110,62,84,0,44,.06,1.5),(-30,98,128,0,28,.02,1.9),(60,112,148,0,14,.05,2.1),(130,106,142,0,0,.2,2.0),(180,76,106,0,-20,.5,1.8)],0,0,7,20,name='Half plate')
        blade(ceramic,[(-10,60,166),(-14,0,188),(-10,-70,160),(-6,-130,116)],[24,34,40,10],28,(1,0,0),'Nose')
        blade(ceramic,[(-14,-34,164),(-70,-30,126),(-106,-6,40)],[34,54,40],22,(0,1,.2),'Cheekbone')
        blade(ceramic,[(-8,54,176),(-60,62,150),(-104,60,60)],[26,34,20],28,(0,1,-.3),'Brow')
    slot(cerulean,(-30,18,176),(-74,24,140),19,30)
    with fine():
        for i in range(4): blade(winding,[(-26-i*12,-120+i*6,128-i*12),(-30-i*14,-56+i*4,146-i*14)],[12,12],9,(1,0,0),'Vent')
        lathe(iron,(-96,10,-10),(-1,0,0),[(0,58),(18,56),(22,36),(6,26)],9,'Ear')
    loom(winding,steel,[(30,120,-110),(70,60,-190),(90,-90,-190),(60,-200,-110)],3,15,(18,0,8))
    # The far end comes apart. The pieces keep the line of the girder.
    for name,x,out,m,speed in (('drift1',-1000,[(-110,-60),(-20,-124),(120,-70),(70,60),(-30,40),(-70,110)],blueslate,.9),('drift2',-1130,[(-90,-10),(10,-64),(60,-10),(20,50)],steel,1.25)):
        on_node(name,skew@Vector((x,-50 if name=='drift1' else 60,30)),.3,dict(type='slide',axis=[-.557,.8305,0],speed=speed,amplitude=.035),stiff=True)
        with core(): shard(m,[(a,b,40) for a,b in out],(0,0,1),44,20,'Loose piece')
    on_node('line2',skew@Vector((400,-110,0)),0,dict(type='swing',axis=[1,0,0],speed=1.6,amplitude=.13))
    frayed(iron,steel,[(0,40,0),(-14,-110,16),(10,-250,10)],15)

publish(dict(sodium_arc_drone=arc_drone,prism_caster=prism,synaptic_weaver=weaver,astrolabe_arbiter=arbiter))
