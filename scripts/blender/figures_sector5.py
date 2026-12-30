"""Sector V: what is left when an orbit breaks. Run blender -b -t 2 -P
scripts/blender/figures_sector5.py, then node scripts/forge-figures.mjs splinter_standin meridian_enforcer
astrolabe_arbiter synaptic_weaver void_fracture_hound. One body only: add -- synaptic_weaver to the first command.

Black rubber and blue steel, torn open. The theme is one shape, a piece of a broken ring with raw ends, and
bare white sinews that hold the rest together. Edges of bright steel hold the outline on dark, warm floors.
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())
exec(Path(__file__).with_name('figures_limbs.py').read_text())
exec(Path(__file__).with_name('figures_blades.py').read_text())

# Every paint is a value of src/game/view/level/harmony/zonePalettes.ts (base, second, metal, ink) or a shade of
# one. One accent hue per body, on lamps only. The game shows a lamp at twice its paint, so lamps are darker here.
midnight=paint('Midnight cloth','2d3441',.93,0)
soot=paint('Rubber','2c2f34',.8,.02)
slate=paint('Blue slate plate','40506a',.5,.42)
iron=paint('Dull iron','4c5055',.46,.72)
steel=paint('Raw steel','9fb0c6',.3,.82)
ceramic=paint('Bare ceramic','aeb6bf',.6,.02)
sinew=paint('Tensile sinew','a6a8b0',.34,.02)
amber=paint('Amber lamp','9d7844',.3,0,1)
cerulean=paint('Cerulean lamp','3f9097',.3,0,1)

def orbit(m,edge,r,a0,a1,wide,at=(0,0,0),axis='z',t=26,n=7):
    """A piece torn out of a ring: a blade that follows a circle, thick in the middle, raw and pointed at both ends."""
    def spot(a,q):
        u,v=q*sin(a),q*cos(a)
        return tuple(Vector(at)+Vector({'z':(u,v,0),'y':(u,0,v),'x':(0,u,v)}[axis]))
    n=5 if crowd else n
    a=[a0+(a1-a0)*j/(n-1) for j in range(n)]
    w=[wide*(.16 if j in (0,n-1) else .8+.2*(j%2)) for j in range(n)]
    v=[]
    for q,b in zip(a,w):
        lift=Vector({'z':(0,0,t/2),'y':(0,t/2,0),'x':(t/2,0,0)}[axis])
        inner,outer,mid=Vector(spot(q,r-b/2)),Vector(spot(q,r+b/2)),Vector(spot(q,r))
        v+=[tuple(inner),tuple(mid-lift),tuple(outer),tuple(mid+lift)]
    with core(): part('Orbit',m,(0,0,0),v,skin(4,n))
    # Raw spots where the ring was bolted: a dark socket and a bright splinter, towards the middle.
    for j in range(1,n-1,2):
        out,into=Vector(spot(a[j],r-w[j]*.3)),Vector(spot(a[j]+.05,r-w[j]*.5-46))
        blade(edge,[tuple(out),tuple(into)],[34,3],16,{'z':(sin(a[j]+1.57),cos(a[j]+1.57),0),'y':(1,0,0),'x':(0,1,0)}[axis],'Splinter')

def sinews(rows,r=9):
    """Raw cords that hold a torn body together. rows: (from, to, bow)."""
    for a,b,bow in rows: tendon(sinew,a,b,r,bow,4)

def trunk(plate,waist=56,chest=126):
    on('hips')
    loft(soot,[(960,56,56,0,0),(1020,102,82,0,0),(1096,100,74,0,-4),(1190,waist,48,0,-10)],9,2)
    for s in (-1,1): shard(plate,[(s*46,1130,84),(s*116,1146,36),(s*144,1040,26),(s*90,910,62),(s*56,1010,98)],(s*.5,0,.85),16,18,'Hip plate')
    on('spine')
    with core(): loft(soot,[(1180,waist*.62,36,0,-20),(1300,waist*.52,32,0,-20),(1440,waist*.85,42,0,-16)],7)
    for i in range(4): lathe(steel if i%2 else slate,(0,1196+i*60,-16),(0,1,0),[(0,waist*.6),(10,waist*.84),(30,waist*.84),(40,waist*.6)],8,'Vertebra')
    sinews([((s*60,1170,30),(s*78,1450,40),(s*(18 if s>0 else 8),0,14)) for s in (-1,1)]+[((14,1176,52),(-30,1446,66),(26,0,18)),((-34,1180,44),(26,1440,60),(-20,0,10))],10)
    on('chest')
    loft(soot,[(1400,64,48,0,-10),(1500,chest*.8,72,0,-14),(1640,chest,82,0,-22),(1740,chest*.72,60,0,-28)],9,name='Core')

def forearm(r=34):
    pin(steel,0,0,0,r*.9,r*2.2,'x',8,'Elbow')
    with core(): loft(soot,[(-6,r*.92,r,0,0),(-110,r*1.08,r*1.26,0,0),(-250,r*.74,r*.9,0,0),(-330,r*.66,r,0,0)],8,name='Forearm')

def standin(key):
    """Torn open from the collar to the ribs. Sinews hold the halves, one arm has grown into a splinter."""
    figure(key)
    trunk(slate)
    cage(steel,[(1436,1470,104,84,-10),(1490,1532,122,94,-14),(1546,1592,134,100,-18)],12,.5,2.7,skip=((2,-1),))
    # The wound: black inside, cords across it, plates bent away from its edges.
    shard(slate,[(44,1470,104),(30,1600,116),(70,1740,76),(150,1756,24),(168,1640,38),(120,1520,80)],(.5,.05,.86),22,26,'Torn half')
    shard(midnight,[(-40,1490,102),(-26,1610,114),(-52,1724,80),(-130,1742,28),(-150,1640,40),(-104,1530,82)],(-.5,.05,.86),22,18,'Torn half')
    sinews([((60,1500,104),(-52,1530,100),(0,-16,20)),((44,1570,120),(-40,1580,116),(0,12,16)),((52,1640,110),(-44,1622,108),(0,-14,18)),((70,1700,88),(-50,1690,86),(0,10,16))],8)
    backbone(slate,steel,[(1480,-104,90),(1570,-118,130),(1660,-124,160),(1740,-116,120)],29)
    # Heavy side: a piece of a ring driven through the shoulder.
    pauldron(slate,1,318,1776,92,142,120,70)
    pauldron(midnight,1,246,1826,64,108,110,60)
    orbit(steel,slate,330,-.35,1.25,92,(60,1660,-96),'z',34)
    orbit(slate,steel,470,.15,.85,70,(40,1600,-150),'z',28)
    pauldron(slate,-1,262,1762,76,112,120,26)
    gorget(slate,midnight,1870,146,1730,56)
    on('head')
    skull=[(1744,12,146,40),(1794,50,172,-20),(1874,74,170,-72),(1966,66,136,-98),(2034,40,78,-96),(2064,16,20,-84)]
    with core(): wedge(soot,skull,'Skull')
    mask(ceramic,skull,[(1758,.16),(1800,.96),(1892,1.05),(1916,.5),(1870,.2)])
    mask(slate,skull,[(1906,.24),(1936,.62),(1910,1.05),(1996,.98),(2040,.3)],16)
    mask(slate,skull,[(1762,-.14),(1810,-.98),(1930,-1.05),(1900,-.4),(1840,-.12)],12)
    mask(ceramic,skull,[(1920,-.2),(1946,-1.04),(2012,-.9),(2044,-.16)],9)
    slit(amber,skull,1898,3,84,13,-.2)
    for x,h,l in ((44,1950,200),(-46,1900,120),(4,1990,150)): blade(slate,[(x,h,-60),(x*1.4,h+6,-120),(x*1.8,h-16,-130-l)],[62,50,3],22,(0,1,0),'Nape thorn')
    for side in (1,-1):
        upper_arm(side,soot,steel,43,2)
        torn(slate if side>0 else midnight,[(-210,46,52,0,-2),(-90,57,63,0,0),(10,59,65,0,0)],-.3,2.9,(10,54,0,34),4,14,name='Arm plate')
        on('lowerarm',side)
        forearm()
        if side<0:
            with core():
                blade(ceramic,[(30,120,-90),(44,-30,-50),(36,-320,0),(0,-700,40)],[6,84,92,3],40,(0,.1,1),'Splinter')
                blade(steel,[(20,-60,40),(16,-300,52),(-20,-560,86)],[40,46,3],24,(0,.1,1),'Splinter')
            sinews([((34,-20,30),(30,-260,34),(16,0,20)),((-20,-40,34),(6,-300,26),(-14,0,10))],8)
        else:
            torn(slate,[(-250,42,48,0,0),(-120,52,58,0,0),(-20,46,52,0,0)],-.2,2.9,(0,46,10,34),4,14,name='Cuff')
            talons(steel,soot,-316,240,3,34,28)
    for side in (1,-1):
        raptor_leg(side,soot,slate if side>0 else midnight,steel,steel if side>0 else slate,72,43)
        claw_foot(side,slate,steel)
    on('hips')
    ribbons(midnight,[(1130,104,78,0),(950,140,116,-6),(760,168,150,-18)],(-2.6,-2.0,1.9,2.6,3.14),(78,60,66,80,88),(1.1,.7,.8,1.2,1.4))

def enforcer(key):
    """It pulled the ring down and wears the pieces: two behind the back, one as a cleaver along the arm."""
    figure(key)
    on('hips')
    loft(soot,[(950,86,84,0,0),(1020,142,116,0,0),(1110,148,116,0,0),(1210,108,86,0,0)],10,2)
    for s in (-1,1): torn(slate if s>0 else midnight,[(920,186,132,0,-4),(1030,190,134,0,-4),(1130,168,126,0,-4)],*sorted((s*.35,s*2.3)),(80,10,100,30,56),5,18,name='Tasset')
    blade(slate,[(0,1150,130),(0,1010,162),(0,800,126)],[120,140,6],30,(1,0,0),'Groin plate')
    on('spine')
    loft(soot,[(1190,96,78,0,-4),(1300,88,72,0,-6),(1440,130,98,0,-4)],10,2)
    for i in range(3): torn(slate if i!=1 else steel,[(1206+i*76,114+i*13,96+i*8,0,0),(1258+i*76,122+i*13,104+i*8,0,0)],-.3,1.4,(0,18,2,24),4,16,name='Belly plate')
    # The right flank is open.
    sinews([((-60,1180,70),(-104,1450,80),(-34,0,20)),((-90,1190,40),(-70,1440,96),(-16,0,34)),((-30,1186,84),(-120,1430,60),(-30,0,26))],14)
    for s in (-1,1): piston(slate,steel,(s*120,1160,-30),(s*170,1470,-40),18)
    on('chest')
    loft(soot,[(1400,144,108,0,-6),(1520,194,132,0,-10),(1660,206,132,0,-18),(1760,150,104,0,-26)],11,2)
    shard(slate,[(20,1424,148),(30,1580,170),(24,1740,120),(156,1776,64),(230,1680,46),(206,1500,84),(110,1410,126)],(.42,.06,.9),36,34,'Breastplate')
    shard(midnight,[(-14,1520,158),(-24,1740,120),(-150,1770,66),(-226,1680,48),(-196,1560,90),(-96,1500,140)],(-.42,.06,.9),34,26,'Breastplate')
    cage(steel,[(1420,1450,176,140,-4),(1466,1500,190,148,-6)],17,.2,1.5,(-1,))
    # Two pieces of the ring, bolted on crooked: one high on the left, one low on the right.
    block(slate,0,1590,-172,290,330,80,16,0,'Pack')
    orbit(steel,slate,500,-.1,1.35,128,(20,1560,-262),'z',46,8)
    orbit(slate,steel,560,-1.5,-.62,104,(10,1600,-236),'z',40)
    for a,l,m in ((.55,460,slate),(1.05,470,slate),(-1.05,520,steel)):
        with core(): rod(m,(60*sin(a),1580+60*cos(a),-210),(l*sin(a),1580+l*cos(a),-256),18,12,6)
    backbone(slate,steel,[(1480,-190,90),(1600,-206,130),(1720,-196,150)],40)
    pauldron(slate,1,414,1706,112,186,130,56)
    pauldron(steel,1,384,1772,92,160,130,40)
    pauldron(slate,1,330,1838,84,146,110,80)
    pauldron(midnight,-1,350,1720,96,160,130,24)
    pauldron(slate,-1,296,1800,76,132,120,40)
    gorget(slate,midnight,1960,214,1740,60,100)
    with core(): shard(slate,[(-104,1740,150),(100,1740,150),(122,1826,150),(26,1862,186),(-30,1840,184),(-116,1802,150)],(0,.1,1),30,16,'Throat plate')
    on('head')
    helm=[(1744,36,146,-40),(1804,80,176,-80),(1880,90,180,-106),(1956,76,146,-114),(2010,40,70,-104)]
    with core(): wedge(soot,helm,'Helm')
    mask(slate,helm,[(1776,.1),(1800,.95),(1836,.5),(1872,.62),(1900,1.07),(1984,1),(1992,.12)],14,20,0)
    mask(steel,helm,[(1892,-.12),(1884,-1.07),(1976,-1),(1986,-.14)],14,20,0)
    mask(slate,helm,[(1780,-.12),(1806,-.98),(1840,-.44),(1860,-.12)],14,20,0)
    for y,x,h in ((1926,-2,40),(1884,5,20),(1858,-4,12)): slit(amber,helm,y,x,h,13,0,14)
    for side in (1,-1):
        upper_arm(side,soot,steel,64,2)
        for i in range(2): torn(slate if (i+side)%2 else midnight,[(-170-i*70,74,82,0,-3),(-60-i*70,86,94,0,0)],-.4,3.2,(8,44,0,34,12),5,16,name='Arm plate')
        on('lowerarm',side)
        pin(steel,0,0,0,54,124,'x',9,'Elbow')
        with core(): loft(soot,[(0,54,58,0,0),(-120,64,70,0,0),(-260,54,60,0,0),(-330,46,58,0,0)],9,name='Forearm')
        torn(slate,[(-300,74,82,0,0),(-150,92,102,0,0),(-20,82,92,0,0)],-.4,3.3,(0,44,8,54,10),6,18,name='Gauntlet')
        if side>0:
            # The cleaver: the rest of the ring, its edge towards the front.
            with core():
                blade(steel,[(104,150,-190),(112,40,-60),(112,-180,50),(108,-440,60),(96,-700,-40)],[10,130,176,160,4],44,(0,.25,1),'Cleaver')
                blade(slate,[(112,60,-110),(118,-200,-24),(110,-460,-10)],[40,70,10],66,(0,.25,1),'Cleaver back')
            for y in (-60,-240): pin(iron,88,y,10,26,70,'x',7,'Bolt')
            talons(steel,soot,-316,170,3,44,40)
        else: talons(steel,soot,-316,290,3,52,50)
    for side in (1,-1):
        heavy_leg(side,soot,soot,slate if side<0 else midnight,steel,steel if side>0 else slate,98,64)
        on('foot',side)
        boot(soot,slate,66,176,-92,70)
        for x in (-38,0,38): blade(steel,[(x,-70,110),(x*1.1,-84,176),(x*1.2,-132,214)],[34,32,8],40,(1,0,0),'Toe')

def arbiter(key):
    """It hangs from its own spine. Ribs around a dark heart, cords for a belly, broken ring behind the shoulders."""
    figure(key,True)
    body['joints'].clear()
    def side_blades(name,s,speed):
        on_node(name,(s*110,1560,-110),0,dict(type='swing',axis=[0,0,1],speed=speed,amplitude=.11))
        for r,a0,a1,w,m in (((560,.62,1.72,120,slate),(420,.1,1.0,84,steel),(660,1.25,1.95,74,midnight)) if s>0 else ((500,-1.62,-.72,104,slate),(390,-.9,-.18,66,steel))):
            orbit(m,steel if m is not steel else slate,r,a0,a1,w,(-s*110,-60,-30-(r%7)*8),'z',34)
        for a,l in ((1.15,470),(.6,360)) if s>0 else ((-1.1,430),): rod(slate,(0,0,0),(l*sin(a)-s*60,l*cos(a)-40,-40),16,8,5)
    side_blades('outer',1,1.5)
    side_blades('middle',-1,1.27)
    on_node('body',(0,0,0),0,dict(type='slide',axis=[0,1,0],speed=1.1,amplitude=.035))
    # The rib cage. The heart is black.
    with core(): loft(soot,[(1300,40,40,0,-30),(1400,74,56,0,-26),(1560,104,70,0,-30),(1660,80,56,0,-40)],8,name='Heart')
    cage(steel,[(1330,1372,104,96,-14),(1392,1440,128,112,-16),(1456,1508,144,118,-20),(1520,1572,146,112,-24),(1584,1630,130,98,-28)],14,.14,2.7,skip=((1,-1),))
    for s in (-1,1): shard(slate,[(s*16,1560,104),(s*30,1690,66),(s*150,1700,6),(s*184,1610,14),(s*100,1540,80)],(s*.4,.2,.9),20,18,'Breast')
    backbone(slate,steel,[(1300,-92,70),(1400,-104,110),(1500,-112,150),(1600,-108,130),(1690,-96,100)],32)
    # Belly of cords, then the spine alone, ending in a sting.
    sinews([((s*x,1330,20),(s*8,1040,-20),(s*b,0,30)) for s in (-1,1) for x,b in ((70,34),(38,8))]+[((0,1330,60),(0,1060,0),(14,0,36))],12)
    for i in range(6):
        with core() if i%2==0 else fine(): lathe(slate if i%2 else steel,(0,1250-i*66,-44+i*6),(0,-1,0),[(0,30-i*2),(12,44-i*3),(32,44-i*3),(44,28-i*2)],7,'Tail')
        blade(slate,[(0,1236-i*66,-70+i*5),(0,1216-i*66,-150+i*12)],[36,3],16,(0,1,0),'Thorn')
    with core():
        blade(steel,[(0,900,-10),(0,720,6),(0,400,40)],[60,74,3],44,(1,0,0),'Sting')
        blade(slate,[(40,1000,10),(74,840,20),(60,640,50)],[40,36,3],20,(1,0,0),'Hook')
    pauldron(slate,1,268,1712,70,120,110,70)
    pauldron(slate,-1,240,1704,70,108,110,26)
    # Arms folded forward: two sickles.
    for s,l in ((1,1),(-1,.82)):
        rod(soot,(s*204,1660,-10),(s*270,1430,60),30,22,7)
        lathe(steel,(s*270,1430,60),(s,0,0),[(-26,22),(-14,34),(14,34),(26,22)],7,'Elbow')
        with core(): blade(steel if s>0 else ceramic,[(s*286,1500,20),(s*264,1340,150),(s*210,1130,240*l+30),(s*130,1240-330*l,230*l+20)],[8,64,58,3],24,(0,.7,-.7),'Sickle')
    gorget(slate,midnight,1806,130,1670,34,20)
    skull=[(1690,10,180,60),(1740,44,184,-10),(1816,64,164,-70),(1896,56,116,-96),(1960,30,50,-90),(1986,8,0,-80)]
    with core(): wedge(soot,skull,'Skull')
    mask(ceramic,skull,[(1704,.14),(1744,.96),(1784,.5),(1816,.6),(1846,1.05),(1930,.9),(1950,.2),(1800,.12)],10,16)
    mask(slate,skull,[(1720,-.14),(1756,-.98),(1840,-1.05),(1920,-.92),(1940,-.2),(1800,-.12)],9,14)
    slit(cerulean,skull,1826,0,120,11)
    for s in (-1,1): blade(slate,[(s*40,1900,-30),(s*62,1950,-110),(s*70,2010+s*40,-260)],[56,48,3],20,(0,1,0),'Swept thorn')

def along(m,rows,n=10,box=1,name='Skull'):
    """A body that points forward: rows of (z, half width, half height, height), for the head of a hound."""
    n=seg(n,5)
    v=[(w*math.copysign(abs(sin(2*pi*(j+.5)/n))**box,sin(2*pi*(j+.5)/n)),y+h*math.copysign(abs(cos(2*pi*(j+.5)/n))**box,cos(2*pi*(j+.5)/n)),z) for z,w,h,y in rows for j in range(n)]
    part(name,m,(0,0,0),v,skin(n,len(rows)))

def slab(m,at,size,turn,cut=.3,name='Slab'):
    """A broken block: six corners, no two edges parallel. `turn`: about x and z."""
    w,h,d=(q/2 for q in size)
    face=[(-w,-h*(1-cut)),(-w*.3,-h),(w,-h*.7),(w*(1-cut),h*.8),(w*.1,h),(-w*.8,h*.6)]
    spin=Matrix.Rotation(turn[0],3,'X')@Matrix.Rotation(turn[1],3,'Z')
    v=[tuple(Vector(at)+spin@Vector((x*k,y*k,z))) for z,k in ((-d,.72),(-d*.3,1),(d*.6,.94),(d,.66)) for x,y in face]
    part(name,m,(0,0,0),v,skin(6,4))

def hound(key):
    """A hound that broke and still runs: slabs around one crack, a rib cage without skin, broken edges on its back.
    It keeps the short skeleton and its clips. In this pose up is forward: the back lies at -z, the belly at +z."""
    figure(key,short=('rig_medium','anim_hound'))
    on('hips')
    loft(soot,[(330,58,54,0,-20),(430,108,106,0,-24),(560,130,122,0,-20),(640,112,104,0,-14)],9,name='Haunch')
    slab(slate,(-66,500,-118),(170,250,90),(.1,.16))
    slab(steel,(84,470,-122),(120,230,70),(.14,-.2),.5)
    for i,(y,z,r) in enumerate(((350,-136,34),(280,-216,30),(200,-284,25),(124,-340,20),(60,-384,15))): blade(steel if i%2 else slate,[(0,y+44,z+34),(0,y,z),(0,y-34,z-86+i*8)],[r*1.5,r*2.6,3],r*1.5,(0,.7,-.7),'Tail')
    with core():
        cable(soot,[(0,410,-110),(0,280,-216),(0,130,-336),(0,60,-384)],17)
        blade(steel,[(0,120,-344),(0,70,-380),(0,8,-424)],[26,54,3],22,(0,.7,-.7),'Sting')
    on('chest')
    with core(): loft(soot,[(560,96,92,0,-16),(720,122,112,0,-8),(930,140,134,0,4),(1110,146,136,0,-6),(1230,108,106,0,-4)],10,name='Core')
    # The slabs of the back stand apart, each pushed its own way.
    for m,at,size,turn in ((slate,(-104,700,-120),(160,230,90),(.2,.2)),(midnight,(92,730,-130),(150,210,90),(-.2,-.3)),(steel,(-96,926,-140),(170,240,90),(-.24,-.12)),(slate,(110,960,-136),(180,260,100),(.26,.16)),(slate,(-120,1150,-126),(190,240,100),(.3,.24)),(midnight,(96,1186,-140),(150,190,90),(-.2,-.24))): slab(m,at,size,turn)
    for m,at,size,turn in ((steel,(-178,840,20),(70,300,190),(.1,.1)),(slate,(184,860,24),(70,270,200),(-.12,-.08)),(midnight,(-180,1110,20),(56,220,170),(-.1,-.1)),(midnight,(184,1120,10),(54,210,160),(.14,.12))): slab(m,at,size,turn,.5)
    # Broken edges stand up from the back, leaning towards the tail.
    for x,y,l,w,m in ((-70,1180,300,96,slate),(76,1080,390,110,steel),(-84,960,330,104,slate),(70,840,280,90,slate),(-54,740,220,80,steel)):
        with core(): blade(m,[(x,y,-160),(x*1.25,y-l*.2,-190-l*.42),(x*1.5,y-l*.66,-200-l*.8)],[w,w*.8,3],30,(0,1,0),'Dorsal shard')
    cage(steel,[(900,930,152,146,0),(990,1020,158,150,0),(1080,1110,154,144,0)],14,.12,1.6)
    # The one light: a crack along the spine, seen from above between the slabs.
    for a,b in (((-8,640,-150),(18,800,-190)),((18,800,-190),(-14,960,-196)),((-14,960,-196),(12,1110,-200)),((12,1110,-200),(-6,1240,-166))): rod(cerulean,a,b,15,15,4)
    for i in range(4): loft(steel if i%2 else iron,[(690+i*120,132+i*4,124+i*4,0,4),(712+i*120,136+i*4,128+i*4,0,4)],10,name='Hoop')
    cable(sinew,[(90,1220,90),(130,1040,140),(70,860,146),(110,680,110)],11)
    on('head')
    with core(): pin(soot,0,1270,-10,76,140,'y',9)
    along(slate,[(-90,80,70,1412),(20,112,98,1420),(140,96,74,1408),(270,60,42,1384),(360,36,26,1366)],9,.75)
    along(soot,[(0,80,32,1300),(140,66,26,1288),(270,46,20,1282),(336,28,14,1290)],8,.8,'Jaw')
    # A skull of two plates that slid past each other, the crack between them runs down the muzzle.
    shard(slate,[(-10,1484,-90),(-86,1470,-70),(-98,1440,120),(-52,1414,330),(-6,1424,350),(-14,1476,130)],(-.4,.9,.1),24,20,'Skull plate')
    shard(steel,[(16,1500,-110),(92,1478,-60),(100,1446,90),(60,1430,250),(10,1450,270),(18,1494,110)],(.4,.9,.1),24,22,'Skull plate')
    for s in (-1,1):
        slab(slate if s>0 else midnight,(s*104,1380,40),(40,130,200),(.06,s*.1),.5,'Cheek')
        with core(): blade(slate if s<0 else steel,[(s*66,1500,20),(s*100,1540,-110),(s*(120 if s<0 else 150),1530,-300 if s>0 else -210)],[64,52,3],22,(0,1,0),'Swept horn')
        with fine():
            for j in range(4): blade(ceramic,[(s*(58-j*7),1350-j*4,170+j*52),(s*(48-j*7),1262+j*6,188+j*54)],[30,3],15,(0,0,1),'Fang')
        rod(cerulean,(s*80,1442,126),(s*108,1452,76),9,9,4)
    for side in (1,-1):
        on('upperarm',side)
        lathe(iron,(-56,0,0),(1,0,0),[(0,44),(12,62),(88,62),(100,44)],10,'Shoulder joint')
        loft(soot,[(30,62,70,0,0),(-90,58,66,0,0),(-250,42,48,0,0)],8,name='Upper leg')
        slab(slate,(66,-50,0),(44,270,170),(.05,.1),.5)
        blade(steel,[(70,-60,-60),(84,40,-120),(78,190,-150)],[70,54,3],20,(1,0,0),'Shoulder thorn')
        on('lowerarm',side)
        pin(steel,0,0,0,40,104,'z',9,'Elbow')
        loft(soot,[(10,42,46,0,0),(-110,38,42,2,0),(-300,28,32,6,0),(-392,32,38,10,0)],8,name='Fore leg')
        blade(slate if side<0 else steel,[(30,60,-70),(56,-110,-16),(40,-330,20)],[34,120,16],30,(0,.1,1),'Fore plate')
        blade(slate,[(-20,-60,-50),(-10,-150,-110),(0,-170,-210)],[60,46,3],18,(0,1,0),'Elbow spur')
        block(slate,34,-418,0,120,60,106,16,0,'Paw')
        for z in (-36,0,36): rod(steel,(70,-420,z),(138,-444,z*1.25),16,4,5)
        on('upperleg',side)
        loft(soot,[(60,62,82,-6,-6),(-40,76,100,0,0),(-150,56,74,0,6),(-236,40,52,0,8)],9,name='Haunch')
        slab(slate if side<0 else midnight,(72,-30,0),(44,270,180),(.08,-.08),.5)
        on('lowerleg',side)
        pin(steel,0,0,0,37,100,'x',9,'Knee')
        loft(soot,[(6,38,44,0,0),(-90,35,42,0,-10),(-190,30,35,0,-18),(-244,36,40,0,-6)],8,name='Hind leg')
        slab(steel if side<0 else slate,(0,-110,48),(90,180,44),(-.06,.08))
        # What touches the floor stays in the crowd version, or its stride slides.
        with core():
            block(slate,0,-262,22,106,60,136,16,0,'Hind paw')
            for x in (-34,0,34): rod(steel,(x,-262,76),(x*1.2,-286,140),16,4,5)

def weaver(key):
    """A cage of ribs that closes on one amber. The legs are saws."""
    figure(key,True)
    with core(): loft(soot,[(1240,20,24,0,0),(1320,120,116,0,0),(1430,136,130,0,-10),(1530,92,92,0,-20),(1580,30,34,0,-26)],7,name='Dark core')
    # Ribs from the back over the core, not two alike, open at the front like a jaw.
    for j,(a,up,out,low) in enumerate(((.42,1660,250,1210),(1.0,1720,268,1170),(1.6,1690,262,1190),(2.3,1740,250,1230),(-.5,1700,256,1180),(-1.1,1670,270,1230),(-1.7,1740,262,1170),(-2.4,1680,248,1210))):
        s,c=sin(a),cos(a)
        with core(): blade(slate if j%3 else steel,[(s*40,up-60,-60+c*20),(s*out*.74,up-30,c*out*.74-20),(s*out,1470,c*out),(s*out*.86,1330,c*out*.86),(s*out*.36,low,c*out*.36+10)],[30,54,62,48,3],24,(c,0,-s),'Rib')
    # Thorns sweep back from the crown, close to the body. None stands up like an ear.
    for x,y,l,m in ((-90,1640,250,slate),(20,1690,430,steel),(110,1620,330,slate),(-30,1560,190,steel)):
        with core() if l>300 else fine(): blade(m,[(x*.4,y,-60),(x,y+26,-170),(x*1.7,y-l*.12,-170-l)],[84,66,3],30,(0,1,0),'Thorn')
    lathe(iron,(0,1230,0),(0,-1,0),[(-30,60),(0,86),(26,86),(44,50)],8,'Collar')
    sinews([((60*sin(a),1250,60*cos(a)),(150*sin(a+.5),1520,150*cos(a+.5)),(60*sin(a),0,60*cos(a))) for a in (.2,1.5,2.8,4.1,5.4)],10)
    # The amber lies deep between two ribs.
    pin(amber,8,1420,140,17,26,'z',6,'Ember')
    with core(): shard(soot,[(-40,1370,122),(50,1376,122),(62,1450,116),(10,1490,108),(-46,1456,116)],(0,0,1),14,16,'Socket')
    on_node('cord',(0,1190,-20),0,dict(type='swing',axis=[1,0,0],speed=1.05,amplitude=.12))
    for i in range(6):
        with core() if i%2==0 else fine(): lathe(slate if i%2 else steel,(0,-20-i*72,0),(0,-1,0),[(0,24-i*2),(12,38-i*3),(34,38-i*3),(46,22-i*2)],6,'Vertebra')
        blade(slate,[(0,-40-i*72,-24),(0,-70-i*72,-96+i*6)],[34,3],15,(0,1,0),'Thorn')
    with core(): cable(sinew,[(0,40,0),(0,-200,-6),(0,-450,0)],13,4)
    with core(): blade(ceramic,[(0,-430,0),(0,-560,16),(0,-760,60)],[44,52,3],30,(1,0,0),'Sting')
    for j,(a,l) in enumerate(((.5,1),(1.35,.92),(2.5,1.04),(-.62,.95),(-1.5,1.06),(-2.45,.9))):
        on_node(f'leg{j+1}',(150*sin(a),1300,150*cos(a)),a,dict(type='swing',axis=[1,0,0],speed=round(1.5+.19*j,2),amplitude=.1))
        m=slate if j%3 else steel
        with core():
            blade(soot,[(0,0,-20),(0,120,130),(0,180*l,270)],[56,52,46],40,(1,0,0),'Haunch')
            blade(m,[(0,250*l,250),(0,110,330),(0,-300*l,390),(0,-880*l,250)],[6,84,70,3],30,(0,.3,1),'Saw')
        lathe(iron if j%2 else steel,(-24,176*l,276),(1,0,0),[(0,22),(10,34),(38,34),(48,22)],7,'Knee')
        # Teeth on the outer edge, larger near the knee.
        for i in range(5): blade(m,[(0,40-i*130*l,350+(i*8 if i<3 else 30-i*14)),(0,-10-i*130*l,440-i*18)],[60-i*7,3],16,(0,1,0),'Tooth')
        if j%2==0: sinews([((0,20,40),(0,-240*l,360),(0,-60,40))],7)

publish(dict(splinter_standin=standin,meridian_enforcer=enforcer,astrolabe_arbiter=arbiter,synaptic_weaver=weaver,void_fracture_hound=hound))
