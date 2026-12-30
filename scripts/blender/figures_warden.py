"""The porcelain family of the white Zones: calm enamel shells over open works, and the trooper that leads it.
Loaded by figures_sector4.py after its paints; `blender ... figures_sector4.py -- chalk_standin` builds the trooper alone.

The trooper follows the sculpted warden of the asset toolchain (asset-toolchain 47f9a17, skill blender-game-assets,
`character build warden`): shell over joint, seam over cable, the same order of parts from skull to toe. It is drawn
anew here for the lean skeleton and 3,500 triangles. What the master holds in 206,600 triangles (screws, seams,
cracks, chips, windings) lies in the baked maps, see figure_bake.py. Cream and pink became chalk, nickel and ink.
"""

def hull(m,rows,n=14,box=1,name='Enamel'):
    """A closed shell of rings whose rims may dip: rows of (y, half width, half depth, x, z, front, side).
    `front` moves the ring up at the brow, `side` at the temples, so a rim can cut down like a frown."""
    n=seg(n,6)
    v=[]
    for row in rows:
        y,w,d,x,z=row[:5]
        front,side=row[5:7] if len(row)>5 else (0,0)
        for j in range(n):
            a=2*pi*(j+.5)/n
            s,c=sin(a),cos(a)
            v.append((x+w*math.copysign(abs(s)**box,s),y+front*max(0,c)**2+side*s*s,z+d*math.copysign(abs(c)**box,c)))
    part(name,m,(0,0,0),v,skin(n,len(rows)))

def lens(ring,glass,at,axis,r,depth=26,n=16):
    """A housing with a sunken dark glass. It never glows: the slit is the only light of a body."""
    at,axis=Vector(at),Vector(axis).normalized()
    with core(): lathe(ring,at,axis,[(0,r*.86),(depth*.55,r),(depth,r*.94),(depth,r*.70),(depth*.6,r*.62)],n,'Housing')
    with fine(): lathe(glass,at+axis*depth*.5,axis,[(0,r*.62),(depth*.22,r*.5),(depth*.42,r*.2)],n-4,'Glass')

def loom(m,odd,points,count,r=9,spread=(16,0,6),every=3):
    """Cables side by side along one line, each a little longer than the last. One in `every` is of the other paint."""
    step=Vector(spread)
    for i in range(count):
        k=i-(count-1)/2
        p=[Vector(q)+step*k*(.7+.5*j) for j,q in enumerate(points)]
        with core() if i==0 else fine(): cable(odd if i%every==1 else m,p,r*(1-.12*(i%2)),4,1)

def cord(m,a,b,r,bow):
    """One short cable with a bend."""
    a,b=Vector(a),Vector(b)
    cable(m,[a,a.lerp(b,.5)+Vector(bow),b],r,4,1)

def bared(m,outline,normal,push=3):
    """Where a shell broke off: a dark field with a torn border that lies on it."""
    shard(m,[Vector(p)+Vector(normal).normalized()*push for p in outline],normal,10,-3,'Break')

def breast(m,s,k=1,low=0,z=0):
    """One side of the chest, wrapped around the ribs. `low` lifts its lower rim: the shell broke off there."""
    rows=[(1470,112,104,-10,.10,.62),(1540,146,120,-8,.07,1.10),(1650,176,118,-12,.07,1.36),(1722,158,98,-18,.12,1.12),(1762,110,76,-24,.3,.9)]
    if low: rows=[(1590,166,120,-10,.30,1.05)]+rows[2:]
    with core(): shell(m,[(y,w*k,d,0,c+z,*sorted((s*a,s*b))) for y,w,d,c,a,b in rows],0,0,8 if not low else 7,22,name='Breast')

def gauntlet(m,w=1):
    """A swollen shell around the forearm, open along its inner side."""
    with core(): shell(m,[(-296,40*w,46*w,4,0,-.5,2.0),(-210,60*w,64*w,6,0,-.95,2.6),(-104,70*w,76*w,8,-2,-1.05,2.75),(-34,52*w,60*w,4,-6,-.7,2.4)],0,0,8,15,name='Gauntlet')

