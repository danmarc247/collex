"""Sector IV: what the white Zones keep behind their walls. Run blender -b -t 2 -P scripts/blender/figures_sector4.py, then
figure_bake.py the same way, then node scripts/forge-figures.mjs --skin chalk_standin vellum_phantom cryo_lock_warden monochrome_auditor drafting_drone.
One body only: add -- vellum_phantom to the first command. README.md explains the bench.

Worn enamel shells lie over ink and dark nickel, so each inner shape has an edge on the white floor. The tools
of that family and the trooper are in figures_warden.py. The theme is the cut: needles, scalpels, one line drawn through a mask. No prop, no hat.
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())
exec(Path(__file__).with_name('figures_limbs.py').read_text())
exec(Path(__file__).with_name('figures_blades.py').read_text())

# Every paint is a value of src/game/view/level/harmony/zonePalettes.ts (base, second, metal, ink) or a shade of
# one. One accent hue per body, on lamps only. The game shows a lamp at twice its paint, so lamps are darker here.
ink=paint('Ink rubber','2b2e33',.78,.02)
inkcloth=paint('Ink cloth','343740',.94,0)
graphite=paint('Graphite plate','43464d',.52,.45)
gunnickel=paint('Dark nickel','676b73',.36,.8)
nickel=paint('Cut nickel','b6bbc3',.28,.85)
chalk=paint('Chipped chalk','c6c8cc',.86,.02)
porcelain=paint('Porcelain','dfded6',.24,.04)
skullcap=paint('Domed porcelain','dfded6',.24,.04)
vellum=paint('Old vellum','aeb1b7',.7,0)
# Two parts of every body are polished: a lamp travels over them when it moves. They are darker than the porcelain, so that they
# read as a surface and not as a hole in the white floor. The far version has no map that breaks the streak: it is duller.
def gloss(name): return paint(name,'c6c8cc',.135,0),paint(name+' far','c6c8cc',.32,0)
def shine(pair): return pair[1 if crowd else 0]
smooth=gloss('Polished porcelain')
smooth_dome=gloss('Polished cranium')
cerulean=paint('Cerulean lamp','357696',.3,0,1)

exec(Path(__file__).with_name('figures_warden.py').read_text())

def trunk(core_m,rib,plate,waist=58,chest=128):
    """Hips, bare backbone and rib cage that all lean bodies here share."""
    on('hips')
    loft(core_m,[(960,56,56,0,0),(1020,102,82,0,0),(1096,100,74,0,-4),(1190,waist,48,0,-10)],9,2)
    with core(): shell(porcelain,[(936,50,92,0,2,-.10,.10),(1016,98,98,0,2,-.42,.42),(1084,118,92,0,-2,-.9,.9),(1116,114,84,0,-4,-1.05,1.05)],0,0,7,16,name='Pelvis')
    for s in (-1,1): shard(plate,[(s*50,1130,84),(s*112,1140,40),(s*138,1040,30),(s*96,930,60),(s*60,1010,96)],(s*.5,0,.85),16,16,'Hip plate')
    on('spine')
    with core(): loft(core_m,[(1180,waist*.72,40,0,-18),(1300,waist*.62,36,0,-18),(1440,waist*.95,46,0,-16)],7)
    for i in range(4): lathe(rib,(0,1196+i*60,-14),(0,1,0),[(0,waist*.7),(10,waist*.92),(30,waist*.92),(40,waist*.7)],8,'Vertebra')
    for s in (-1,1):
        tendon(core_m,(s*40,1160,6),(s*62,1470,12),13,(s*9,0,16))
        piston(rib,nickel,(s*34,1168,-44),(s*58,1470,-46),12)
    on('chest')
    loft(core_m,[(1400,66,50,0,-10),(1500,chest*.8,74,0,-14),(1640,chest,84,0,-22),(1740,chest*.72,62,0,-28)],9,name='Core')

def phantom(key):
    """A thing for running and cutting: one blade from the brow to behind the back, legs that bend like a bird's."""
    figure(key)
    trunk(ink,gunnickel,graphite,50,112)
    cage(gunnickel,[(1450,1480,98,82,-8),(1506,1548,114,92,-12),(1562,1610,124,96,-18)],12,.12,2.7)
    breast(porcelain,1,.82)
    breast(graphite,-1,.82,1)
    backbone(gunnickel,graphite,[(1470,-96,110),(1550,-112,150),(1630,-122,180),(1710,-116,140)],27)
    # Stiff cut sheets swept back from the shoulder blades, four and two.
    for s,x,y,z,w,m in ((1,430,1930,-330,96,chalk),(1,500,1760,-430,104,graphite),(1,430,1570,-500,90,vellum),(1,300,1420,-470,70,graphite),(-1,330,1820,-360,84,graphite),(-1,300,1600,-430,74,chalk)):
        with core(): blade(m,[(s*84,1700-(1930-y)*.22,-70),(s*(84+(x-84)*.52),1700+(y-1700)*.5,-70+(z+70)*.34),(s*x,y,z)],[56,w,3],15,(0,.8,.6),'Swept sheet')
    for s in (-1,1): pauldron(graphite,s,262,1766,64,100,110,64 if s>0 else 30)
    pauldron(chalk,1,222,1806,46,76,100,70)
    gorget(graphite,ink,1836,128,1716,30,50)
    on('head')
    skull=[(1744,16,232,60),(1786,46,236,0),(1846,68,200,-70),(1916,60,140,-120),(1966,36,70,-130),(1986,16,0,-120)]
    with core(): wedge(ink,skull,'Skull')
    # A low shell over a dark beak.
    with core(): hull(shine(smooth),[(1836,68,130,0,72,-34,8),(1852,74,134,0,66,-32,8),(1892,70,134,0,28,-14,0),(1932,50,106,0,-16),(1962,16,56,0,-50)],14,.92,'Cranium')
    # The crest starts between the eyes and ends as a scythe behind the head.
    with core():
        blade(chalk,[(0,1890,196),(0,1980,60),(0,2074,-150),(0,2170,-460)],[34,92,78,3],26,(0,1,.4),'Crest')
        blade(graphite,[(0,1900,60),(0,1960,-130),(0,1990,-400)],[96,84,3],40,(0,1,.2),'Crest root')
        for s in (-1,1): blade(gunnickel,[(s*50,1850,60),(s*78,1900,-110),(s*96,1950,-300-s*30)],[50,46,3],18,(0,1,.2),'Brow blade')
    slot(cerulean,on_wedge(skull,1787,.13,10),on_wedge(skull,1815,.64,12),12)
    lens(chalk,ink,(66,1838,-6),(1,.05,.1),40,24,11)
    loom(ink,gunnickel,[(78,1850,-40),(88,1800,-110),(48,1716,-112)],3,10,(4,12,-9))
    # Mandibles: two hooked blades under the beak, open.
    for s in (-1,1):
        with core(): blade(nickel if s>0 else gunnickel,[(s*56,1812,24),(s*50,1744,120),(s*12,1712,226)],[40,30,3],14,(0,1,.2),'Mandible')
        with fine(): piston(gunnickel,nickel,(s*60,1850,10),(s*46,1764,104),7)
    for side in (1,-1):
        upper_arm(side,ink,gunnickel,38,2)
        shoulder(shine(smooth) if side>0 else graphite,.6,9)
        on('lowerarm',side)
        pin(gunnickel,0,0,0,28,68,'x',8,'Elbow')
        with core(): loft(ink,[(-6,30,32,0,0),(-110,35,41,0,0),(-250,25,30,0,0),(-330,22,34,0,0)],8,name='Forearm')
        # The scythe grows past the elbow and past the hand.
        l=1 if side>0 else .8
        with core(): blade(chalk if side>0 else nickel,[(34,190*l,-170),(50,40,-90),(52,-160,-30),(44,-380*l,20),(10,-600*l,96)],[4,70,84,62,3],20,(0,.15,1),'Scythe')
        gauntlet(porcelain if side<0 else graphite,.74)
        talons(gunnickel,ink,-316,170,3,28,22)
    for side in (1,-1):
        hock_leg(side,graphite if side>0 else porcelain,porcelain,chalk,nickel,68,40)
        claw_foot(side,graphite,nickel,28,206)
    on('hips')
    for x,l,m in ((-44,430,graphite),(40,560,inkcloth)):
        with core(): blade(m,[(x,1130,-66),(x*1.4,1010,-190),(x*1.8,1130-l,-300)],[70,86,4],12,(1,0,0),'Tail')

