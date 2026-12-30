"""Sector I: the three soldiers of the corroded blocks in the midnight finish of the sculpted family.
Run blender -b -t 6 -P scripts/blender/figures_noir.py, then figure_bake.py the same way, then
node scripts/forge-figures.mjs --skin noir_enforcer noir_heretic noir_runner. One body only: add -- noir_runner.

Shells, optics, cables and legs are the tools of figures_warden.py; the paints below give them their colour. All
three share a curved skull, a layered jaw and two clipped optics, of which only one still burns. Posture and equipment
tell them apart: the enforcer is a wall with one huge shoulder, the heretic hangs in a hood of its own cables, the
runner is cut away to its frame. Nobody is inside: hollows show works or darkness, never flesh and never teeth.
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())
exec(Path(__file__).with_name('figures_limbs.py').read_text())
exec(Path(__file__).with_name('figures_blades.py').read_text())

# Every paint is a value of the Zone palettes of Sector I (zonePalettes.ts) or a shade of one. The names on the left are
# those that figures_warden.py builds with.
ink=paint('Soot rubber','30343a',.8,.02)
inkcloth=paint('Soot cloth','2f3338',.94,0)
graphite=paint('Midnight plate','3b4046',.5,.3)
porcelain=paint('Midnight shell','5c6269',.4,.1)
chalk=paint('Ash shell','8b9096',.52,.06)
skullcap=paint('Ash dome','8b9096',.46,.06)
gunnickel=paint('Worn steel','5a6066',.42,.8)
nickel=paint('Chipped steel','9aa3ab',.34,.85)
rust=paint('Rust scale','4c4b46',.86,.2)
crimson=paint('Crimson optic','9c4150',.3,0,1)

exec(Path(__file__).with_name('figures_warden.py').read_text())

def carry(down=0,forward=0,scale=(1,1,1),pitch=0):
    """Right after on('head'): moves, scales and tips the head about the top of the neck."""
    global frame
    mid=Vector((0,1850,0))
    frame=Matrix.Translation(mid+Vector((0,-down,forward)))@Matrix.Rotation(pitch,4,'X')@Matrix.Diagonal((*scale,1))@Matrix.Translation(-mid)@frame

def optic(s,lit,y=1927,x=41,z=176,w=25):
    """A clipped optic in a dark housing. The dead one is a hole with a cracked rim."""
    with core(): rod(ink,(s*(x+7),y+4,z-72),(s*x,y,z),35,27,9)
    if lit: slot(crimson,(s*(x-10),y-4,z+14),(s*(x+10),y+4,z+9),w,7)
    else:
        with fine(): lathe(gunnickel,(s*x,y,z-8),(-s*.08,0,1),[(0,28),(12,26),(12,17),(-8,12)],8,'Dead optic')

def rim(row,n,box,picks,push=5):
    """Corners of one ring of a hull(), a little proud of it: where a strip of light can lie on the edge."""
    y,w,d,x,z=row[:5]
    front,side=row[5:7] if len(row)>5 else (0,0)
    n=seg(n,6)
    out=[]
    for a in picks:
        a=2*pi*(round(a/(2*pi)*n-.5)+.5)/n
        q,c=sin(a),cos(a)
        out.append(Vector((x+(w+push)*math.copysign(abs(q)**box,q),y+front*max(0,c)**2+side*q*q,z+(d+push)*math.copysign(abs(c)**box,c))))
    return out

def strip(points,lit,w=9):
    """A thin tube of light along an edge. `lit` holds the parts of it that still burn, from 0 to 1; the rest is dead."""
    p=[Vector(q) for q in points]
    far=[0]
    for a,b in zip(p,p[1:]): far.append(far[-1]+(b-a).length)
    def at(t):
        t*=far[-1]
        k=max(i for i in range(len(p)-1) if far[i]<=t+1e-6)
        return p[k].lerp(p[k+1],(t-far[k])/max(far[k+1]-far[k],1e-6))
    for a,b in lit:
        line=[at(a)]+[p[i] for i in range(len(p)) if a+.02<far[i]/far[-1]<b-.02]+[at(b)]
        hose(crimson,line,w*.5,3)

def ear(s,m,guard,r=1,coil=True,n=9):
    with core(): lathe(ink,(s*78,1908,-4),(s,0,0),[(0,70*r),(22,70*r)],n,'Ear drum')
    with core(): lathe(m,(s*98,1908,-4),(s,0,0),[(0,67*r),(18,63*r),(18,42*r),(4,36*r)],n,'Ear ring')
    if coil:
        with fine(): lathe(gunnickel,(s*102,1908,-4),(s,0,0),[(0,30*r),(12,18*r)],7,'Ear coil')
    if guard: shard(guard,[(s*98,1976,22),(s*98,1992,-22),(s*96,1974,-74),(s*94,1912,-92),(s*94,1862,-72),(s*97,1880,-52),(s*98,1912,-66),(s*99,1958,-52),(s*99,1970,-14)],(s,0,0),18,3,'Ear guard')

def torn_cable(m,points,r=12,metal=None):
    """A cable that ends in the open: its core stands out of the sleeve."""
    cable(m,points,r,4,1)
    a,b=Vector(points[-2]),Vector(points[-1])
    d=(b-a).normalized()
    with fine():
        for k in (-1,1): rod(metal or nickel,b-d*4,b+d*r*2.6+Vector((k*r*.7,k*r*.3,0)),r*.3,r*.16,4)

def enforcer_head():
    """Sunk behind the collar: a low dome, one brow like a lintel, a muzzle of plates with vents instead of a mouth."""
    on('head')
    carry(46,44,(1.0,.94,1.0),.1)
    with core(): hull(ink,[(1776,60,74,0,56),(1840,76,108,0,42),(1910,88,128,0,26),(1980,82,120,0,12)],10,.95,'Skull')
    with core(): hull(skullcap,[(1938,102,144,0,26,26,-4),(1978,106,150,0,18,12,0),(2020,96,136,0,4),(2052,68,100,0,-10),(2068,28,46,0,-20)],13,.94,'Dome')
    # A second leaf over one side of the dome, bolted on after a hit.
    with core(): shell(porcelain,[(1972,114,160,0,18,.2,1.7),(2018,106,146,0,6,.16,1.8),(2060,76,108,0,-10,.2,1.9)],0,0,6,14,name='Dome leaf')
    with core():
        blade(porcelain,[(-112,1972,82),(-58,1966,176),(4,1950,204),(62,1962,178),(114,1984,82)],[26,40,46,40,26],34,(0,1,-.3),'Brow')
        hull(porcelain,[(1838,46,44,0,132,0,10),(1868,66,58,0,122),(1896,60,54,0,120),(1908,34,44,0,124)],8,.8,'Upper jaw')
        hull(graphite,[(1752,40,30,0,138),(1772,70,62,0,116),(1814,76,72,0,100),(1836,64,62,0,102)],8,.74,'Chin')
        hull(ink,[(1816,54,54,0,108),(1862,54,52,0,112)],8,1,'Mouth')
    for k in (-1,0,1):
        with fine(): blade(gunnickel,[(k*40,1786,176-9*k*k),(k*38,1850,182-9*k*k)],[15,15],14,(1,0,0),'Vent bar')
    for s in (-1,1):
        optic(s,s<0)
        with core(): blade(chalk,[(s*18,1896,174),(s*70,1890,138),(s*100,1908,58)],[26,48,40],22,(0,1,.25),'Cheekbone')
        ear(s,porcelain if s>0 else gunnickel,graphite,coil=s>0)
        with core(): blade(graphite,[(s*96,1872,10),(s*88,1812,56),(s*60,1790,120)],[52,50,54],18,(0,.6,.8),'Jaw strap')

def enforcer(key):
    """The enforcer: a wall on legs. One shoulder is a bulkhead, the other lies bare; the head sits below both."""
    figure(key)
    on('hips')
    with core(): loft(ink,[(946,62,66,0,0),(1016,128,106,0,-2),(1110,136,108,0,-4),(1214,108,84,0,-8)],10)
    with core(): shell(porcelain,[(906,70,132,0,2,-.14,.14),(1004,150,136,0,2,-.5,.5),(1088,176,128,0,0,-1.0,1.0),(1134,168,118,0,-2,-1.2,1.2)],0,0,8,22,name='Pelvis')
    for s in (-1,1):
        torn(graphite if s>0 else rust,[(960,204,146,0,-6),(1050,198,142,0,-6),(1130,176,130,0,-6)],*sorted((s*1.05,s*2.5)),(76,20,96,30,60),5,18,name='Tasset')
    on('spine')
    with core(): loft(ink,[(1190,104,84,0,-4),(1300,98,80,0,-6),(1440,146,106,0,-6)],10)
    for i,m in enumerate((graphite,gunnickel,porcelain)):
        with core() if i!=1 else fine(): shell(m,[(1168+i*72,112+i*10,104+i*6,0,-2,-.5,.5),(1206+i*72,126+i*10,112+i*6,0,-4,-1.05,1.05),(1256+i*72,126+i*12,108+i*7,0,-4,-1.2,1.2)],0,0,4,16,name='Belly plate')
    for s in (-1,1): piston(gunnickel,nickel,(s*132,1150,10),(s*178,1470,4),19)
    on('chest')
    with core(): loft(ink,[(1400,146,108,0,-8),(1520,190,130,0,-12),(1660,204,130,0,-20),(1764,146,102,0,-28)],11,name='Core')
    # Left breast whole and swollen. Of the right one only the upper half is left: ribs, a lung of hoses, darkness.
    def chest(s,rows,m):
        with core(): shell(m,[(y,w,d,0,z,*sorted((s*a,s*b))) for y,w,d,z,a,b in rows],0,0,7,28,name='Breast')
    whole=[(1424,140,134,-6,.12,.7),(1500,204,166,-6,.07,1.14),(1610,240,174,-10,.07,1.4),(1706,222,148,-18,.12,1.26),(1772,152,108,-26,.4,.95)]
    chest(1,whole,porcelain)
    chest(-1,[(1604,238,172,-10,.34,1.3)]+whole[3:],graphite)
    bared(rust,[(-60,1618,160),(-150,1636,122),(-196,1662,72),(-120,1676,132)],(-.5,.1,.8),6)
    cage(gunnickel,[(1452,1500,160,124,-10),(1530,1590,190,142,-14)],17,.16,2.4,(-1,))
    with fine():
        loom(ink,gunnickel,[(-34,1470,112),(-88,1540,126),(-70,1640,112)],2,16,(30,-6,-10))
        rod(gunnickel,(0,1450,132),(0,1720,142),17,13,7)
    with core(): shell(graphite,[(1440,176,130,0,-16,2.35,3.93),(1590,216,150,0,-22,2.1,4.18),(1740,176,116,0,-28,2.25,4.03)],0,0,8,22,name='Back')
    # Two pressure vessels. One was sheared off, its lines hang out.
    with core():
        hull(porcelain,[(1392,44,44,104,-206),(1424,72,70,104,-206),(1780,72,70,104,-206),(1838,50,50,104,-206),(1850,22,22,104,-206)],8,1,'Vessel')
        hull(rust,[(1420,40,40,-92,-200),(1450,64,62,-92,-200),(1640,64,62,-92,-200,-46,0)],10,1,'Sheared vessel')
    torn_cable(ink,[(-92,1610,-200),(-120,1740,-216),(-176,1786,-262)],15)
    torn_cable(ink,[(-80,1610,-190),(-66,1720,-250),(-92,1744,-330)],12)
    # A collar wall, high on the heavy side.
    for s,h,m in ((1,1934,porcelain),(-1,1862,graphite)):
        with core(): shell(m,[(1722,176,146,0,-26,*sorted((s*.62,s*2.7))),(h-60,168,142,0,-20,*sorted((s*.8,s*2.5))),(h,176,148,0,-22,*sorted((s*1.2,s*2.2)))],0,0,5,24,name='Collar')
    with core(): loft(ink,[(1700,110,92,0,-30),(1770,84,84,0,-10),(1830,64,70,0,16)],9,name='Neck')
    for s in (-1,1): loom(ink,gunnickel,[(s*66,1880,-70),(s*110,1850,-150),(s*96,1740,-170)],2,14,(s*20,-8,14))
    enforcer_head()

    # The bulkhead: three leaves over one joint. It turns with the arm.
    upper_arm(1,ink,gunnickel,62,0)
    with core():
        hull(chalk,[(-96,176,190,122,-6,-10,-26),(-72,186,200,120,-6,-10,-24),(44,178,190,98,-10,0,16),(128,138,150,70,-16,0,40),(158,70,84,40,-22,0,20)],12,.7,'Bulkhead')
        torn(graphite,[(-232,150,160,104,-6),(-150,166,176,108,-6),(-70,164,176,110,-6)],-.75,2.7,(40,0,56,18,70,10,34),8,22,name='Lower leaf')
    # Broken stiffeners stand out of its crest, and a line runs back to the vessel.
    for z,h,l in ((-104,250,150),(-34,300,110),(40,226,70)):
        with core(): blade(gunnickel,[(100,96,z),(150,h*.72,z-l*.4),(214,h,z-l)],[96,80,8],40,(0,.3,1),'Stiffener')
    strip(rim((-72,186,200,120,-6,-10,-24),12,.7,(-.35,.3,.95,1.6,2.2)),((0,.30),(.36,.41),(.55,.93)),11)
    strip([(158,154,-30),(206,250,-90),(222,312,-134)],((.1,1),),9)
    bared(rust,[(236,30,120),(262,-30,96),(238,-70,130),(206,-20,152)],(.7,.1,.7),4)
    with fine(): cord(ink,(40,120,-150),(-60,40,-230),16,(0,40,-40))
    shell(graphite,[(-296,74,84,2,-6,-.5,2.0),(-222,84,94,2,-4,-.8,2.3),(-150,76,86,2,0,-.6,2.1)],0,0,6,18,name='Upper shell')
    # A forearm like a ram: housing, collar, four blunt claws.
    on('lowerarm',1)
    pin(gunnickel,0,0,0,56,134,'x',9,'Elbow')
    with core():
        loft(ink,[(20,56,60,0,0),(-120,70,76,0,0),(-300,64,72,0,0),(-350,54,66,0,0)],9,name='Forearm')
        hull(porcelain,[(20,54,66,24,-6,0,20),(-54,96,108,16,-4),(-190,112,124,10,0),(-272,102,114,4,0)],12,.84,'Ram housing')
        shell(graphite,[(-318,116,126,6,0,-.8,2.3),(-236,126,136,10,0,-1.0,2.5),(-170,120,132,12,0,-.7,2.2)],0,0,6,18,name='Ram collar')
        blade(chalk,[(108,150,-70),(136,0,-50),(134,-180,-20),(112,-330,0)],[8,96,112,60],40,(0,.1,1),'Ram fin')
    with fine(): piston(gunnickel,nickel,(-52,-30,84),(-40,-330,66),14)
    talons(gunnickel,ink,-336,214,3,48,54)

    # The bare side: joint, muscle of cable, a thin cap, then a shell that still fits.
    upper_arm(-1,ink,gunnickel,56,0)
    shoulder(graphite,.98,10)
    with fine():
        piston(gunnickel,nickel,(26,-60,44),(16,-300,36),14)
    on('lowerarm',-1)
    pin(gunnickel,0,0,0,48,112,'x',9,'Elbow')
    with core(): loft(ink,[(16,48,52,0,0),(-120,60,66,0,0),(-260,48,54,0,0),(-330,40,52,0,0)],9,name='Forearm')
    gauntlet(graphite,1.32)
    with core(): blade(nickel,[(78,96,-86),(92,-60,-70),(80,-250,-40)],[5,58,14],24,(0,.2,1),'Elbow blade')
    talons(gunnickel,ink,-318,220,3,42,40)

    for side in (1,-1):
        on('upperleg',side)
        with core(): loft(ink,[(56,82,92,-10,0),(-40,98,110,0,0),(-200,84,94,3,4),(-390,62,70,6,10),(-456,62,68,7,12)],9,name='Thigh')
        thigh_shell(porcelain if side>0 else graphite,1.24)
        on('lowerleg',side)
        with core(): loft(ink,[(44,58,60,0,2),(-30,64,70,0,0),(-150,68,80,0,-22),(-320,50,58,1,-28),(-462,50,56,3,-24)],9,name='Shin')
        lathe(gunnickel,(-74,0,0),(1,0,0),[(0,60),(148,60)],9,'Knee joint')
        shin_shell(graphite if side<0 else porcelain,graphite,1.5)
        with core(): shell(graphite,[(-372,58,68,1,-30,2.0,4.28),(-230,74,86,1,-26,1.85,4.43),(-104,72,80,0,-12,2.1,4.18)],0,0,5,16,name='Calf plate')
        on('foot',side)
        with core(): loft(ink,[(-135,68,134,2,40),(-92,64,126,2,35),(-50,56,86,1,6),(66,48,58,0,0)],8,box=.8,name='Boot')
        for x in (-42,0,42):
            with core(): blade(graphite,[(x,-66,104),(x*1.08,-82,170),(x*1.16,-130,208)],[38,36,10],42,(1,0,0),'Toe')

def heretic_head():
    """No lower jaw: hoses pour out of the skull instead. Bundles from the crown stand up, bend over and close around it."""
    on('head')
    carry(20,34,(.92,1.03,.98),.12)
    with core(): hull(ink,[(1800,40,56,0,52),(1850,62,98,0,44),(1910,82,126,0,26),(1980,80,120,0,12)],9,.95,'Skull')
    with core(): hull(skullcap,[(1938,98,142,0,26,34,-10),(1982,102,146,0,18,12,0),(2032,92,130,0,4),(2072,62,92,0,-10),(2092,24,42,0,-20)],13,.94,'Dome')
    with core():
        # A long plate over one eye and the cheek, split along the nose.
        blade(chalk,[(12,1990,160),(18,1930,190),(12,1862,176),(6,1806,150)],[30,38,34,6],26,(1,0,0),'Nose')
        shard(porcelain,[(16,1964,172),(70,1974,140),(104,1938,72),(114,1884,60),(56,1838,120),(20,1850,168)],(.45,0,.9),18,12,'Cheek plate')
        for s in (-1,1): blade(graphite,[(s*8,1952,184),(s*54,1966,168),(s*94,1982,88)],[28,34,18],28,(0,1,-.35),'Brow')
        blade(chalk,[(-16,1892,172),(-66,1890,136),(-112,1908,56)],[26,44,38],20,(0,1,.25),'Cheekbone')
    optic(-1,True)
    # The throat: hoses that leave the skull where a jaw should hang.
    for i,x in enumerate((-40,-14,14,40)):
        with core() if i in (0,3) else fine(): cable(ink if i%2 else gunnickel,[(x*.8,1858,128),(x*1.5,1760,164-abs(x)*.5),(x*2.0,1650,112)],13 if i%2 else 11,4,1)

def heretic(key):
    """The heretic: bent under a hood of its own cables, a mast of broken aerials behind it, arms far too long."""
    figure(key)
    on('hips')
    with core(): loft(ink,[(952,40,46,0,-4),(1006,86,72,0,-4),(1080,88,72,0,-6),(1190,54,48,0,-12)],9)
    with core(): shell(porcelain,[(916,40,90,0,2,-.10,.10),(1008,94,96,0,2,-.42,.42),(1080,114,90,0,-2,-.95,.95),(1116,110,82,0,-4,-1.1,1.1)],0,0,6,16,name='Pelvis')
    # What was a coat is a skirt of hoses and three strips of soot cloth behind.
    for a,l,m in ((2.35,640,inkcloth),(3.2,760,inkcloth),(3.95,560,graphite)):
        s,c=sin(a),cos(a)
        with core(): blade(m,[(96*s,1130,76*c),(150*s,1130-l*.4,130*c),(176*s,1130-l*.8,176*c),(182*s,1130-l,190*c)],[92,104,72,6],10,(c,0,-s),'Strip')
    for a,l in ((1.7,470),(2.8,590),(4.4,520)):
        s,c=sin(a),cos(a)
        torn_cable(ink,[(100*s,1120,80*c),(156*s,1000,136*c),(150*s,1120-l,168*c)],12)
    on('spine')
    with core(): loft(ink,[(1170,48,42,0,-18),(1300,42,40,0,-22),(1440,62,50,0,-18)],7)
    for i in range(4):
        with core() if i%2==0 else fine(): lathe(gunnickel,(0,1190+i*62,-18),(0,1,0),[(0,40),(8,62),(28,62),(38,40)],7,'Vertebra')
    for s in (-1,1): cable(ink,[(s*46,1160,10),(s*76,1300,26),(s*64,1470,20)],14,4,1)
    on('chest')
    with core(): loft(ink,[(1400,62,50,0,-14),(1510,92,72,0,-18),(1650,124,82,0,-28),(1760,84,64,0,-34)],9,name='Core')
    cage(gunnickel,[(1424,1470,96,80,-10),(1486,1532,112,90,-12),(1550,1596,124,96,-16)],14,.12,2.5)
    breast(porcelain,1,.86,1)
    breast(graphite,-1,.86,1)
    with core(): shell(graphite,[(1480,104,94,0,-20,2.45,3.83),(1610,140,112,0,-26,2.15,4.13),(1730,118,92,0,-32,2.3,3.98)],0,0,6,18,name='Back')
    with core(): loft(ink,[(1700,78,70,0,-38),(1770,60,66,0,-16),(1830,50,60,0,6)],8,name='Neck')
    # The root of the mast is clamped to the back. No two aerials of one length, one hangs broken.
    with core(): block(gunnickel,0,1640,-170,230,110,70,14,.08,'Mast root')
    for x,h,k,z,w,m in ((-92,560,-.42,-120,30,gunnickel),(-40,820,-.14,-190,34,graphite),(24,700,.10,-150,28,gunnickel),(72,480,.34,-210,32,graphite),(112,340,.62,-130,26,nickel)):
        a=Vector((x,1640,-180)); b=Vector((x+k*h,1640+h,-180+z)); q=a.lerp(b,.55)+Vector((k*30,0,-30))
        with core(): blade(m,[a,q,b],[w,w*.8,4],w*.6,(1,0,.2),'Aerial')
        if h>800: strip([a.lerp(q,.2)+Vector((0,0,w*.36)),q+Vector((0,0,w*.3)),q.lerp(b,.5)+Vector((0,0,8))],((.1,.52),(.62,.7)),8)
        if h>500:
            with fine(): blade(nickel,[q+Vector((-54,14,0)),q,q+Vector((64,-20,0))],[4,16,4],9,(0,1,0),'Cross arm')
    with fine(): rod(gunnickel,(-150,1880,-250),(-250,1760,-300),7,3,4)
    for s in (-1,1):
        with core(): shell(graphite if s>0 else porcelain,[(1716,112,96,0,-32,*sorted((s*1.0,s*2.7))),(1800,122,108,0,-34,*sorted((s*1.2,s*2.5))),(1856,132,118,0,-40,*sorted((s*1.5,s*2.2)))],0,0,4,16,name='Collar')
    heretic_head()
    # The hood: hoops of cable from shoulder to shoulder over the head, none like the next. The third one is torn open.
    # It hangs on the chest, so the head turns inside it.
    on('chest')
    for i,(z,w,top,r) in enumerate(((-62,150,2172,22),(-104,176,2214,18),(-150,186,2190,20),(-198,172,2128,17))):
        m=gunnickel if i==1 else ink
        arc=[(-w*.80,1752,z+6),(-w*1.06,1880,z),(-w*.94,2030,z-6),(-w*.5,top-34,z-16),(w*.08,top,z-20),(w*.6,top-44,z-14),(w*1.0,2016,z-4),(w*1.1,1874,z),(w*.84,1744,z+6)]
        with core() if i!=3 else fine():
            if i==2: torn_cable(m,arc[:5],r); torn_cable(m,arc[:5:-1],r)
            else: cable(m,arc,r,5,1)
        if i==1: strip([Vector(q)+(Vector((q[0],q[1]-1900,0)).normalized()*(r+2)) for q in arc[2:8]],((0,.34),(.42,.47),(.60,1)),9)
    # Clamps hold the hoops together.
    for x,y,t in ((-96,2136,.62),(112,2112,-.66)):
        with core(): blade(graphite,[(x*.8,y-40,-20),(x,y,-110),(x*.96,y-40,-226)],[52,62,40],22,(1,t,0),'Clamp')
    for side in (1,-1):
        upper_arm(side,ink,gunnickel,40,0)
        shoulder(porcelain if side<0 else rust,.8,9)
        on('lowerarm',side)
        pin(gunnickel,0,0,0,32,80,'x',8,'Elbow')
        with core(): loft(ink,[(20,32,34,0,0),(-120,38,42,0,0),(-300,26,30,0,0),(-420,22,30,0,0)],8,name='Forearm')
        gauntlet(chalk if side<0 else porcelain,.8)
        with fine(): cord(ink,(26,-10,34),(14,-400,20),9,(20,0,20))
        # Four thin fingers with one joint more than a hand has.
        for j,(z,l) in enumerate(((-36,330),(-12,400),(14,380),(38,300))):
            with core() if j!=1 else fine(): blade(gunnickel,[(6,-408,z*.7),(30,-408-l*.34,z*1.3),(16,-408-l*.66,z*1.6),(-34,-408-l,z*1.5)],[17,22,15,2],14,(0,0,1),'Finger')
    for side in (1,-1):
        hock_leg(side,graphite,porcelain if side<0 else graphite,graphite,gunnickel,60,37)
        claw_foot(side,ink,graphite,27,184)

def runner_head():
    """The same skull, sheared off behind the ears: works and dark where the back of the head was. A split wedge for a jaw."""
    on('head')
    carry(30,84,(.88,.88,.94),.14)
    with core(): hull(ink,[(1800,46,66,0,60),(1850,64,100,0,46),(1910,80,112,0,36),(1990,76,104,0,30)],9,.95,'Skull')
    # Only the front of the dome is left, with a torn rim.
    with core(): shell(skullcap,[(1934,98,140,0,30,-1.7,1.9),(1982,100,146,0,20,-1.95,1.6),(2028,90,132,0,8,-1.6,2.0),(2064,66,96,0,-4,-2.1,1.8),(2082,20,40,0,-10,-2.0,2.0)],0,0,11,18,name='Dome')
    with core():
        lathe(gunnickel,(0,1950,-10),(0,.25,-1),[(0,64),(34,70),(62,52),(62,34),(30,28)],9,'Socket')
        blade(porcelain,[(-94,1974,72),(-54,1954,172),(0,1942,200),(54,1954,172),(94,1974,72)],[12,34,38,34,12],28,(0,1,-.35),'Brow')
        # Two halves of a jaw that do not meet.
        for s,m in ((1,graphite),(-1,porcelain)): blade(m,[(s*112,1892,22),(s*78,1822,104),(s*20,1790,214)],[60,56,16],22,(0,1,.35),'Jaw half')
        for s in (-1,1): blade(chalk if s>0 else gunnickel,[(s*10,1880,196),(s*68,1886,136),(s*112,1908,46)],[26,40,34],20,(0,1,.25),'Cheekbone')
    optic(1,True); optic(-1,False)
    # A line of light in the seam of the skull, seen from above.
    strip([(16,1998,172),(18,2040,134),(16,2076,70),(14,2092,8)],((0,.42),(.52,.60),(.74,1)),9)
    ear(1,porcelain,None,.86,n=8)
    loom(ink,gunnickel,[(24,1962,-60),(40,1930,-150),(20,1770,-140)],3,13,(28,-6,4),2)

def runner(key):
    """The runner: stripped to the frame and thrown forward. One breast, one blade, and its lines whip behind it."""
    figure(key)
    on('hips')
    with core(): loft(ink,[(956,38,44,0,-2),(1014,84,70,0,-2),(1084,84,66,0,-6),(1190,46,42,0,-10)],9)
    with core(): shell(porcelain,[(936,40,86,0,2,-.10,.10),(1016,90,92,0,2,-.42,.42),(1084,108,86,0,-2,-.95,.95),(1116,102,78,0,-4,-1.1,1.1)],0,0,6,16,name='Pelvis')
    torn(rust,[(990,122,100,0,-6),(1070,122,96,0,-6),(1122,104,84,0,-8)],-2.5,-1.0,(50,10,70,24),4,16,name='Hip plate')
    on('spine')
    # A bare spindle: no belly at all.
    with core(): loft(ink,[(1170,38,36,0,-20),(1300,32,32,0,-20),(1450,54,44,0,-10)],7)
    for i in range(4):
        with core() if i%2==0 else fine(): lathe(gunnickel,(0,1188+i*62,-20+i*2),(0,1,0),[(0,34),(8,52),(28,52),(38,34)],7,'Vertebra')
    piston(gunnickel,nickel,(56,1140,16),(84,1480,34),13)
    piston(gunnickel,nickel,(-56,1140,16),(-84,1480,34),13)
    on('chest')
    # The rib cage is pushed forward, like something that leans on its own fall.
    with core(): loft(ink,[(1400,52,46,0,0),(1500,82,72,0,10),(1640,108,84,0,8),(1750,76,64,0,4)],9,name='Core')
    cage(gunnickel,[(1420,1486,92,96,10),(1484,1552,108,108,12),(1552,1618,118,112,10)],14,.10,2.6)
    breast(porcelain,1,.84,1,24)
    with core(): blade(graphite,[(0,1736,92),(0,1600,140),(0,1430,112)],[56,40,4],24,(1,0,0),'Keel')
    with core(): shard(graphite,[(-20,1748,96),(-96,1764,54),(-150,1716,-10),(-128,1650,52),(-50,1660,118)],(-.4,.2,.9),16,12,'Collar plate')
    for y,z,l in ((1500,-72,90),(1590,-86,140),(1680,-88,190)):
        with core(): blade(graphite,[(0,y-30,z+20),(0,y+l*.2,z-l*.5),(0,y+l*.1,z-l)],[62,36,3],20,(0,1,0),'Thorn')
    with core(): loft(ink,[(1690,70,66,0,0),(1760,54,60,0,34),(1826,44,56,0,72)],8,name='Neck')
    for s in (-1,1):
        with fine(): cord(gunnickel,(s*44,1700,40),(s*48,1836,110),9,(s*14,0,16))
    runner_head()
    on('chest')
    # Two lines torn out of the back whip behind it.
    for s,l,u in ((1,430,60),(-1,330,-60)):
        with core(): cable(ink,[(s*46,1690,-60),(s*84,1720+u*.4,-60-l*.5),(s*(80+l*.2),1690+u,-60-l)],15,4,1)
        with fine(): rod(nickel,(s*(80+l*.2),1690+u,-58-l),(s*(84+l*.22),1690+u*1.2,-104-l),5,2,4)
    for side in (1,-1):
        upper_arm(side,ink,gunnickel,36,0)
        shoulder(chalk if side>0 else rust,.94 if side>0 else .6,9)
        on('lowerarm',side)
        pin(gunnickel,0,0,0,28,70,'x',8,'Elbow')
        with core(): loft(ink,[(16,28,30,0,0),(-120,33,38,0,0),(-260,24,28,0,0),(-330,22,32,0,0)],8,name='Forearm')
        if side>0:
            gauntlet(porcelain,.78)
            talons(gunnickel,ink,-316,250,3,30,24)
        else:
            # The blade starts behind the elbow, is bolted along the arm and ends far past the hand.
            for y in (-90,-250):
                with fine(): block(gunnickel,16,y,0,60,34,60,8,0,'Clamp')
            with core():
                blade(nickel,[(40,170,-130),(46,20,-66),(44,-200,-22),(34,-470,14),(4,-720,70)],[4,58,66,54,3],18,(0,.12,1),'Long blade')
                blade(graphite,[(54,60,-84),(58,-70,-46),(54,-280,-20)],[10,64,26],26,(0,.12,1),'Blade back')
            strip([(68,40,-78),(72,-70,-46),(68,-280,-20),(50,-470,14)],((0,.36),(.42,.46),(.56,.94)),9)
            talons(gunnickel,ink,-316,130,2,34,22)
    for side in (1,-1):
        hock_leg(side,graphite if side>0 else porcelain,porcelain if side>0 else graphite,graphite,gunnickel,64,39)
        claw_foot(side,ink,graphite,28,210)

publish(dict(noir_enforcer=enforcer,noir_heretic=heretic,noir_runner=runner))
