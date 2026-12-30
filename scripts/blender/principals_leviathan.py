"""Sector II, the Cobalt Leviathan: a spine as thick as a man, bent over an open rib cage. Pieces of a burst pressure ring stand
out of its back, the arms are two hooks. What was a bell is a skirt of torn hull plates. Loaded by principals.py.
"""
def leviathan(key):
    # Values of the Zone palettes of Sector II, or the same hue lighter or darker. One verdigris seam.
    hull_=paint('Verdigris hull','557069',.62,.35)
    deep=paint('Burnt iron','332c2a',.66,.5)
    soot=paint('Tar rubber','201c1a',.86,.02)
    wet=paint('Wet iron','44544f',.24,.55)
    nickel=paint('Raw steel','9aa2aa',.42,.8)
    rust=paint('Heat scale','6e4632',.8,.3)
    pale_=paint('Salted steel','8b9a96',.55,.45)
    seam_=paint('Verdigris seam','2f8e84',.3,0,1)
    principal(key)
    on('hips')
    loft(soot,[(960,70,66,0,0),(1034,132,96,0,0),(1110,126,90,0,-10),(1200,84,70,0,-40)],10,name='Pelvis')
    # Torn plates of the old hull. In front they stand apart, so that the legs come through.
    for i,(a,l,w,m) in enumerate(((.62,520,170,hull_),(1.25,700,190,deep),(1.85,560,176,hull_),(2.5,820,200,rust),(3.1,700,190,hull_),(3.75,860,200,deep),(4.4,600,176,hull_),(5.05,760,190,deep),(5.72,440,150,pale_))):
        s,c=sin(a),cos(a)
        fragment(m,(150*s,1150,116*c-14),(s*.30,-1,c*.30-.04),l,w,24,(s,.25,c),i,nickel if i in (0,2,6) else None)
        hard.piston(deep,wet,(96*s,1176,80*c-16),(172*s,1010,150*c-18),11)
    for i in range(3): shell(deep,[(1120+i*38,150-i*14,118-i*10,0,-8-i*8,.35+i*.1,5.8-i*.16),(1146+i*38,142-i*14,110-i*10,0,-10-i*8,.35+i*.1,5.8-i*.16)],0,1,14,14,name='Yoke ring')
    # The spine: it leans back above the hips and comes forward again at the neck.
    on('spine')
    for i in range(4):
        y,z=1212+i*62,-58-i*26
        hull(deep if i%2 else wet,[[(x*(74+i*4),y+h,z+q*(60+i*4)) for x,q in ((-.5,1),(.5,1),(1,.2),(.7,-1),(-.7,-1),(-1,.2))] for h in (-20,24)],'Vertebra')
        horn(hull_,[(0,y,z-54),(0,y+14,z-130),(0,y+52,z-190-i*8)],[24,19,2],5,'Spine')
        for s in (-1,1): horn(nickel if i==1 else deep,[(s*70,y,z-10),(s*(128+i*8),y-16,z+26),(s*(136+i*8),y-46,z+76)],[17,13,3],5,'Short rib')
    for s in (-1,1):
        for x,z in ((44,24),(76,-10)): cable(soot if x==44 else rust,[(s*x,1170,z+20),(s*x*1.35,1290,z-20),(s*x*1.2,1460,z-40)],14,6,3)
    on('chest')
    loft(soot,[(1400,80,66,0,-140),(1520,120,90,0,-160),(1660,150,98,0,-150),(1780,130,90,0,-100),(1860,70,60,0,-40)],10,name='Core')
    for i in range(5):
        y,z=1452+i*78,-196+i*(6 if i<3 else 16)
        hull(wet if i%2 else deep,[[(x*(92-i*3),y+h,z+q*64) for x,q in ((-.5,1),(.5,1),(1,.2),(.7,-1),(-.7,-1),(-1,.2))] for h in (-26,30)],'Vertebra')
        horn(hull_ if i%2 else pale_,[(0,y,z-56),(0,y+26,z-160),(0,y+90-i*10,z-250+i*26)],[30,24,2],5,'Spine')
    # Ribs like the frames of a ship, open in front. Two on the right are snapped.
    for i in range(6):
        y=1470+i*62
        w=196+i*16-(i==5)*24
        for s in (-1,1):
            cut_=(i,s) in ((2,-1),(3,-1))
            pts=[(s*60,y+20,-190),(s*w*.86,y+30,-150),(s*w*1.06,y-6,-20),(s*w*.9,y-60,110),(s*w*.44,y-104,196),(s*30,y-112,214)]
            if cut_: pts=pts[:3]+[(s*w*1.0,y-34,46)]
            blade(deep if i%2 else pale_ if i==4 else hull_,pts,[26,40,44,38,26,8][:len(pts)-1]+[8],24,(0,1,0),'Frame')
    # Pieces of the ring that burst: a broken arc behind the shoulders, none like the next.
    for i,(a,r,l,w,m) in enumerate(((.42,470,250,120,hull_),(.98,500,300,134,deep),(1.52,520,240,120,hull_),(2.06,470,200,104,rust),(-.60,480,210,110,deep),(-1.2,520,330,140,hull_),(-1.86,480,230,110,pale_))):
        s,c=sin(a),cos(a)
        o=Vector((s*r,1530+c*r*.86,-236))
        d=Vector((c,-s*.86,.12)).normalized()*(1 if a>0 else -1)
        fragment(m,tuple(o-d*l*.5),tuple(d),l*1.15,w,30,(s*.5,c*.5,-1),i,nickel if i%3!=1 else None)
        rod(deep,(s*110,1580+c*90,-210),tuple(o),17,12,6)
    for s in (-1,1): torn_cable(soot,rust,[(s*90,1720,-200),(s*230,1880,-250),(s*330,1800,-290),(s*350,1650,-300)],15)
    shard(hull_,[(-96,1812,-10),(-110,1900,-90),(0,1960,-150),(120,1890,-90),(100,1812,-10),(0,1840,-20)],24,'Nape plate')

    on('head')
    sink(6,92)
    # A keel that was cut open lengthwise: the left half stands higher and runs further back. Nothing inside but one cut.
    def ring(z,w,top,mid,low): return [(0,top,z),(w*.7,top-(top-mid)*.35,z),(w,mid,z),(w*.62,low+24,z),(0,low,z),(-w*.62,low+24,z),(-w,mid,z),(-w*.7,top-(top-mid)*.35,z)]
    hull(soot,[ring(-150,40,1960,1910,1840),ring(-40,88,1960,1880,1790),ring(70,92,1920,1850,1746),ring(170,54,1860,1806,1730),ring(212,14,1822,1790,1750)],'Skull')
    shard(hull_,[(12,1838,222),(16,1990,60),(40,2078,-150),(70,2060,-260),(112,1950,-90),(116,1896,30),(84,1856,138)],24,'Crest plate')
    shard(pale_,[(-12,1846,216),(-86,1856,132),(-114,1892,30),(-104,1930,-60),(-40,1972,-90),(-12,1980,40)],22,'Crest plate')
    for s,m in ((1,deep),(-1,rust)): shard(m,[(s*14,1722,196),(s*20,1794,214),(s*92,1826,120),(s*112,1862,10),(s*92,1790,0),(s*60,1716,110)],18,'Cheek plate')
    blade(seam_,[(8,1814,220),(56,1834,172),(98,1862,98),(114,1884,20)],[5,17,15,2],18,(0,1,0),'Slit')
    blade(seam_,[(-24,1816,204),(-54,1828,170)],[3,10],16,(0,1,0),'Slit')
    for x,l in ((-46,150),(40,110)): horn(deep,[(x,1740,120),(x*1.5,1690,170),(x*1.3,1740-l,196)],[17,14,3],5,'Mandible')
    # The arms: a strut and a hook as long as a man.
    for side in (1,-1):
        yoke(side,deep,hull_ if side>0 else rust,50,120,1660)
        shoulder_arm(side,soot,wet,50)
        shell(hull_ if side>0 else deep,[(-280,54,62,0,-4,.4,2.8),(-120,72,80,0,0,.1,3.0),(10,70,78,0,0,.4,2.7)],0,1,6,16,name='Arm plate')
        horn(rust,[(-34,10,-40),(-52,-150,-62),(-24,-320,-34)],[18,15,14],5,'Arm strut')
        on('lowerarm',side)
        pin(wet,0,0,0,42,112,'x',10,'Elbow')
        horn(deep,[(0,20,0),(6,-150,34),(0,-300,30)],[44,46,30],7,'Forearm')
        hard.piston(deep,nickel,(-24,10,-40),(-10,-280,-10),13)
        k=1 if side>0 else .84
        blade(hull_ if side>0 else pale_,[(10,60,-120),(16,-160,-50),(14,-400*k,70),(6,-590*k,250),(-20,-600*k,470*k)],[60,128,120,84,3],32,(0,.35,1),'Hook')
        blade(nickel,[(10,-170,30),(12,-370*k,136),(6,-520*k,280),(-20,-590*k,470*k)],[5,18,17,2],18,(0,.35,1),'Ground edge')
        horn(deep,[(0,40,-70),(14,150,-170),(20,290,-200)],[34,24,3],5,'Elbow spur')
    for side in (1,-1):
        hard.raptor_leg(side,soot,hull_ if side<0 else deep,wet,nickel,86,58)
        on('foot',side)
        sabaton(deep,nickel,58,214,-90,66)