def shoulder(m,w=1,n=10):
    """A cap with a hard rim. It turns with the arm, so nothing cuts through it when the arm goes up."""
    with core(): hull(m,[(-150*w,30*w,52*w,74*w,-8,0,0),(-84*w,84*w,106*w,44*w,-4,-6,-26*w),(6,104*w,112*w,30*w,-8,0,10),(72*w,84*w,80*w,14*w,-14,0,34*w),(100*w,26*w,30*w,-22*w,-14,0,10)],n,.84,'Shoulder')

def thigh_shell(m,k=1):
    with core(): shell(m,[(-372,52*k,62*k,6,10,-.35,1.1),(-290,68*k,80*k,4,8,-.75,1.9),(-150,86*k,100*k,1,2,-.95,2.2),(-60,86*k,98*k,-2,0,-.7,2.0),(-14,74*k,86*k,-6,0,-.2,1.7)],0,0,7,16,name='Thigh shell')

def shin_shell(m,cap,k=1,back=0):
    """Shin and knee cap. `back` bends the shell behind the line of the leg."""
    with core():
        shell(m,[(-430,34*k,42*k,2,-22-back*.6,-.5,.5),(-300,50*k,62*k,1,-22-back,-1.0,1.2),(-150,64*k,80*k,0,-14-back*.55,-1.35,1.6),(-66,58*k,78*k,0,-4,-1.1,1.3),(-36,40*k,70*k,0,2,-.6,.6)],0,0,7,16,name='Shin shell')
        hull(cap,[(-34,24*k,18*k,0,54*k),(0,38*k,26*k,0,52*k),(48,28*k,20*k,0,46*k)],8,.9,'Knee cap')

def hock_leg(side,thigh_m,shin_m,cap,spur,thigh=70,calf=42):
    """The leg of the fast ones: it seems to bend back below the knee, and a spur grows from the hock."""
    on('upperleg',side)
    with core(): loft(ink,[(56,thigh*.8,thigh*.95,-14,0),(-40,thigh,thigh*1.18,-2,0),(-200,thigh*.8,thigh*.92,3,4),(-390,thigh*.52,thigh*.62,6,10),(-456,thigh*.52,thigh*.58,7,12)],9,name='Thigh')
    thigh_shell(thigh_m,thigh/76)
    on('lowerleg',side)
    lathe(gunnickel,(-calf*1.1,0,0),(1,0,0),[(0,calf*.9),(calf*2.2,calf*.9)],9,'Knee joint')
    with core(): loft(ink,[(40,calf*.8,calf*.86,0,2),(-130,calf*.92,calf*1.1,0,-36),(-262,calf*.66,calf*.78,1,-62),(-380,calf*.54,calf*.62,2,-46),(-462,calf*.62,calf*.7,3,-24)],8,name='Shin')
    shin_shell(shin_m,cap,calf/48,40)
    piston(gunnickel,nickel,(0,-50,-52),(0,-390,-92),11)
    with core(): blade(spur,[(0,-300,-84),(0,-226,-160),(0,-110,-226)],[50,42,3],22,(0,.6,1),'Spur')

