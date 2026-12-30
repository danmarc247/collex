"""Sector I: the street crew of the corroded blocks. Run blender -b -t 2 -P scripts/blender/figures_sector1.py,
then node scripts/forge-figures.mjs noir_standin noir_runner noir_enforcer noir_heretic noir_drone.
One body only: add -- noir_runner to the first command. README.md explains the bench and the rules for new bodies.

Scrap that learned to hunt: cold steel, rust and wet cloth, mostly matte. Torn plates keep a bright edge.
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())
exec(Path(__file__).with_name('figures_limbs.py').read_text())
exec(Path(__file__).with_name('figures_edge.py').read_text())

# Every colour is a value of the Zone palettes of Sector I (zonePalettes.ts), or the same hue lighter or darker. One seam per body.
graphite=paint('Graphite','2b3036',.6,.45)
soot=paint('Rubber','1b1e22',.84,.02)
nickel=paint('Scratched steel','8b9096',.44,.8)
ash=paint('Ash enamel','70767c',.62,.14)
linen=paint('Dirty linen','57564e',.95,0)
serge=paint('Coat cloth','34383c',.95,0)
oxide=paint('Dark steel','3b4046',.78,.3)
copper=paint('Coil wire','5a6066',.5,.66)
crimson=paint('Crimson seam','a84656',.3,0,1)
amber=paint('Amber seam','b88a46',.3,0,1)

def standin(key):
    """The stand-in: a rain cape in shreds over one arm, scrap on the other shoulder, rebar where the fingers were."""
    figure(key)
    carcass(soot,graphite,oxide,1,1,5,skip=((1,-1),))
    on('hips')
    with fine(): shell(oxide,[(1096,120,96,0,-4),(1150,106,86,0,-6)],-3.1,3.1,9,12,name='Belt')
    rags(serge,[(1.4,380,150,None),(2.2,640,180,None),(3.1,560,190,None),(4.0,680,180,None)],10)
    with fine(): rags(linen,[(.1,430,110,None),(-.6,260,90,serge),(4.9,330,120,None)],9)
    on('chest')
    shard(graphite,[(10,1744,64),(150,1770,20),(204,1680,16),(120,1560,82),(16,1500,102)],18,'Breastplate')
    shard(oxide,[(-12,1700,82),(-30,1560,104),(-130,1520,74),(-190,1640,26),(-140,1750,26)],16,'Breastplate')
    # The left shoulder is stacked street scrap, the lowest leaf torn into two points.
    with core(): pauldron(1,(ash,graphite),130,1890,250,180,180,(40,84),-20,nickel)
    with core():
        for x,z,l in ((330,70,190),(390,-60,240)): blade(graphite,[(x-40,1700,z),(x,1640,z*1.1),(x+34,1700-l,z*1.2)],[120,96,4],16,(.1,0,1),'Torn leaf')
    # The cape lies over the right arm only: strips with gaps, longest behind.
    with core():
        for a,l,w in ((-1.95,420,170),(-2.45,690,170),(-2.95,860,180),(2.95,600,170)):
            s,c=sin(a),cos(a)
            blade(linen,[(120*s-20,1840,80*c-40),(290*s-20,1740,170*c-46),(320*s-20,1760-l*.6,206*c-60),(300*s-20,1790-l,214*c-90)],[w*.9,w*1.1,w*.8,5],11,(c,0,-s),'Rain cape')
    with core(): pauldron(-1,(linen,),110,1850,220,190,170)
    # The load on the back: a split case and bent bars.
    with core(): prow(graphite,[(1420,70,-100,-230),(1480,130,-90,-290),(1690,130,-100,-300),(1760,80,-110,-240)],'Pack')
    shard(oxide,[(-90,1690,-304),(70,1710,-304),(100,1540,-300),(-40,1470,-296)],14,'Pack plate')
    with core():
        for x,l,b in ((-90,520,-.3),(20,420,.1),(100,600,.34)): horn(nickel if b==.1 else oxide,[(x,1640,-230),(x+l*b*.4,1700+l*.4,-270),(x+l*b*1.2,1700+l*.72,-330)],[13,13,9],4,'Rebar')
    # A torn collar, open in front.
    with core():
        for s,h in ((1,1960),(-1,1930)): shard(serge,[(s*44,1790,104),(s*130,1800,40),(s*158,h-20,-30),(s*120,h,-90),(s*96,1890,70)],14,'Collar')
    cable(soot,[(80,1700,-200),(190,1850,-150),(120,1930,-90)],14,5)
    on('head')
    sink(50,34)
    with core(): prow(soot,[(1800,40,110,-40),(1870,80,146,-76),(1950,88,152,-92),(2050,74,120,-92),(2096,34,50,-70)],'Skull')
    # Three slices of plate that no longer line up.
    with core():
        shard(ash,[(-66,1806,96),(4,1800,146),(74,1850,112),(84,1912,96),(10,1906,176),(-78,1886,112)],15,'Jaw slice')
        shard(graphite,[(-14,1916,176),(-90,1922,84),(-92,2004,64),(-30,2000,146)],15,'Eye slice')
        shard(ash,[(4,1926,178),(88,1930,86),(82,2040,54),(30,2094,64),(-54,2070,64),(-70,2016,84),(2,2008,150)],15,'Brow slice')
    with core(): blade(crimson,[(-22,1944,170),(-40,1962,146),(-60,1976,114)],[4,20,3],22,(0,1,0),'Torn slit')
    limb_arm(1,soot,graphite,oxide,46)
    shell(graphite,[(-280,44,54,0,0,.6,2.6),(-130,64,76,0,0,.1,3.0),(30,68,82,0,0,.7,2.4)],0,1,5,15,True,'Vambrace')
    talons(graphite,soot,length=230)
    limb_arm(-1,soot,oxide,linen,46)
    # Bent rebar for a hand, no two bars of one length.
    with core():
        for z,l,b,m in ((-54,470,-20,nickel),(0,600,50,oxide),(52,420,110,nickel)): horn(m,[(0,-220,z*.6),(16,-300-l*.3,z*1.3),(4,-300-l*.7,z*1.5+b*.4),(-30,-300-l,z*1.4+b)],[15,16,14,2],4,'Rebar claw')
    block(soot,0,-300,0,64,90,120,14,0,'Clamp')
    for side in (1,-1):
        limb_leg(side,serge,soot,graphite,74,47,2)
        with fine(): cuisse(graphite if side>0 else oxide,74)
        on('lowerleg',side)
        greave(ash if side<0 else graphite,nickel,46,100)
        on('foot',side)
        sabaton(graphite,nickel,45)

def runner(key):
    """The runner: armour like torn feathers on one shoulder only, rags behind it, a head like an arrow, one folded blade."""
    figure(key)
    carcass(soot,graphite,oxide,.84,.9,6)
    on('hips')
    for s in (-1,1): shard(graphite,[(s*66,1130,46),(s*140,1110,0),(s*170,900,-50),(s*112,840,20),(s*90,980,70)],14,'Hip blade')
    # Two torn tails make the outline long when it runs.
    with core():
        for x,l,z,m in ((-46,330,-560,linen),(50,520,-400,serge)): blade(m,[(x,1130,-66),(x*1.4,1120-l*.4,z*.4),(x*1.9,1120-l*.8,z*.76),(x*1.7,1120-l,z)],[96,110,70,4],9,(1,0,0),'Tail')
    on('chest')
    # A keel in front, like the breast of a bird, split along the ridge.
    for s,m in ((1,graphite),(-1,ash)): shard(m,[(s*6,1420,92),(s*4,1560,140),(s*8,1700,92),(s*116,1716,34),(s*140,1600,36),(s*92,1460,54)],16,'Keel')
    for i,m in enumerate((ash,graphite)): blade(m,[(-30,1500+i*84,136-i*10),(50,1520+i*84,112),(130+i*12,1570+i*84,50),(176+i*14,1640+i*84,-40)],[8,46,56,4],14,(0,1,.12),'Chest claw')
    # Feathers of armour: up, out and back, none like the next.
    with core():
        for i,(l,up,m) in enumerate(((430,.42,ash),(520,.16,graphite),(400,-.12,ash),(300,-.4,oxide))[:3 if crowd else 4]):
            o=Vector((150,1800-i*34,-10)); d=Vector((.8,up,-.62)).normalized()
            blade(m,[tuple(o),tuple(o+d*l*.4+Vector((0,24,0))),tuple(o+d*l*.75+Vector((0,14,-20))),tuple(o+d*l+Vector((0,-20,-60)))],[96,104,66,4],15,(.1,.9,.5),'Feather')
    with core(): pauldron(-1,(ash,),96,1840,200,160,130,edge=nickel)
    with fine():
        for i,(x,l) in enumerate(((-52,250),(0,320),(50,210))): blade(nickel if i==1 else graphite,[(x,1700-i*30,-96),(x*1.2,1690-i*30,-100-l*.5),(x*1.4,1640-i*30,-100-l)],[66,54,3],14,(0,1,0),'Fin')
    on('head')
    sink(40,36)
    # An arrowhead: jaw and brow run to one edge in front, two blades run back from the cheeks.
    with core():
        hull(soot,[[(0,1850,20),(60,1890,-40),(70,1950,-80),(0,2020,-110),(-70,1950,-80),(-60,1890,-40)],[(0,1822,110),(62,1880,84),(74,1940,60),(0,2036,30),(-74,1940,60),(-62,1880,84)],[(0,1826,232),(8,1850,228),(8,1880,222),(0,1902,212),(-8,1880,222),(-8,1850,228)]],'Skull')
        shard(ash,[(8,1896,232),(82,1936,80),(88,1930,-50),(40,1960,-190),(6,2030,-90),(6,2052,20)],14,'Brow half')
        shard(graphite,[(-8,1886,226),(-6,2036,24),(-8,2010,-110),(-46,1950,-150),(-88,1934,-40),(-82,1928,84)],14,'Brow half')
    for s,m,l in ((-1,oxide,290),(1,ash,400)): blade(m,[(s*84,1930,40),(s*92,1936,-110),(s*78,1930,-l*.75),(s*62,1950,-l)],[44,58,36,3],13,(0,1,.1),'Swept blade')
    with core():
        blade(crimson,[(-20,1918,206),(-36,1928,172),(-54,1934,134)],[3,16,3],16,(0,1,0),'Slit')
        blade(crimson,[(-40,1962,126),(-52,1964,96)],[4,11],14,(0,1,0),'Slit')
    limb_arm(1,soot,graphite,oxide,38)
    shell(graphite,[(-280,36,42,0,0,.6,2.5),(-130,50,58,0,0,.2,2.9),(40,52,62,0,0,.7,2.3)],0,1,5,13,True,'Vambrace')
    talons(graphite,soot,length=250,w=17,curl=80)
    limb_arm(-1,soot,nickel,oxide,38)
    # The right arm carries a blade folded back past the elbow.
    with core(): blade(ash,[(40,-330,10),(52,-130,-40),(56,70,-110),(40,300,-240)],[20,84,92,4],20,(0,.3,1),'Folded blade')
    with fine(): blade(nickel,[(40,-326,-2),(52,-140,-84),(56,50,-158),(40,300,-246)],[6,13,13,2],14,(0,.3,1),'Ground edge')
    talons(nickel,soot,length=230,w=17,curl=80)
    for side in (1,-1):
        limb_leg(side,soot,soot,nickel,64,40)
        with fine(): cuisse(graphite if side>0 else ash,66)
        on('lowerleg',side)
        greave(ash if side>0 else graphite,nickel,38,170)
        blade(graphite if side>0 else oxide,[(0,-40,-40),(0,-190,-120),(0,-330,-150),(0,-400,-200)],[34,60,40,3],13,(0,.3,1),'Calf blade')
        on('foot',side)
        sabaton(graphite,nickel,38,204,-58)

def enforcer(key):
    """The enforcer: a riot wall on legs. One arm is a torn door, the other ends in a claw; the head sits below the shoulders."""
    figure(key)
    carcass(soot,graphite,oxide,1.32,1.34,3)
    on('hips')
    with fine(): shell(oxide,[(1080,176,134,0,0),(1172,152,118,0,0)],-3.1,3.1,9,16,name='Belt')
    for s in (-1,1): shard(graphite if s>0 else oxide,[(s*110,1150,116),(s*236,1120,16),(s*262,900,0),(s*190,800,70),(s*104,900,156)],20,'Tasset')
    rags(serge,[(.1,420,170,None),(2.7,560,200,None),(3.5,460,190,None)],12)
    on('chest')
    with core(): prow(graphite,[(1376,142,120,-124),(1500,234,190,-180),(1650,300,206,-226),(1790,280,150,-240),(1880,180,50,-220)],'Hull',.62)
    shard(ash,[(16,1500,216),(18,1690,226),(180,1750,146),(266,1650,104),(190,1490,140)],24,'Breastplate')
    shard(graphite,[(-16,1520,216),(-150,1480,160),(-262,1590,110),(-216,1720,124),(-20,1690,226)],24,'Breastplate')
    with fine():
        for y in (1540,1590,1640): blade(soot,[(-190,y,158),(-120,y+4,196),(-50,y,220)],[4,16,4],18,(0,1,0),'Vent')
    with core(): pauldron(1,(ash,graphite,graphite),170,1945,300,220,216,(28,88),0,nickel)
    with core(): pauldron(-1,(oxide,graphite),170,1915,230,210,200,(24,84),0,nickel)
    # Two tanks on the back, one of them sheared off low.
    with core():
        for x,h,w,m in ((-120,1800,92,graphite),(130,1900,112,oxide)): prow(m,[(1350,w*.6,-200,-330),(1420,w,-180,-380),(h-90,w,-190,-390),(h,w*.7,-230,-370)],'Tank')
    cable(soot,[(150,1700,-250),(270,1600,-160),(236,1480,40),(150,1440,140)],20,5)
    with core():
        for s,h in ((-1,1990),(1,2020)): shard(graphite,[(s*44,1800,196),(s*160,1810,150),(s*196,h-40,60),(s*170,h,-90),(s*120,h-60,130)],24,'Collar wall')
    on('head')
    with core(): prow(graphite,[(1776,56,146,-34),(1850,96,190,-70),(1930,102,196,-80),(2004,84,150,-80),(2040,36,76,-60)],'Sunken helm')
    shard(ash,[(-8,2020,120),(-14,1930,208),(-94,1916,140),(-86,1990,116)],18,'Brow plate')
    shard(oxide,[(8,1794,162),(10,1890,208),(98,1900,132),(72,1810,110)],18,'Jaw plate')
    with core(): blade(amber,[(20,1914,206),(42,1926,186),(64,1934,160)],[5,22,4],26,(0,1,0),'Slit')
    with core():
        shoulder_arm(1,soot,graphite,78)
        shoulder_arm(-1,soot,graphite,78)
    for side in (1,-1):
        on('upperarm',side)
        with fine(): shell(graphite if side>0 else oxide,[(-280,80,92,0,-6,.4,2.8),(-120,98,112,0,0,0,3.1),(20,94,106,0,0,.2,3.0)],0,1,5,18,name='Arm plate')
        on('lowerarm',side)
        pin(graphite,0,0,0,56,140,'x',8,'Elbow')
        with core(): prow(graphite,[(-330,48,64,-58),(-180,86,106,-82),(-40,92,110,-84),(46,54,74,-54)],'Vambrace')
    on('lowerarm',1)
    # The door it tore out: buckled, one corner gone, spikes of its own frame along the front.
    with core(): shard(ash,[(112,330,-190),(118,360,70),(130,240,216),(140,-60,232),(134,-380,190),(124,-520,20),(118,-440,-170),(112,-60,-216)],30,'Door')
    with core():
        for y,l in ((250,120),(60,190),(-160,140),(-360,170)): horn(nickel,[(128,y,190),(134,y-20,240),(120,y-50,214+l)],[24,20,2],4,'Frame spike')
    with fine():
        for y in (-40,-210): horn(nickel,[(30,y,0),(120,y,10)],[22,22],6,'Bracket')
    on('lowerarm',-1)
    for i in range(3): horn(oxide if i else nickel,[(70,-50-i*86,-50),(140,-10-i*86,-110),(172,66-i*80,-176)],[23,19,3],4,'Spur')
    talons(nickel,soot,-320,3,240,29,90)
    for side in (1,-1):
        limb_leg(side,serge,soot,graphite,108,74,3)
        with fine(): cuisse(oxide if side<0 else graphite,106,.2)
        on('lowerleg',side)
        greave(graphite,nickel if side>0 else ash,76,110,-430)
        on('foot',side)
        sabaton(graphite,nickel,78,198,-100,72)

def heretic(key):
    """The heretic: a split coat, a bare cage of ribs and three forked electrodes that have grown through the back."""
    figure(key)
    carcass(soot,ash,copper,.9,.95,6,skip=((4,1),))
    on('hips')
    with fine(): shell(copper,[(1110,110,90,0,-4),(1140,104,84,0,-6)],-3.1,3.1,9,9,name='Belt')
    # The coat is split into panels that end in points near the floor.
    with core(): rags(serge,[(.7,720,150,None),(1.7,840,170,None),(2.6,920,180,None),(3.5,890,180,None),(4.5,800,170,None),(5.5,660,140,None)],10)
    with fine(): rags(linen,[(.15,460,60,None),(2.1,700,70,None),(5.0,610,60,None)],11)
    on('chest')
    shard(graphite,[(14,1760,50),(140,1786,8),(212,1690,6),(160,1610,54),(40,1650,88)],16,'Clavicle plate')
    shard(ash,[(-14,1760,50),(-40,1640,90),(-150,1580,56),(-208,1700,6),(-134,1786,8)],16,'Clavicle plate')
    with core(): pauldron(-1,(ash,graphite),110,1860,240,220,140,(-20,92),170,nickel)
    with core(): pauldron(1,(ash,),104,1850,180,220,150,edge=nickel)
    # Electrodes: a wound root and a bar, snapped off at a slant. One stands tall, two reach out low.
    for x,y,ax,l,r in ((-110,1690,(-.62,.7,-.42),640,34),(-120,1600,(-.94,.16,-.5),400,27),(120,1560,(.84,.2,-.6),420,24)):
        o,d=Vector((x,y,-110)),Vector(ax).normalized()
        with core(): horn(ash if l>500 else graphite,[tuple(o-d*50),tuple(o+d*l*.55+Vector((0,-16,-18))),tuple(o+d*l)],[r*1.1,r*.8,3],5,'Electrode')
        with fine():
            for i in range(4): lathe(copper,o+d*(10+i*l*.1),d,[(0,r*1.05),(l*.03,r*1.5),(l*.06,r*1.05)],8,'Winding')
            horn(nickel,[tuple(o+d*l*.5),tuple(o+d*l*.66+Vector((-x*.1,50,-60)))],[r*.5,2],4,'Stub')
            cable(copper,[tuple(o+d*l*.3),tuple(o+d*l*.2+Vector((0,-60,-90))),(x*.4,1560,-150)],9,4)
    column(ash,[(0,1470,-130),(0,1570,-140),(0,1670,-142)],(30,36),graphite,130)
    for s,h in ((-1,1970),(1,1930)): shard(ash,[(s*38,1796,96),(s*118,1800,36),(s*146,h,-30),(s*104,1890,64)],13,'Collar')
    on('head')
    sink(50,34)
    # A narrow plate split down one side. Teeth of the seam still hold it.
    with core(): prow(soot,[(1776,26,110,-20),(1860,66,136,-64),(1950,78,146,-90),(2050,64,112,-94),(2110,28,46,-76)],'Skull')
    with core():
        shard(ash,[(26,1768,140),(66,1850,116),(82,1940,86),(64,2050,70),(10,2116,72),(-22,2040,136),(-16,1920,172),(4,1830,166)],16,'Face plate')
        shard(graphite,[(-12,1790,144),(-34,1910,160),(-40,2030,120),(-66,2030,62),(-84,1940,84),(-64,1850,112)],16,'Face plate')
    with core():
        blade(crimson,[(-22,1916,170),(-24,1950,166),(-24,1986,144)],[3,17,3],20,(1,0,0),'Slit')
    with fine():
        for j in range(4): blade(nickel,[(-44,1830+j*24,150),(-20,1826+j*24,168),(4,1832+j*24,164)],[3,7,3],8,(0,1,0),'Staple')
    for side in (1,-1):
        limb_arm(side,soot,ash if side<0 else graphite,copper,40)
        if side>0:
            with core():
                for z,l in ((-60,260),(40,200)): blade(serge,[(20,60,z*.4),(56,-100,z*.8),(50,-140-l,z*1.5)],[100,96,4],9,(0,0,1),'Torn sleeve')
        else:
            shell(graphite,[(-290,38,48,0,0,.7,2.4),(-130,56,68,0,0,.2,2.9),(40,58,72,0,0,.7,2.3)],0,1,5,14,True,'Vambrace')
            with fine():
                for i in range(3): horn(copper,[(48,-50-i*76,-30),(104,-20-i*76,-86),(130,40-i*70,-140)],[14,11,2],4,'Spur')
        talons(ash if side<0 else nickel,soot,length=320 if side<0 else 260,w=18,curl=80)
    for side in (1,-1):
        limb_leg(side,soot,soot,graphite,62,42)
        on('lowerleg',side)
        greave(graphite,ash,41,90)
        on('foot',side)
        sabaton(graphite,nickel,41)

def drone(key):
    """The drone: a cracked shell over ribs, five long sickles for legs. Millimetres of the world, the floor at 0."""
    figure(key,True)
    on_node('body',(0,1400,0))
    def cut_(z,w,top,low): return [(0,top,z),(w*.6,top*.66,z),(w,0,z),(w*.55,low*.8,z),(0,low,z),(-w*.55,low*.8,z),(-w,0,z),(-w*.6,top*.66,z)]
    with core(): hull(soot,[cut_(-290,70,60,-40),cut_(-160,190,150,-120),cut_(40,220,170,-150),cut_(200,150,110,-110),cut_(290,30,20,-40)],'Core')
    # The shell has split along the back. The halves lift apart and are chipped.
    with core():
        shard(graphite,[(24,196,60),(40,90,250),(130,30,290),(270,10,150),(320,20,-60),(240,60,-270),(90,130,-330),(36,206,-140)],22,'Shell half')
        shard(ash,[(-30,214,30),(-60,230,-160),(-120,150,-350),(-290,70,-250),(-350,16,-40),(-280,4,140),(-120,30,280),(-44,96,236)],22,'Shell half')
    with fine():
        for a,b in (((24,204,60),(40,98,256)),((36,214,-140),(24,204,60)),((-30,222,30),(-44,104,242)),((-60,238,-160),(-30,222,30))): blade(nickel,[a,tuple((Vector(a)+Vector(b))/2),b],[3,12,3],10,(1,0,0),'Chipped edge')
        for i in range(4):
            for s in (-1,1): horn(ash,[(s*20,-150+i*6,120-i*90),(s*130,-130+i*6,130-i*94),(s*210,-30,120-i*90)],[9,14,12],4,'Rib')
        cable(copper,[(-120,-60,120),(-90,-210,60),(20,-220,-40),(70,-120,-150)],14,4)
        cable(soot,[(110,-70,110),(80,-230,0),(-40,-190,-120)],17,4)
    with core():
        for x,z,l in ((-40,-180,280),(60,-140,220),(-150,-200,190),(10,-260,340)): blade(graphite if l>200 else oxide,[(x,130,z),(x*1.4,130+l*.5,z-l*.34),(x*1.7,130+l*.8,z-l*.86)],[80,56,3],20,(0,.6,1),'Back spine')
    with core(): blade(crimson,[(30,40,296),(24,-14,304),(8,-80,262)],[6,26,4],26,(1,0,0),'Slit')
    with fine():
        for s in (-1,1): horn(nickel,[(s*90,-40,240),(s*80,-130,300),(s*24,-190,320)],[22,17,2],4,'Mandible')
    for j,(a,l,m) in enumerate(((.55,700,graphite),(1.75,590,graphite),(2.7,760,oxide),(3.85,610,graphite),(5.35,730,ash))):
        on_node(f'leg{j+1}',(150*sin(a),1340,150*cos(a)),a,dict(type='swing',axis=[1,0,0],speed=round(1.3+.17*j,2),amplitude=.13))
        with core():
            horn(m,[(0,0,0),(0,110,130),(0,60,210)],[34,28,24],5,'Upper leg')
            blade(m,[(0,90,190),(0,-l*.3,276),(0,-l*.66,240),(0,-l,90)],[50,66,46,3],24,(0,.2,1),'Sickle')
        with fine(): blade(nickel,[(0,60,220),(0,-l*.3,310),(0,-l*.68,266),(0,-l,94)],[4,12,12,2],14,(0,.2,1),'Ground edge')
        pin(nickel,0,80,200,24,58,'x',7,'Knee')

publish(dict(noir_standin=standin,noir_runner=runner,noir_enforcer=enforcer,noir_heretic=heretic,noir_drone=drone))