def warden(key):
    """A bulkhead that walks. The head is sunk behind the gorget, ice has split one shoulder, one arm is a press."""
    figure(key)
    on('hips')
    loft(ink,[(950,86,84,0,0),(1020,142,116,0,0),(1110,148,116,0,0),(1210,112,88,0,0)],10,2)
    for s in (-1,1): torn(graphite,[(930,186,132,0,-4),(1030,190,134,0,-4),(1130,170,128,0,-4)],*sorted((s*.35,s*2.3)),(70,10,90,30,50),5,18,name='Tasset')
    blade(gunnickel,[(0,1150,130),(0,1020,160),(0,840,128)],[130,150,6],30,(1,0,0),'Groin plate')
    on('spine')
    loft(ink,[(1190,104,84,0,0),(1300,100,82,0,0),(1440,140,104,0,0)],10,2)
    for i in range(3): torn(gunnickel if i%2 else graphite,[(1206+i*76,122+i*12,102+i*7,0,0),(1262+i*76,130+i*12,110+i*7,0,0)],-1.3,1.3,(0,16,2,20,4),5,16,name='Belly plate')
    for s in (-1,1): piston(gunnickel,nickel,(s*128,1160,20),(s*176,1470,10),18)
    on('chest')
    loft(ink,[(1400,150,112,0,-6),(1520,196,134,0,-10),(1660,206,132,0,-18),(1760,150,104,0,-26)],11,2)
    # Two doors that no longer close: frost grows out of the seam.
    for s in (-1,1):
        rows=[(1416,150,150,-4,.12,.7),(1500,206,166,-4,.08,1.1),(1620,236,164,-10,.10,1.35),(1710,216,138,-18,.16,1.2),(1772,150,106,-26,.4,.9)]
        with core(): shell(porcelain,[(y,w,d,0,z,*sorted((s*a,s*b))) for y,w,d,z,a,b in rows],0,0,8,30,name='Door')
    for x,y,l,a in ((-6,1450,96,-.4),(8,1520,150,.3),(-8,1590,120,-.2),(6,1650,170,.24),(-4,1710,100,-.3)):
        blade(porcelain,[(x,y,120),(x+l*a*.4,y+16,150+l*.3),(x+l*a,y+44,150+l*.62)],[52,38,3],34,(.3,1,0),'Frost')
    # Right of the picture, the heavy side: three leaves of armour and the ice that split them.
    pauldron(graphite,1,420,1700,110,190,130,50)
    pauldron(gunnickel,1,390,1780,96,170,130,60)
    pauldron(chalk,1,320,1850,76,140,110,50)
    for x,y,z,l,a,b,w in ((180,1800,-30,330,.16,-.3,88),(250,1770,40,260,.5,.1,70),(300,1740,-70,300,.74,-.4,80),(350,1690,20,190,1.1,.12,58),(214,1790,-110,250,.2,-.8,66)):
        d=Vector((a,1,b)).normalized()
        o=Vector((x,y,z))
        with core(): blade(porcelain if l>255 else chalk,[o,o+d*l*.45,o+d*l],[w*.8,w,3],w*.7,(d.cross(Vector((0,0,1))) if abs(d.z)<.9 else (1,0,0)),'Ice')
    pauldron(graphite,-1,350,1720,96,160,130,20)
    pauldron(porcelain,-1,300,1800,76,136,120,30)
    # The condenser: broken fins behind the back.
    block(ink,0,1590,-176,300,360,80,16,0,'Pack')
    for x,h,l,k in ((-136,470,96,-.16),(-84,560,120,-.08),(-30,430,130,-.02),(26,620,130,.05),(80,500,110,.1)):
        with core(): blade(graphite if h>480 else gunnickel,[(x,1400,-210),(x+k*160,1400+h*.6,-250-l*.5),(x+k*300,1400+h,-230-l)],[l,l*1.3,5],22,(0,.1,1),'Fin')
    for s in (-1,1): tendon(ink,(s*150,1480,-190),(s*190,1420,60),20,(s*90,-60,-40))
    gorget(graphite,gunnickel,1950,218,1740,44,100)
    with core(): shard(graphite,[(-104,1700,150),(100,1700,150),(120,1776,150),(24,1812,184),(-30,1792,184),(-116,1762,150)],(0,.1,1),30,16,'Throat plate')
    on('head')
    # Armour slabs over a grille. The slit sits under their rim, off the middle.
    helm=[(1740,40,140,-40),(1800,80,170,-80),(1880,92,172,-104),(1940,74,140,-120),(1968,40,60,-120)]
    with core(): wedge(ink,helm,'Helm')
    # Two slabs, wide and flat like an anvil, swept back. The seam between them stands open.
    for s,m in ((1,shine(smooth)),(-1,chalk)):
        with core(): blade(m,[(s*46,1922,168),(s*54,1954,40),(s*50,1966,-120),(s*40,1950,-250)],[86,100,84,10],46 if s>0 else 40,(1,s*-.34,0),'Slab')
    with core(): blade(gunnickel,[(0,1930,160),(0,1972,-10),(0,1980,-190)],[16,30,4],36,(1,0,0),'Seam')
    # Ice has split the left slab from inside.
    for x,y,z,dx,dy,dz,w in ((62,1950,-20,70,110,-60,44),(84,1940,-80,120,60,-90,38),(48,1964,-110,30,130,-110,34)):
        with core(): blade(porcelain,[(x,y,z),(x+dx*.5,y+dy*.5,z+dz*.5),(x+dx,y+dy,z+dz)],[w*.8,w,3],w*.6,(1,-.4,0),'Ice')
    for s,m in ((1,porcelain),(-1,chalk)): mask(m,helm,[(1868,s*.5),(1884,s*1.06),(1806,s*1.06),(1764,s*.5),(1812,s*.34)],14,18,12,'Cheek')
    for u in (-.2,0,.2):
        with core() if u==0 else fine(): rod(gunnickel,on_wedge(helm,1866,u,8),on_wedge(helm,1776,u,8),8,6,6)
    slot(cerulean,on_wedge(helm,1890,-.29,20),on_wedge(helm,1881,.02,20),16)
    loom(ink,gunnickel,[(84,1900,-60),(110,1850,-150),(80,1760,-160)],2,13,(6,16,-9))
    lens(chalk,ink,(-84,1880,-10),(-1,.05,.1),54,28,12)
    for side in (1,-1):
        upper_arm(side,ink,gunnickel,64,2)
        shoulder(shine(smooth) if side<0 else graphite,1.12,11)
        on('lowerarm',side)
        pin(gunnickel,0,0,0,54,124,'x',9,'Elbow')
        with core(): loft(ink,[(0,54,58,0,0),(-120,66,72,0,0),(-260,56,62,0,0),(-330,48,60,0,0)],9,name='Forearm')
        if side<0:
            # The press: two jaws with one cutting edge each, thicker than the thigh.
            with core():
                hull(porcelain,[(-44,70,80,0,0),(-104,104,116,0,0),(-270,112,128,0,0),(-334,82,98,0,0)],12,.86,'Housing')
                # Open, so that the gap shows from the front.
                for k,l in ((1,640),(-1,570)): blade(gunnickel,[(k*64,-290,0),(k*104,-390,0),(k*98,-l*.84,0),(k*22,-l,0)],[120,140,124,30],110,(0,.2,1),'Jaw')
            for k in (-1,1):
                blade(nickel,[(k*64,-372,0),(k*48,-480,0),(k*14,-590,0)],[64,70,4],20,(1,0,0),'Cutting edge')
            for z in (-1,1): piston(gunnickel,nickel,(0,-120,z*104),(0,-380,z*80),17)
        else:
            gauntlet(porcelain,1.5)
            with core(): blade(porcelain,[(96,60,-30),(120,-120,-16),(96,-320,0)],[6,110,20],44,(0,.1,1),'Ice edge')
            talons(gunnickel,ink,-316,220,3,46,46)
    for side in (1,-1):
        leg(side,ink,ink,gunnickel,98,64,0)
        shin_shell(porcelain,chalk,1.5)
        piston(gunnickel,nickel,(0,-60,-92),(0,-410,-84),15)
        on('upperleg',side)
        thigh_shell(porcelain if side<0 else graphite,1.24)
        on('foot',side)
        boot(ink,graphite,66,176,-92,70)
        for x in (-38,0,38): blade(gunnickel,[(x,-70,110),(x*1.1,-84,176),(x*1.2,-132,214)],[34,32,8],40,(1,0,0),'Toe')