def warden_head():
    """The sculpted warden's head for this skeleton: a domed skull, a hard brow over two clipped optics in dark
    housings, layered jaw with a narrow row of teeth, a large round ear and cables from the back of the skull.
    It sits low and forward. The optics share a quarter of the width of the head, however wide it looks."""
    on('head')
    with core(): hull(ink,[(1786,46,62,0,62),(1840,66,104,0,46),(1910,84,128,0,26),(1980,82,122,0,12)],10,.95,'Skull')
    with core(): hull(skullcap,[(1940,97,140,0,28,22,-6),(1980,104,147,0,20,10,0),(2028,96,134,0,6),(2064,70,100,0,-8),(2084,28,46,0,-18)],16,.96,'Dome')
    # Upper jaw, nose and chin: three layers with darkness between them.
    with core(): hull(porcelain,[(1856,36,34,0,130),(1872,52,48,0,122),(1892,56,52,0,118),(1908,34,46,0,122)],10,.9,'Upper jaw')
    with core(): blade(porcelain,[(0,1974,166),(0,1932,186),(0,1892,184)],[16,20,34],24,(1,0,0),'Nose')
    for s in (-1,1):
        with fine(): shard(ink,[(s*3,1912,194),(s*15,1898,190),(s*12,1886,188),(s*3,1890,192)],(s*.3,0,1),8,2,'Nostril')
    with core(): hull(porcelain,[(1766,26,22,0,138),(1782,46,42,0,124),(1808,52,50,0,114),(1824,44,42,0,116)],10,.8,'Chin')
    with core(): hull(ink,[(1816,44,44,0,112),(1862,46,44,0,116)],8,1,'Mouth')
    for i in range(8):
        k=(i-3.5)/3.5; x=36*k; z=163-15*k*k
        with fine(): block(nickel,x,1849,z,8.4,20,9,0,-k*.5,'Tooth')
    with fine(): shell(gunnickel,[(1822,44,44,0,115,-1.0,1.0),(1838,43,44,0,115,-1.0,1.0)],0,0,8,8,name='Lower teeth')
    for s in (-1,1):
        # Brow: low at the nose, high at the temple.
        with core(): blade(porcelain,[(s*6,1950,184),(s*52,1968,170),(s*104,1996,88)],[30,32,18],26,(0,1,-.35),'Brow')
        with core(): rod(ink,(s*48,1930,104),(s*41,1926,176),35,27,9)
        slot(cerulean,(s*26,1922,182),(s*56,1933,172),19)
        with core(): blade(chalk,[(s*26,1898,170),(s*66,1896,140),(s*98,1916,70)],[24,30,26],22,(0,1,0),'Cheekbone')
        # Ear: a drum, a ring with a sunken dark glass, an angular guard behind it.
        with core(): lathe(ink,(s*78,1908,-4),(s,0,0),[(0,70),(22,70)],12,'Ear drum')
        with core(): lathe(porcelain,(s*98,1908,-4),(s,0,0),[(0,67),(14,66),(20,58),(20,42),(6,38)],12,'Ear ring')
        with fine():
            lathe(gunnickel,(s*102,1908,-4),(s,0,0),[(0,38),(12,31),(5,20)],10,'Ear coil')
            lathe(ink,(s*104,1908,-4),(s,0,0),[(0,19),(12,13)],7,'Glass')
        shard(graphite if s>0 else chalk,[(s*98,1976,22),(s*98,1992,-22),(s*96,1974,-74),(s*94,1912,-92),(s*94,1862,-72),(s*97,1880,-52),(s*98,1912,-66),(s*99,1958,-52),(s*99,1970,-14)],(s,0,0),18,3,'Ear guard')
        # The jaw hangs from the ear on a strap; a piston works beside it.
        with core(): blade(chalk,[(s*90,1862,14),(s*76,1812,56),(s*48,1788,122)],[40,34,38],15,(0,.6,.8),'Jaw strap')
        with fine(): piston(gunnickel,nickel,(s*72,1880,32),(s*46,1826,120),8)
    # Bundles leave the back of the skull, hang free and run into the collar.
    for s in (-1,1):
        loom(ink,gunnickel,[(s*62,1996,-84),(s*92,1960,-172),(s*98,1846,-196),(s*66,1738,-116)],3 if s>0 else 2,13,(s*13,-10,13))

