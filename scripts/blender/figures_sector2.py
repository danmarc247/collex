"""Sector II: what the sodium foundry has made of its crew. Run blender -b -t 2 -P scripts/blender/figures_sector2.py, then
node scripts/forge-figures.mjs foundry_hand foundry_smelter slag_brute ferrofluid_hound sodium_arc_drone.
One body only: add -- slag_brute to the first command. README.md explains the bench.

Burnt iron and slag, nearly black. Heat shows as scale on the metal and as one narrow seam in the head.
The floors are brown and amber: the upper sides are cold ash steel, so that a figure stands out from above.
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())
exec(Path(__file__).with_name('figures_limbs.py').read_text())
exec(Path(__file__).with_name('figures_edge.py').read_text())

# Every colour is a value of the Zone palettes of Sector II (zonePalettes.ts), or the same hue lighter or darker: the iron is the metal
# of the forge, dark. One seam per body.
iron=paint('Burnt iron','2c2e31',.58,.5)
soot=paint('Rubber','1d1a18',.86,.02)
ash=paint('Ash steel','4f5357',.6,.4)
steel=paint('Bare edge','9aa2aa',.36,.85)
slag=paint('Slag crust','3a322b',.95,.05)
scale=paint('Heat scale','5e3c2b',.72,.35)
hide=paint('Burnt hide','30271d',.9,.0)
char=paint('Charred cloth','332c2a',.97,0)
fluid=paint('Ferrofluid','181614',.1,.6)
sodium=paint('Sodium seam','d69a50',.3,0,1)
molten=paint('Molten seam','b8683e',.3,0,1)

def hand(key):
    """The cutter: a welded cowl, a wedge for a face with one seam, and a hooked torch where the right hand was."""
    figure(key)
    carcass(soot,iron,hide,1,1,4)
    on('hips')
    with fine(): shell(iron,[(1090,122,96,0,-4),(1158,104,84,0,-6)],-3.1,3.1,9,14,name='Belt')
    rags(char,[(1.35,420,120,None),(2.3,560,150,hide),(3.2,640,170,None),(4.4,520,140,None)])
    with fine(): rags(char,[(.5,300,96,hide),(5.0,350,110,hide),(5.8,240,80,None)])
    on('chest')
    # Two broken halves of a breastplate, bolted over the ribs.
    shard(ash,[(6,1742,66),(150,1764,24),(196,1650,30),(120,1520,84),(20,1470,98)],18,'Breastplate')
    shard(iron,[(-10,1700,84),(-34,1560,104),(-120,1500,80),(-190,1610,34),(-140,1740,34)],18,'Breastplate')
    blade(steel,[(20,1478,112),(8,1600,100),(4,1736,80)],[8,18,6],10)
    # The heavy left shoulder, three roofs deep. The right one is a torn stump of plate.
    with core():
        for i,(m,up,l,w) in enumerate(((ash,.34,430,260),(iron,-.12,440,280),(iron,-.62,400,250))): fragment(m,(70+i*26,1850-i*36,-10),(1,up,-.12),l,w,30,(-up,1,.75-i*.1),i,steel)
    with core(): pauldron(-1,(iron,),120,1846,170,150,140,edge=steel)
    for x,y,z,l in ((210,1900,-90,190),(300,1860,-110,150)): horn(steel if l>200 else iron,[(x,y-30,z),(x+l*.2,y+l*.5,z-l*.3),(x+l*.5,y+l,z-l*.7)],[24,17,2],4,'Barb')
    # The cowl: folded plate, open in front, drawn out to a point behind.
    with core():
        shell(iron,[(1770,206,150,0,-40,1.0,5.28),(1886,146,158,0,2,.78,5.5),(2010,120,164,0,4,.66,5.62),(2096,74,140,0,-16,.55,5.73),(2140,10,60,0,-70,.5,5.78)],0,1,8,18,True,'Cowl')
        blade(ash,[(0,2060,118),(0,2128,20),(0,2130,-160),(0,2060,-340)],[4,22,34,3],34,(1,0,0),'Cowl ridge')
    # Gas on the back: two angular flasks, hoses that feed the torch.
    for x,h,m in ((-84,250,slag),(40,320,iron)): prow(m,[(1430,40,-110,-230),(1470,66,-100,-262),(1430+h,66,-120,-270),(1490+h,30,-150,-230)],'Flask')
    horn(iron,[(110,1560,-190),(190,1790,-300),(210,2040,-420)],[26,24,8],5,'Flue')
    horn(iron,[(130,1500,-180),(260,1660,-280),(330,1840,-400)],[22,20,5],5,'Flue')
    with fine(): cable(hide,[(-90,1500,-240),(-250,1560,-190),(-300,1700,-70),(-230,1740,10)],17,5)
    with fine(): cable(scale,[(-60,1470,-230),(-210,1440,-190),(-250,1600,-60)],12,4)
    on('head')
    with core(): prow(soot,[(1812,40,96,-50),(1880,76,140,-80),(1944,86,160,-90),(2030,78,140,-90),(2080,40,80,-70)],'Skull')
    with core():
        shard(ash,[(8,1826,128),(66,1870,112),(88,1950,88),(74,2040,84),(10,2056,154),(12,1940,186)],16,'Weld mask')
        shard(iron,[(-8,1800,130),(-10,1940,190),(-8,2050,158),(-72,2030,90),(-88,1940,92),(-60,1850,112)],16,'Weld mask')
    seam(sodium,[(-4,1880,176),(-2,1950,204),(0,2010,190),(2,2056,164)],30,20)
    with fine():
        for y in (1850,1872): block(soot,40,y,132,40,8,14,0,-.4,'Vent')
    limb_arm(1,soot,iron,hide,46)
    shell(iron,[(-280,46,56,0,0,.5,2.6),(-140,66,78,0,0,.1,3.0),(24,70,84,0,0,.6,2.4)],0,1,5,16,True,'Vambrace')
    blade(steel,[(74,-250,-20),(88,-90,-40),(84,80,-84),(60,190,-130)],[10,44,50,3],14,(0,.3,1),'Elbow blade')
    talons(iron,soot,length=240)
    limb_arm(-1,soot,iron,hide,46)
    # The torch: a lance of two pipes in place of the hand, with a claw to hold what it cuts.
    with core():
        hull(iron,[[(-44,-120,-60),(52,-120,-60),(52,-120,64),(-44,-120,64)],[(-58,-240,-78),(66,-240,-78),(66,-240,84),(-58,-240,84)],[(-52,-470,-60),(56,-470,-60),(56,-470,76),(-52,-470,76)]],'Torch head')
        horn(ash,[(6,-450,10),(10,-600,10),(4,-780,14)],[44,32,24],6,'Lance')
        blade(ash,[(44,-260,60),(58,-460,170),(40,-700,230),(10,-880,150),(0,-930,-10)],[70,104,96,60,3],24,(0,.4,1),'Hook')
    horn(scale,[(5,-730,13),(2,-810,14)],[32,18],6,'Burnt nozzle')
    with fine(): blade(steel,[(58,-440,226),(40,-700,276),(10,-892,176),(0,-934,-8)],[6,14,14,2],14,(0,.4,1),'Ground edge')
    horn(iron,[(20,-300,-70),(16,-470,-104),(6,-640,-30)],[24,24,16],5,'Gas pipe')
    with fine(): horn(iron,[(-20,60,-80),(-34,-140,-104),(-10,-380,-60)],[20,24,14],5,'Pipe')
    with fine(): cable(hide,[(10,150,-90),(60,20,-130),(50,-160,-96)],14,4)
    for side in (1,-1):
        limb_leg(side,char,soot,iron,76,48,2)
        with fine(): cuisse(iron if side>0 else ash,76)
        on('lowerleg',side)
        greave(iron,steel if side>0 else scale,47)
        on('foot',side)
        sabaton(iron,steel,46)

def smelter(key):
    """The furnace priest: a long mask split from chin to crown over a burning seam, flues for a spine, a burnt apron in strips."""
    figure(key)
    carcass(soot,ash,hide,.92,.95,6)
    on('hips')
    with fine(): shell(scale,[(1100,112,90,0,-4),(1136,104,84,0,-6)],-3.1,3.1,9,11,name='Belt')
    # The apron and the coat are burnt into strips that nearly touch the floor.
    with core(): rags(hide,[(.0,700,130,None),(.95,820,150,char),(2.35,900,190,char),(3.15,860,180,None),(3.95,920,190,char),(5.3,800,150,char)],10)
    with fine(): rags(hide,[(1.6,720,150,None),(4.7,700,150,None)],10)
    for a,l in (() if crowd else ((.35,470),(5.9,540))): rags(scale,[(a,l,34,None)],12)
    on('chest')
    # A grate instead of a heart: scaled bars behind the open ribs.
    for i in range(4): blade(scale if i%2 else iron,[(-60,1484+i*52,74),(0,1474+i*52,98),(60,1484+i*52,74)],[14,24,14],12,(0,1,0),'Grate')
    shard(iron,[(14,1760,50),(140,1786,10),(214,1690,10),(150,1610,56),(40,1660,86)],16,'Clavicle plate')
    shard(iron,[(-14,1760,50),(-46,1650,86),(-160,1590,52),(-210,1700,10),(-134,1786,10)],16,'Clavicle plate')
    with core(): pauldron(1,(iron,ash),110,1860,250,220,140,(-24,96),190,steel)
    with core(): pauldron(-1,(ash,),110,1850,200,220,130,(0,0),130,steel)
    # Flues: six, no two alike, cut off at a slant or drawn out to a point.
    with core():
        for x,y,ax,l,r,m in ((-60,1740,(-.34,.86,-.5),560,30,iron),(56,1760,(.16,.95,-.4),470,34,scale),(120,1680,(.55,.7,-.6),500,27,iron),(-130,1640,(-.72,.5,-.62),430,25,ash),(80,1560,(.6,.28,-.8),360,22,iron),(-50,1530,(-.3,.16,-.95),300,24,scale)):
            o,d=Vector((x,y,-110)),Vector(ax).normalized()
            horn(m,[tuple(o-d*50),tuple(o+d*l*.5+Vector((0,0,-26))),tuple(o+d*l)],[r,r*.86,4],5,'Flue')
    for x,y,z in ((-60,1790,-150),(56,1810,-140)): block(steel,x,y,z,84,20,84,5,.3 if x<0 else -.1,'Clamp')
    column(ash,[(0,1470,-130),(0,1580,-140),(0,1690,-144)],(34,40),iron,150)
    # A collar of three splinters holds the head like a socket.
    for a,h in ((1.75,210),(2.9,250),(4.55,180)) if crowd else ((.95,130),(1.75,210),(2.6,250),(3.7,230),(4.55,180),(5.33,140)):
        s,c=sin(a),cos(a)
        shard(iron,[(120*s-50*c,1790,-24+100*c+50*s),(120*s+50*c,1790,-24+100*c-50*s),(150*s+24*c,1800+h*.7,-30+134*c-24*s),(158*s,1800+h,-34+142*c)],14,'Collar splinter')
    on('head')
    sink(56,30)
    with core(): prow(soot,[(1780,26,104,-20),(1860,66,140,-60),(1950,82,150,-90),(2060,66,120,-96),(2140,28,56,-80)],'Skull')
    with core():
        shard(ash,[(20,1762,138),(56,1840,134),(88,1950,92),(66,2070,76),(26,2140,74),(18,2040,146),(20,1920,178)],18,'Mask half')
        shard(iron,[(-20,1792,146),(-20,1920,178),(-18,2050,142),(-28,2170,60),(-74,2060,66),(-90,1940,88),(-70,1870,120)],18,'Mask half')
    seam(molten,[(0,1786,138),(0,1910,176),(0,2020,156),(0,2120,92)],38,16)
    for side in (1,-1):
        limb_arm(side,soot,ash if side<0 else iron,hide,42)
        on('upperarm',side)
        rags_at=((-60,150),(-180,190)) if side<0 and not crowd else ((-120,210),)
        for y,l in rags_at: blade(char,[(34,y,-10),(66,y-l*.5,-60),(60,y-l,-120)],[70,56,4],8,(0,.2,1),'Sleeve strip')
        on('lowerarm',side)
        shell(iron,[(-290,40,50,0,0,.7,2.4),(-130,58,70,0,0,.2,2.9),(30,60,74,0,0,.7,2.3)],0,1,5,15,True,'Vambrace')
        for i in range(3): horn(scale if i==1 else iron,[(50,-40-i*76,-30),(110,-10-i*76,-90),(140,60-i*70,-150)],[15,12,2],4,'Spur')
        talons(ash if side>0 else iron,soot,length=300 if side>0 else 250,w=20)
    for side in (1,-1):
        limb_leg(side,soot,soot,iron,62,42)
        on('lowerleg',side)
        greave(iron,scale,42,90)
        on('foot',side)
        sabaton(iron,ash,42)

def brute(key):
    """The press: a wedge of iron with the head sunk below its collar. One arm is a hydraulic jaw."""
    figure(key)
    carcass(soot,iron,hide,1.4,1.4,3)
    on('hips')
    with fine(): shell(iron,[(1080,186,140,0,0),(1176,160,122,0,0)],-3.1,3.1,9,18,name='Belt')
    for s in (-1,1): shard(iron if s>0 else ash,[(s*120,1150,120),(s*250,1120,20),(s*286,880,10),(s*200,770,80),(s*110,900,170)],22,'Tasset')
    if not crowd:
        for s in (-1,1): shard(iron,[(s*130,1150,-110),(s*240,1120,-20),(s*260,900,-60),(s*150,800,-150)],20,'Tasset')
    with fine(): rags(hide,[(-.1,420,150,None),(.35,300,90,char),(2.9,440,190,None),(3.6,360,160,char)],14)
    on('chest')
    with core(): prow(iron,[(1376,150,120,-130),(1500,250,196,-190),(1660,322,214,-250),(1800,300,150,-280),(1890,190,40,-260)],'Hull',.62)
    # Cracked plates of slag have cooled onto the breast.
    shard(ash,[(14,1530,214),(16,1700,226),(190,1760,150),(276,1640,120),(200,1500,150)],30,'Breast slab')
    shard(ash,[(-14,1560,218),(-150,1510,176),(-270,1600,122),(-230,1720,140),(-20,1690,226)],30,'Breast slab')
    shard(slag,[(-10,1400,160),(-150,1440,120),(-190,1520,150),(-20,1540,208)],24,'Belly slab')
    shard(slag,[(16,1390,160),(24,1512,206),(176,1480,140),(130,1410,110)],24,'Belly slab')
    for x0,x1,y in ((-120,-40,1460),(-150,-50,1490)): blade(scale,[(x0,y,186),(x1,y-14,216)],[4,16],14,(0,1,0),'Heat crack')
    # The heavy shoulder is a crust: roofs of plate under splinters of slag.
    with core(): pauldron(1,(ash,iron,iron),170,1960,330,250,230,(30,92),0,steel)
    with core(): pauldron(-1,(iron,iron),170,1920,250,220,210,(24,84),0,steel)
    with core():
        for x,y,z,l,a,w in ((180,1950,-180,360,.12,104),(360,1880,-110,260,.65,90),(90,1930,-250,300,-.05,90),(250,1930,-90,300,.35,96),(320,1860,60,170,.6,80))[:3 if crowd else 5]:
            fragment(slag,(x-l*a*.3,y-80,z),(a*1.2,1,-.42),l+90,w*1.7,58,(-.25,.4,1),int(l/20))
    # Flues on the other side, torn open.
    for x,z,l in ((-90,-250,300),(-190,-240,250),(-280,-200,190)): horn(iron if l!=250 else scale,[(x,1780,z),(x*1.12,1780+l*.7,z-60),(x*1.25,1790+l,z-130)],[44,42,12],6,'Flue')
    column(iron,[(0,1480,-250),(0,1620,-286),(0,1760,-300)],(44,56),steel,150)
    # The collar: walls that stand higher than the eyes.
    with core():
        for s,h in ((-1,2020),(1,2050)):
            shard(iron,[(s*40,1800,210),(s*170,1810,170),(s*206,h-40,90),(s*150,h-60,150),(s*70,1900,224)],26,'Collar wall')
            shard(ash,[(s*170,1810,170),(s*230,1830,-90),(s*190,h+30,-120),(s*204,h-36,90)],26,'Collar wall')
        shard(iron,[(-220,1840,-110),(220,1840,-110),(150,2070,-170),(20,2110,-190),(-140,2050,-170)],28,'Collar wall')
    with fine(): cable(hide,[(-150,1420,170),(-300,1430,130),(-350,1580,-20),(-280,1700,-190)],26,5)
    on('head')
    # Low between the walls: a blunt ram with one seam off the middle.
    with core(): prow(iron,[(1776,60,150,-40),(1850,102,196,-70),(1920,110,206,-80),(1990,92,170,-80),(2030,40,90,-60)],'Ram skull')
    shard(ash,[(10,2006,160),(12,1920,226),(92,1920,150),(84,1984,130)],20,'Brow plate')
    shard(slag,[(-10,1800,170),(-10,1880,218),(-104,1900,120),(-74,1800,110)],20,'Jaw plate')
    seam(molten,[(-22,1890,206),(-24,1944,214),(-20,1990,186),(-12,2020,140)],40,30)
    with core():
        shoulder_arm(1,soot,iron,82)
        shoulder_arm(-1,soot,iron,82)
    for side in (1,-1):
        on('upperarm',side)
        with fine(): shell(iron,[(-280,84,96,0,-6,.4,2.8),(-120,104,118,0,0,0,3.1),(20,100,112,0,0,.2,3.0)],0,1,5,20,name='Arm plate')
    lower_arm_core=lambda s:(on('lowerarm',s),pin(iron,0,0,0,62,150,'x',8,'Elbow'))
    lower_arm_core(1)
    with core(): prow(iron,[(-330,52,70,-60),(-180,96,120,-90),(-40,100,122,-90),(40,60,80,-60)],'Vambrace')
    for i in range(3): horn(steel,[(70,-60-i*86,-60),(150,-20-i*86,-120),(190,70-i*80,-190)],[24,20,3],4,'Spur')
    talons(steel,soot,-320,3,250,30,90)
    lower_arm_core(-1)
    # The jaw: two wedges on four pistons, wider than the chest is deep.
    with core():
        hull(ash,[[(-96,-60,-110),(120,-60,-110),(120,-60,110),(-96,-60,110)],[(-130,-190,-150),(156,-190,-150),(156,-190,150),(-130,-190,150)],[(-120,-290,-140),(146,-290,-140),(146,-290,140),(-120,-290,140)]],'Press block')
        for z,m in ((1,iron),(-1,iron)):
            hull(m,[[(-110,-280,z*36),(136,-280,z*36),(136,-280,z*150),(-110,-280,z*150)],[(-124,-440,z*110),(150,-440,z*110),(150,-440,z*230),(-124,-440,z*230)],[(-90,-640,z*52),(116,-640,z*52),(110,-640,z*120),(-84,-640,z*120)],[(-60,-730,z*6),(86,-730,z*6),(82,-730,z*30),(-56,-730,z*30)]],'Jaw')
    for z in (-1,1):
        for x in (106,) if crowd else (-80,106): horn(steel,[(x,-150,z*166),(x,-430,z*236)],[20,16],6,'Piston')
        for x in (() if crowd else (-70,14,98)): horn(steel,[(x,-600,z*62),(x,-700,z*16),(x,-770,-z*30)],[26,20,3],4,'Jaw tooth')
    horn(scale,[(20,-30,-130),(24,-260,-170),(10,-420,-200)],[30,30,20],6,'Hot pipe')
    for side in (1,-1):
        limb_leg(side,char,soot,iron,116,78,3)
        on('upperleg',side)
        with fine(): cuisse(iron if side<0 else ash,112,.2)
        on('lowerleg',side)
        greave(iron,steel,80,120,-430)
        with fine(): shard(slag,[(40,-120,124),(96,-140,60),(92,-330,50),(44,-300,110)],18,'Shin crust')
        on('foot',side)
        sabaton(iron,steel,82,204,-104,74)

def hound(key):
    """The ferrofluid hound: an open cage of ribs around black fluid, a jaw of slag, haunches driven by pistons. It runs on
    all fours, so in this standing pose up is forward: the back is at -z, the belly at +z."""
    figure(key,short=('rig_medium','anim_hound'))
    on('hips')
    loft(fluid,[(330,50,46,0,-30),(430,92,96,0,-36),(560,96,104,0,-34),(640,78,84,0,-30)],8,name='Pelvis')
    for s in (-1,1): shard(iron if s>0 else ash,[(s*20,650,-150),(s*130,600,-110),(s*168,470,-60),(s*96,390,-120),(s*20,440,-170)],18,'Hip blade')
    column(iron,[(0,420,-140),(0,520,-154),(0,620,-156)],(32,36),steel,120)
    horn(soot,[(0,420,-130),(18,300,-216),(-20,180,-320),(14,96,-440)],[30,24,18,14],5,'Tail')
    with core(): horn(iron,[(14,96,-440),(22,54,-560),(2,40,-720)],[14,11,1.5],4,'Tail end')
    with fine():
        for y,z,l in ((250,-270,90),(150,-370,120),(84,-480,80)): horn(steel,[(0,y,z),(10,y-l*.5,z-l*.3),(4,y-l*.5,z-l)],[12,9,1.5],4,'Tail barb')
    on('chest')
    with core(): loft(fluid,[(540,64,66,0,-40),(700,72,70,0,-40),(900,92,86,0,-30),(1100,118,112,0,-30),(1240,86,90,0,-20)],8,name='Black core')
    with core(): loft(iron,[(560,30,30,0,-150),(900,42,40,0,-184),(1160,50,46,0,-180),(1270,34,34,0,-130)],5,name='Spine')
    # The cage stands open: long ribs that do not meet, two of them broken off.
    cage(ash,[(650,120,96,-150,-30),(750,142,120,-164,-34),(850,162,138,-172,-38),(950,178,150,-178,-42),(1060,186,150,-178,-46)],r=(20,8),gap=.24,skip=((1,1),(3,-1)))
    horn(ash,[(18,780,-164),(110,770,-126),(146,752,-40)],[16,18,4],4,'Broken rib')
    horn(ash,[(-18,980,-178),(-130,968,-140),(-176,946,-30)],[16,20,4],4,'Broken rib')
    with fine(): cable(hide,[(60,640,90),(84,860,120),(70,1080,110)],14,4)
    # Shoulder roofs, one torn away.
    shard(iron,[(20,1250,-176),(170,1230,-120),(230,1100,-60),(150,960,-130),(24,1010,-214)],22,'Shoulder blade')
    shard(ash,[(-20,1250,-176),(-24,1090,-214),(-140,1050,-160),(-216,1160,-70),(-160,1240,-120)],22,'Shoulder blade')
    # Spines along the back, longest over the shoulders, all raked towards the tail.
    for x,y,l,w,m in ((0,1210,330,64,iron),(-66,1120,250,50,steel),(60,1080,300,58,iron),(-6,990,350,66,iron),(-74,900,200,44,iron),(56,850,240,50,steel),(0,750,220,46,iron),(-40,640,140,34,iron)):
        if not crowd or l>240: blade(m,[(x,y,-140),(x*1.5,y-l*.34,-160-l*.46),(x*1.7,y-l*.8,-170-l*.74)],[w,w*.7,3],20,(0,1,0),'Dorsal blade')
    on('head')
    with core(): pin(soot,0,1270,-10,72,140,'y',7)
    def cut(z,w,top,low,x=0): return [(x,top,z),(x+w*.6,top-10,z),(x+w,(top+low)/2,z),(x+w*.7,low,z),(x-w*.7,low,z),(x-w,(top+low)/2,z),(x-w*.6,top-10,z)]
    # A short skull that ends in a hook. Below it the jaw is split: two blades of slag that spread apart.
    with core(): hull(iron,[cut(-130,56,1476,1376),cut(0,116,1520,1366)]+([] if crowd else [cut(120,96,1494,1372)])+[cut(236,52,1440,1356),cut(318,7,1352,1286)],'Skull')
    for s in (-1,1):
        k=1 if s<0 else .84
        with core(): blade(slag,[(s*58,1330,-50),(s*112,1262,70),(s*128,1214,200*k),(s*92,1204,330*k),(s*58,1262,430*k)],[96,112,92,62,3],34,(0,1,-.2),'Jaw blade')
        with fine(): blade(steel,[(s*116,1318,74),(s*132,1262,200*k),(s*96,1238,326*k),(s*58,1268,428*k)],[4,13,11,2],24,(0,1,-.2),'Ground edge')
        shard(ash if s<0 else iron,[(s*10,1536,-70),(s*104,1500,-30),(s*126,1446,60),(s*76,1462,190),(s*8,1470,240),(s*10,1524,90)],14,'Brow blade')
        horn(steel,[(s*84,1470,-70),(s*124,1496,-210),(s*(112 if s<0 else 140),1540 if s<0 else 1500,-370 if s<0 else -270)],[26,20,3],4,'Horn')
    # Two slits that do not match.
    blade(molten,[(40,1512,150),(72,1500,96),(98,1478,44)],[3,13,3],18,(0,1,0),'Slit')
    blade(molten,[(-64,1508,96),(-94,1488,44)],[3,11],18,(0,1,0),'Slit')
    with fine(): cable(hide,[(76,1330,20),(110,1260,-10),(90,1180,20)],16,4)
    for side in (1,-1):
        on('upperarm',side)
        pin(iron,0,0,0,56,130,'x',8,'Shoulder joint')
        horn(soot,[(0,30,0),(4,-120,0),(0,-250,4)],[60,52,40],6,'Upper leg')
        shell(ash if side>0 else iron,[(-210,46,60,0,0,.9,2.2),(-90,80,92,0,0,.1,3.0),(70,86,100,0,0,.3,2.8)],0,1,5,17,name='Shoulder plate')
        horn(steel,[(-40,-20,52),(-34,-230,44)],[15,13],5,'Piston')
        on('lowerarm',side)
        pin(steel,0,0,0,40,104,'z',7,'Elbow')
        horn(soot,[(0,14,0),(6,-160,0),(8,-396,0)],[44,38,28],6,'Fore leg')
        prow(iron,[(-380,30,46,-20),(-180,48,66,-10),(-20,50,72,-10),(90,8,30,-60)],'Fore plate')
        horn(steel,[(40,-10,-20),(110,70,-60),(120,170,-130)],[22,17,2],4,'Elbow spur')
        with core(): block(iron,34,-418,0,116,56,104,14,0,'Paw')
        for z in (-36,0,36): horn(steel,[(70,-414,z),(130,-410,z*1.3),(176,-446,z*1.5)],[18,16,2],4,'Claw')
        on('upperleg',side)
        with core(): horn(soot,[(-6,60,0),(0,-60,6),(0,-236,10)],[74,70,40],7,'Haunch')
        shard(iron if side>0 else ash,[(66,90,-70),(84,60,70),(92,-90,96),(70,-210,20),(80,-90,-80)],20,'Haunch plate')
        horn(steel,[(30,20,-84),(30,-120,-104)],[26,24],6,'Ram')
        horn(iron,[(30,-100,-102),(16,-236,-60)],[15,13],5,'Ram rod')
        on('lowerleg',side)
        pin(steel,0,0,0,36,96,'x',7,'Knee')
        horn(soot,[(0,6,0),(0,-120,-14),(0,-244,-6)],[42,34,32],6,'Hind leg')
        with fine(): blade(ash,[(0,-20,50),(0,-120,40),(0,-220,34)],[60,54,20],18,(1,0,0),'Shin blade')
        with core(): block(iron,0,-262,22,104,60,142,14,0,'Hind paw')
        for x in (-34,0,34): horn(steel,[(x,-262,80),(x*1.2,-262,130),(x*1.3,-289,172)],[17,15,2],4,'Claw')

def drone(key):
    """The ripper: a hanging wedge of furnace plate with three hooked talons. Millimetres of the world, the floor at 0."""
    figure(key,True)
    on_node('body',(0,1330,0))
    def cut(z,w,top,low,x=0): return [(x,top,z),(x+w*.55,top*.62,z),(x+w,0,z),(x+w*.5,low*.8,z),(x,low,z),(x-w*.5,low*.8,z),(x-w,0,z),(x-w*.55,top*.62,z)]
    with core(): hull(iron,[cut(-300,80,60,-40),cut(-180,170,120,-90),cut(20,210,150,-130),cut(190,120,110,-100),cut(330,8,14,-26)],'Wedge')
    # Two halves of a hood that no longer close, one bent up.
    with core():
        tent(ash,(14,130,210),(300,46,-250),(16,40,330),(240,-20,120),(20,176,-220),(210,130,-360),'Hood half')
        tent(iron,(-14,140,190),(-400,150,-320),(-18,40,320),(-270,-10,90),(-20,186,-200),(-250,190,-420),'Hood half')
    blade(steel,[(20,44,336),(150,18,226),(244,-22,118),(306,40,-250)],[6,22,24,4],12,(0,1,0),'Bare edge')
    blade(steel,[(-22,44,326),(-170,20,206),(-274,-12,88),(-408,146,-324)],[6,22,24,4],12,(0,1,0),'Bare edge')
    seam(sodium,[(0,152,150),(0,96,262),(0,14,346),(0,-60,270)],34,22)
    # Plates that came loose, rivet teeth along the bent rim, tendons that hold the hood.
    with fine():
        for i in range(5): horn(steel,[(-250-i*30,30+i*26,60-i*78),(-300-i*32,-6+i*28,66-i*82),(-318-i*34,-64+i*30,40-i*86)],[15,13,2],4,'Rim tooth')
        for i in range(4): horn(steel,[(236+i*14,0+i*8,60-i*80),(268+i*15,-50+i*8,52-i*84)],[14,2],4,'Rim tooth')
        shard(scale,[(40,152,60),(130,124,30),(150,120,-90),(60,164,-110)],12,'Loose plate')
        shard(slag,[(-60,176,-20),(-190,156,-60),(-230,172,-190),(-90,190,-170)],14,'Loose plate')
        column(ash,[(0,-60,-120),(0,-20,-200),(0,40,-270)],(40,26),steel,110)
        for s in (-1,1): horn(steel,[(s*70,-40,150),(s*110,-150,60),(s*60,-190,-60)],[14,18,10],5,'Under rib')
    # Under the hood: a black grate and what burns behind it.
    for i in range(4): horn(scale if i%2 else ash,[(-150+i*12,-10,130-i*100),(0,-150+i*8,140-i*104),(150-i*12,-10,130-i*100)],[13,18,13],4,'Grate')
    cable(hide,[(-120,-40,80),(-90,-190,20),(40,-200,-60),(110,-60,-160)],18,5)
    cable(hide,[(120,-20,100),(130,-170,10),(20,-160,-120)],13,4)
    with core():
        for x,y,l,k,m in ((-70,110,300,.5,iron),(60,120,360,.34,scale),(0,150,430,.62,iron),(-140,70,220,.3,ash),(140,60,240,.42,iron)):
            horn(m,[(x,y-40,-180),(x*1.3,y+l*k*.4,-180-l*.5),(x*1.6,y+l*k,-180-l*.8)],[30,24,3],5,'Flue')
    for j,(x,z,a,l,m) in enumerate(((150,70,.5,560,iron),(-160,40,-.7,500,ash),(10,-190,3.0,470,iron))):
        on_node(f'talon{j+1}',(x,1270,z),a,dict(type='swing',axis=[1,0,0],speed=round(1.5+.23*j,2),amplitude=.16))
        pin(steel,0,0,0,34,90,'x',7,'Hinge')
        with core():
            horn(m,[(0,10,-10),(0,-l*.2,70),(0,-l*.42,96)],[34,30,24],5,'Upper talon')
            blade(m,[(0,-l*.38,100),(0,-l*.66,84),(0,-l*.86,20),(0,-l,-110)],[76,72,50,3],26,(0,.3,1),'Hook')
        blade(steel,[(0,-l*.42,136),(0,-l*.68,118),(0,-l*.88,44),(0,-l,-104)],[14,22,20,3],14,(0,.3,1),'Ground edge')
        horn(steel,[(24,20,-40),(26,-l*.3,20)],[15,12],5,'Piston')

publish(dict(foundry_hand=hand,foundry_smelter=smelter,slag_brute=brute,ferrofluid_hound=hound,sodium_arc_drone=drone))