def auditor(key):
    """No face, only a needle that points down and a hairline of light. Fingers are scalpels, the coat hangs in strips."""
    figure(key)
    trunk(inkcloth,gunnickel,graphite,48,120)
    ribbons(inkcloth,[(1140,104,82,0),(860,170,150,-12),(600,226,206,-30),(330,262,240,-56)],(.75,1.15,1.6,2.0,2.4,2.8,3.2,3.6,4.0,4.45,4.9,5.45),(56,70,74,66,80,70,86,74,66,78,62,50),(.5,.86,.66,1.04,.74,1.1,.86,1.06,.64,1.0,.72,.44),lambda j:(ink,inkcloth,graphite,inkcloth,chalk,inkcloth,ink,inkcloth,graphite,inkcloth,chalk,ink)[j])
    on('chest')
    cage(porcelain,[(1420,1470,104,80,-8),(1470,1524,122,92,-12),(1522,1580,134,98,-16),(1574,1636,140,98,-22)],11,.1,2.5,skip=((1,1),))
    blade(graphite,[(0,1740,80),(0,1600,112),(0,1380,92)],[90,54,4],26,(1,0,0),'Keel')
    breast(porcelain,1,.88,1)
    breast(graphite,-1,.88,1)
    backbone(gunnickel,graphite,[(1490,-104,80),(1580,-118,100),(1670,-124,90)],27)
    with core(): blade(gunnickel,[(-110,1552,-138),(80,1574,-172),(306,1552,-150)],[26,74,22],46,(0,1,0),'Rack')
    # Cut lines: tall blades behind the left shoulder, none of one length.
    for x,h,k,w,m in ((60,560,.02,52,graphite),(116,700,.12,60,chalk),(178,600,.24,56,graphite),(238,470,.38,50,gunnickel),(290,330,.54,42,graphite),(-84,380,-.2,46,graphite)):
        with core(): blade(m,[(x,1540,-140),(x+k*h*.5,1540+h*.5,-190),(x+k*h,1540+h,-250)],[w*.7,w,3],15,(1,-k,0),'Cut line')
    pauldron(graphite,1,300,1782,84,124,110,90)
    pauldron(chalk,1,236,1826,56,92,100,90)
    pauldron(graphite,-1,262,1776,72,110,110,40)
    gorget(graphite,inkcloth,1950,140,1730,70,30)
    on('head')
    face=[(1540,4,206,186),(1660,24,204,120),(1780,52,186,10),(1890,68,160,-66),(1990,54,116,-96),(2080,26,50,-100),(2130,5,-20,-90)]
    with core(): wedge(ink,face,'Skull')
    mask(shine(smooth),face,[(1556,.3),(1680,.95),(1800,1.02),(1910,1.02),(2020,.92),(2090,.2),(1890,.08),(1730,.1)],10,14,10)
    mask(chalk,face,[(1610,-.2),(1700,-.95),(1810,-1.02),(1920,-1.02),(2010,-.9),(2070,-.24),(1890,-.08),(1730,-.1)],8,14,8)
    slit(cerulean,face,1872,-3,190,9)
    # Gills cut into the lower mask.
    for s in (-1,1):
        for i in range(2):
            y=1764-i*52; a,b=on_wedge(face,y,s*.34,17),on_wedge(face,y+34,s*.86,17)
            with fine(): blade(ink,[a,a.lerp(b,.5),b],[4,13,4],7,(0,1,0),'Gill')
    lens(chalk,ink,(62,1900,-20),(1,.05,.1),44,24,12)
    loom(ink,gunnickel,[(76,1920,-46),(98,1860,-120),(58,1750,-130)],3,10,(4,14,-9))
    for side in (1,-1):
        upper_arm(side,inkcloth,gunnickel,40,3)
        shoulder(shine(smooth) if side>0 else graphite,.68,9)
        on('lowerarm',side)
        pin(gunnickel,0,0,0,28,70,'x',8,'Elbow')
        with core(): loft(ink,[(-6,30,33,0,0),(-120,36,42,0,0),(-280,22,28,0,0),(-370,20,36,0,0)],8,name='Forearm')
        for z in (-26,26): tendon(gunnickel,(26,-20,z),(16,-350,z*.8),6,(14,0,0),3)
        gauntlet(porcelain,.72)
        for j,(z,l) in enumerate(((-42,330),(-14,420),(16,390),(44,290))):
            rod(ink,(0,-360,z*.7),(10,-430,z),9,7,5)
            with core(): blade(nickel,[(10,-420,z),(12,-420-l*.5,z*1.35),(-14,-420-l,z*1.5)],[16,30,2],8,(0,0,1),'Scalpel')
    for side in (1,-1):
        hock_leg(side,graphite,porcelain if side<0 else graphite,chalk,graphite,62,38)
        claw_foot(side,graphite,gunnickel,26,180)