def trooper(key):
    """Porcelain over ink. The skull of the sculpted warden on a lean body with open works."""
    figure(key)
    # Hips: a wedge of enamel over a dark block, a disc at each side.
    on('hips')
    with core(): loft(ink,[(944,40,50,0,-4),(1000,96,78,0,-4),(1072,100,80,0,-6),(1130,84,66,0,-10),(1190,66,54,0,-12)],10)
    with core(): shell(porcelain,[(930,60,96,0,2,-.10,.10),(1010,104,102,0,2,-.42,.42),(1080,128,98,0,0,-.95,.95),(1118,124,90,0,-2,-1.15,1.15)],0,0,8,18,name='Pelvis')
    for s in (-1,1): lathe(gunnickel,(s*104,1052,-14),(s,0,0),[(0,46),(22,44),(14,20)],8,'Hip bearing')
    ribbons(inkcloth,[(1090,112,86,-4),(930,146,118,-14),(740,168,140,-30)],(2.45,3.05,-1.95),(86,96,70),(1,1.25,.8))
    # Waist: bellows, two hoops and the cables that the shells leave open.
    on('spine')
    with core(): loft(ink,[(1160,72,60,0,-12),(1280,60,54,0,-14),(1440,92,68,0,-12)],9)
    for i in range(2):
        for s in (-1,1): blade(nickel if i==1 else gunnickel,[(s*10,1326+i*70,60),(s*74,1340+i*72,34),(s*80,1384+i*72,-40)],[20,30,12],22,(0,1,0),'Hoop')
    # Three plates that slide over each other cover the belly, so it can bend.
    for i,m in enumerate((graphite,gunnickel,graphite)):
        with core() if i!=1 else fine(): shell(m,[(1120+i*66,60-i*2,62,0,-6,-.16-i*.1,.16+i*.1),(1156+i*66,72-i*4,72-i*3,0,-8,-.6,.6),(1206+i*66,72-i*3,66-i*2,0,-8,-.85,.85)],0,0,4,13,name='Belly plate')
    for s in (-1,1): cord(ink,(s*66,1120,-34),(s*84,1480,-50),19,(s*20,0,-14))
    on('chest')
    with core(): loft(ink,[(1410,74,54,0,-12),(1510,112,82,0,-12),(1650,142,86,0,-18),(1750,84,66,0,-26)],10,name='Core')
    # Left breast whole, right one broken off above the ribs.
    breast(porcelain,1)
    breast(porcelain,-1,1,1)
    cage(gunnickel,[(1452,1504,118,92,-10),(1520,1576,138,104,-13)],14,.12,2.5,(-1,))
    with fine():
        rod(gunnickel,(0,1480,92),(0,1700,96),13,9,7)
        for s in (-1,1): cord(ink,(s*26,1500,86),(s*54,1748,64),8,(-s*10,0,26))
        # A torn end hangs from the broken side.
        cable(ink,[(-92,1600,92),(-104,1540,124),(-86,1470,118),(-98,1420,132)],7,5)
        rod(nickel,(-98,1424,131),(-101,1398,136),4,2,5)
    shell(chalk,[(1500,116,100,0,-16,2.5,3.78),(1620,156,112,0,-20,2.2,4.08),(1730,128,92,0,-26,2.35,3.93)],0,0,8,18,name='Back')
    for y,z,l in ((1530,-122,84),(1610,-138,120),(1690,-132,150)): blade(graphite,[(0,y-34,z+8),(0,y+l*.12,z-l*.5),(0,y-l*.2,z-l)],[74,38,3],22,(0,1,0),'Thorn')
    # Neck: plates stand around it, cables run into it.
    with core(): loft(ink,[(1700,80,72,0,-34),(1760,64,72,0,-20),(1830,54,66,0,-4)],9,name='Neck')
    for s,h,m in ((1,1846,porcelain),(-1,1800,graphite)):
        with core(): shell(m,[(1716,120,104,0,-26,*sorted((s*.75,s*2.6))),(h-50,112,100,0,-22,*sorted((s*.95,s*2.45))),(h,116,104,0,-24,*sorted((s*1.3,s*2.2)))],0,0,6,16,name='Collar')
    warden_head()
    for side in (1,-1):
        heavy=side>0
        upper_arm(side,ink,gunnickel,42,0)
        shoulder(porcelain if heavy else graphite)
        if heavy:
            shell(chalk,[(-190,66,70,16,0,-.5,2.0),(-120,96,102,26,0,-.7,2.3),(-84,102,110,30,0,-.6,2.2)],0,0,7,14,name='Lower cap')
            with core(): blade(graphite,[(60,60,-40),(150,150,-96),(214,300,-190)],[104,74,3],34,(0,.3,1),'Horn')
            blade(gunnickel,[(104,10,-50),(196,56,-116),(276,150,-214)],[70,50,3],24,(0,.3,1),'Horn')
        if heavy: lathe(gunnickel,(100,-26,4),(1,0,0),[(0,38),(22,34),(22,20),(12,16)],9,'Shoulder bearing')
        shell(chalk if heavy else porcelain,[(-280,46,54,2,-6,-.4,1.9),(-216,54,60,2,-2,-.7,2.2),(-150,50,56,2,0,-.5,2.0)],0,0,6,13,name='Upper shell')
        on('lowerarm',side)
        with core(): loft(ink,[(26,34,36,0,0),(-60,42,46,0,0),(-240,30,34,0,0),(-326,28,40,0,0)],8,name='Forearm')
        pin(gunnickel,2,0,0,36,92,'x',10,'Elbow')
        gauntlet(porcelain,1.2 if heavy else .92)
        with fine():
            piston(gunnickel,nickel,(-24,-30,-40),(-16,-300,-30),10)
            cord(ink,(-30,-20,30),(-20,-310,14),9,(-14,0,14))
        if heavy:
            blade(chalk,[(40,34,-70),(60,-50,-84),(52,-220,-56)],[5,54,16],20,(0,.2,1),'Elbow blade')
            talons(gunnickel,ink,-316,220,3,34,28)
        else:
            # The weapon: two prongs that start behind the elbow and end far past the hand.
            for z,l in ((-22,470),(20,560)):
                with core(): blade(nickel,[(-6,-40,z*1.6),(-14,-300,z*1.7),(-22,-300-l*.5,z*1.5),(-30,-300-l,z)],[14,30,24,2],15,(0,0,1),'Prong')
            block(graphite,-10,-318,0,40,56,96,8,0,'Clamp')
    for side in (1,-1):
        on('upperleg',side)
        with core(): loft(ink,[(56,58,68,-14,0),(-40,74,86,-2,0),(-200,62,70,3,4),(-390,42,48,6,10),(-456,42,46,7,12)],9,name='Thigh')
        thigh_shell(porcelain if side<0 else graphite)
        with fine(): cord(ink,(-18,-120,-72),(4,-430,-42),13,(-6,0,-20))
        on('lowerleg',side)
        with core(): loft(ink,[(44,40,42,0,2),(-30,44,48,0,0),(-150,46,56,0,-22),(-320,32,38,1,-28),(-462,32,36,3,-24)],9,name='Shin')
        lathe(gunnickel,(-50,0,0),(1,0,0),[(0,42),(100,42)],9,'Knee joint')
        shin_shell(porcelain,chalk)
        piston(gunnickel,nickel,(0,-70,-74),(2,-420,-62),12)
        with fine(): cord(ink,(-36,-40,-46),(-26,-410,-46),10,(-14,40,-16))
        claw_foot(side,ink,chalk if side>0 else porcelain,32,184)

def slot(m,a,b,w):
    """A narrow bar of light between two points of a face, proud of it at both ends."""
    a,b=Vector(a),Vector(b)
    up=Vector((-(b-a).y,(b-a).x,0)).normalized()*w/2
    back=Vector((0,0,-26))
    v=[tuple(p+q+r) for p in (a,b) for q,r in ((-up,back),(-up*.6,Vector()),(up*.6,Vector()),(up,back))]
    part('Slit',m,(0,0,0),v,skin(4,2))