def drone(key):
    """It hangs. Two long blades on a bare spindle, and one slit that looks down between them.
    Millimetres of the world, the floor at 0."""
    figure(key,True)
    housing=[(1240,6,150,90),(1380,46,180,-30),(1540,84,160,-120),(1690,74,96,-140),(1800,24,20,-110)]
    with core(): wedge(ink,housing,'Housing')
    for s,m in ((1,shine(smooth)),(-1,chalk)): mask(m,housing,[(1290,s*.2),(1400,s*1),(1540,s*1.06),(1700,s*1),(1740,s*.2),(1500,s*.12)],14,22,16,'Cheek')
    slit(cerulean,housing,1490,0,170,12)
    lens(chalk,ink,(74,1560,-50),(1,.05,.1),52,28,13)
    lens(gunnickel,ink,(-74,1560,-50),(-1,.05,.1),38,24,11)
    loom(ink,gunnickel,[(96,1530,-70),(150,1450,-130),(70,1350,-100)],4,9,(6,14,-10))
    with fine(): loom(ink,gunnickel,[(-92,1560,-80),(-146,1470,-140),(-60,1360,-104)],3,9,(-6,14,-10))
    # Hooks around the spindle, and a cage of cables that runs up into the housing.
    for i in range(4):
        a=.5+i*pi/2; x,z=sin(a),cos(a)
        with core(): blade(porcelain if i%2 else gunnickel,[(x*34,1330,z*34-20),(x*128,1220,z*128-20),(x*112,1080,z*112-20),(x*44,960,z*44-20)],[34,44,30,3],14,(z,0,-x),'Hook')
        with fine(): cable(ink,[(x*30,1400,z*30-30),(x*80,1300,z*80-20),(x*26,1236,z*26-10)],8,4)
    for s in (-1,1):
        for i in range(3):
            y=1600-i*62; a,b=on_wedge(housing,y,s*.36,22),on_wedge(housing,y+40,s*.9,22)
            with fine(): blade(ink,[a,a.lerp(b,.5),b],[4,14,4],8,(0,1,0),'Gill')
    # The yoke: a beam with a broken end.
    with core():
        hull(shine(smooth),[(1606,92,92,0,-36,-30,0),(1650,122,112,0,-40,-24,0),(1712,96,92,0,-50),(1752,30,40,0,-60)],14,.9,'Cowl')
        blade(graphite,[(-430,1690,-40),(-150,1640,-30),(0,1620,-30),(180,1660,-30),(520,1760,-60)],[6,110,130,110,5],80,(0,1,0),'Yoke')
        blade(gunnickel,[(110,1690,-60),(150,1850,-110),(130,2060,-190)],[96,84,4],34,(1,0,0),'Spike')
        for x,h in ((40,250),(-50,150),(-120,100)): blade(graphite,[(x,1700,-70),(x*1.1,1700+h*.6,-110),(x*1.1,1700+h,-170)],[56,44,3],26,(1,0,0),'Spike')
    for i in range(5): lathe(gunnickel,(0,1600-i*4,-150-i*34),(0,.12,-1),[(0,46-i*5),(10,58-i*6),(26,58-i*6),(32,46-i*5)],8,'Coil')
    for s in (-1,1): tendon(ink,(s*70,1690,-120),(s*230,1650,-40),13,(0,70,-60))
    for s,l,m in ((1,1120,chalk),(-1,930,graphite)):
        on_node('needle' if s>0 else 'pencil',(s*150,1610,0),0,dict(type='swing',axis=[0,0,1],speed=1.3 if s>0 else 1.13,amplitude=.075))
        block(gunnickel,0,-14,0,64,130,96,12,s*.12,'Hinge')
        lathe(ink,(0,0,-66),(0,0,1),[(0,20),(132,20)],7,'Axle')
        k=s*.12
        with core():
            blade(ink,[(0,20,0),(k*200,-200,0),(k*460,-460,0)],[70,64,40],50,(1,0,0),'Arm')
            # A straight back, a long inner edge, and the cut at the foot.
            v=[(x*s,y,z) for z in (-1,1) for x,y in ((0,-150),(96,-190),(128,-l*.72),(150,-l),(-66,-l*.74),(-60,-260))]
            part('Guillotine',m,(0,0,0),[(x,y,z*(17 if y>-l*.7 else 5)) for x,y,z in v],[tuple(range(6)),tuple(range(11,5,-1))]+[(i,i+6,(i+1)%6+6,(i+1)%6) for i in range(6)])
            blade(nickel,[(s*156,-l-8,0),(s*40,-l*.862,0),(s*-72,-l*.73,0)],[4,56,40],24,(0,1,0),'Edge')
        for y in (-300,-420,-540): lathe(gunnickel,(s*50,y,-24),(0,0,1),[(0,15),(48,15)],6,'Rivet')
        with fine():
            # The arm is a piston, and the plate broke along its back.
            piston(gunnickel,nickel,(s*30,-20,38),(s*58,-430,30),11)
            for y,q in ((-l*.42,40),(-l*.52,26),(-l*.6,48)): blade(m,[(s*-50,y+30,0),(s*(-62-q),y-26,0)],[58,3],14,(0,0,1),'Splinter')
            tendon(ink,(s*-20,-10,-40),(s*24,-340,-28),8,(s*-60,0,-30),3)
    on_node('arc',(0,1330,0),0,dict(type='spin',axis=[0,1,0],speed=2.2,amplitude=0))
    # The bare spindle turns between them.
    rod(gunnickel,(0,40,0),(0,-520,0),22,14,7)
    for i in range(7): blade(nickel if i%2 else gunnickel,[(0,-30-i*66,0),(sin(i*1.3)*62,-52-i*66,cos(i*1.3)*62)],[40,4],16,(0,1,0),'Thread')
    with fine():
        for i in range(7): lathe(graphite,(0,-20-i*66,0),(0,-1,0),[(0,24),(8,32),(22,32),(30,24)],7,'Vertebra')
    with core(): rod(nickel,(0,-500,0),(0,-760,0),14,1.5,6)

publish(dict(chalk_standin=lambda key: trooper(key,shine(smooth_dome),shine(smooth)),vellum_phantom=phantom,cryo_lock_warden=warden,monochrome_auditor=auditor,drafting_drone=drone))
