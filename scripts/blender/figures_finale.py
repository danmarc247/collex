"""The last arena: the operatives of the pale court. Run blender -b -t 2 -P scripts/blender/figures_finale.py, then
node scripts/forge-figures.mjs court_standin court_enforcer court_heretic.

Tall, white over black, surgical. Smooth white plates close over ribs and wet black cloth, and one red cut runs
through each of them from the brow to the breastbone. The cut glows on the head only; below it is dark lacquer.
No runner and no drone stands in that arena.
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())
exec(Path(__file__).with_name('figures_limbs.py').read_text())
exec(Path(__file__).with_name('figures_blades.py').read_text())

# Every paint is a value of src/game/view/level/harmony/zonePalettes.ts (base, second, metal, ink) or a shade of
# one. One accent hue per body, on lamps only. The game shows a lamp at twice its paint, so lamps are darker here.
mourning=paint('Mourning cloth','33353b',.94,0)
soot=paint('Rubber','2c2d32',.6,.04)
gunmetal=paint('Gunmetal','505257',.42,.6)
grey=paint('Grey ceramic','a9adb5',.42,.03)
ceramic=paint('Court ceramic','d2d4d9',.2,.04)
steel=paint('Bright steel','a9adb5',.26,.85)
lacquer=paint('Red lacquer','652c35',.3,.12)
redlamp=paint('Red lamp','7a3640',.3,0,1)

def cut(rows,w=9):
    """The red cut below the head: a seam of lacquer that lies in the front."""
    blade(lacquer,rows,[w*.6]+[w]*(len(rows)-2)+[2],16,(1,0,0),'Cut')

def trunk(waist=52,chest=126):
    on('hips')
    loft(soot,[(960,54,56,0,0),(1020,98,80,0,0),(1096,96,72,0,-4),(1190,waist,46,0,-10)],9,2)
    for s in (-1,1): shard(grey if s>0 else gunmetal,[(s*40,1140,82),(s*112,1160,36),(s*146,1040,20),(s*84,860,66),(s*50,1000,98)],(s*.5,0,.85),14,18,'Hip plate')
    on('spine')
    with core(): loft(soot,[(1180,waist*.66,38,0,-18),(1300,waist*.56,34,0,-18),(1440,waist*.9,44,0,-16)],7)
    for i in range(5): lathe(gunmetal if i%2 else grey,(0,1186+i*50,-14),(0,1,0),[(0,waist*.62),(8,waist*.9),(24,waist*.9),(32,waist*.62)],8,'Vertebra')
    for s in (-1,1):
        tendon(soot,(s*62,1170,26),(s*80,1450,34),10,(s*12,0,6))
        piston(gunmetal,steel,(s*56,1180,-44),(s*90,1440,-50),11)
    on('chest')
    loft(soot,[(1400,62,48,0,-10),(1500,chest*.8,72,0,-14),(1640,chest,82,0,-22),(1740,chest*.72,60,0,-28)],9,name='Core')

def standin(key):
    """A blank white face with a red cut in it. The forearm is a lancet, two scalpels stand along the back."""
    figure(key)
    trunk()
    cage(gunmetal,[(1430,1466,104,82,-10),(1480,1520,124,94,-14),(1534,1578,136,100,-18)],12,.24,2.7)
    # One smooth breastplate, sliced down the middle. The halves do not meet.
    shard(ceramic,[(12,1520,112),(16,1724,92),(80,1772,50),(166,1744,14),(178,1640,34),(96,1530,86)],(.42,.08,.9),18,26,'Breastplate')
    shard(grey,[(-12,1486,112),(-16,1724,92),(-70,1768,54),(-150,1740,18),(-164,1650,40),(-78,1500,90)],(-.42,.08,.9),18,22,'Breastplate')
    cut([(0,1780,84),(0,1640,116),(0,1500,122),(0,1400,86)])
    backbone(grey,gunmetal,[(1480,-104,70),(1570,-118,90),(1660,-124,100)],28)
    for x,lo,hi,w,m in ((124,1180,2430,92,steel),(-118,1300,2130,74,gunmetal)):
        with core():
            blade(m,[(x*.5,lo,-150),(x*.8,lo+160,-176),(x*1.3,hi-330,-210),(x*1.45,hi,-240)],[20,w*.7,w,3],20,(1,0,0),'Scalpel')
            block(soot,x*.86,1600,-150,64,90,70,12,0,'Clamp')
    pauldron(ceramic,1,332,1796,70,170,122,80)
    pauldron(gunmetal,1,268,1836,48,110,104,70)
    pauldron(grey,-1,284,1780,66,136,116,50)
    gorget(gunmetal,soot,1896,142,1736,56)
    on('head')
    skull=[(1736,8,160,50),(1800,48,186,-14),(1890,70,184,-66),(1980,64,152,-92),(2060,42,90,-94),(2110,14,20,-84)]
    with core(): wedge(soot,skull,'Skull')
    # Porcelain on one side down to the chin, broken off at the cheek on the other.
    mask(ceramic,skull,[(1744,.09),(1800,.98),(1846,.46),(1886,.56),(1916,1.06),(2000,1.02),(2080,.9),(2100,.12)],9,14,0)
    mask(ceramic,skull,[(1860,-.09),(1890,-1.05),(2000,-1.02),(2080,-.9),(2100,-.12)],9,14,0)
    mask(gunmetal,skull,[(1752,-.1),(1800,-.92),(1866,-.98),(1840,-.1)],7,12,0)
    slit(redlamp,skull,1950,0,210,9,0,8)
    for side in (1,-1):
        upper_arm(side,soot,gunmetal,42,2)
        torn(ceramic if side>0 else grey,[(-220,46,52,0,-2),(-90,56,62,0,0),(10,58,64,0,0)],-.3,2.9,(4,40,0,20),4,14,name='Arm plate')
        on('lowerarm',side)
        pin(gunmetal,0,0,0,30,76,'x',8,'Elbow')
        with core(): loft(soot,[(-6,32,35,0,0),(-110,38,44,0,0),(-250,27,32,0,0),(-330,25,38,0,0)],8,name='Forearm')
        torn(grey if side>0 else ceramic,[(-260,40,48,0,0),(-120,52,58,0,0),(-14,46,52,0,0)],-.2,2.9,(0,34,6,20),4,14,name='Cuff')
        if side<0:
            with core(): blade(steel,[(26,140,-84),(36,-40,-50),(22,-420,0),(-14,-800,24)],[6,58,64,2],20,(0,.1,1),'Lancet')
            cut([(38,20,-40),(34,-200,-24),(24,-400,0)],7)
        else: talons(steel,soot,-316,260,3,32,26)
    for side in (1,-1):
        raptor_leg(side,soot,ceramic if side>0 else gunmetal,gunmetal,grey if side<0 else ceramic,70,42)
        claw_foot(side,gunmetal,steel)
    on('hips')
    ribbons(mourning,[(1130,100,78,0),(860,150,136,-10),(560,190,186,-34)],(-2.7,-2.2,2.2,2.7,3.14),(84,64,70,90,96),(1,.62,.74,1.1,1.25))

def enforcer(key):
    """White slabs over a black rib cage. It carries its edge on the arm: a wall of steel cut to a cleaver."""
    figure(key)
    on('hips')
    loft(soot,[(950,84,82,0,0),(1020,136,112,0,0),(1110,142,112,0,0),(1210,100,82,0,0)],10,2)
    for s in (-1,1): torn(ceramic if s>0 else grey,[(900,186,134,0,-4),(1030,190,134,0,-4),(1136,164,122,0,-4)],*sorted((s*.32,s*2.2)),(110,50,20,0),4,18,name='Tasset')
    blade(gunmetal,[(0,1150,126),(0,1000,160),(0,760,120)],[110,120,4],28,(1,0,0),'Groin plate')
    on('spine')
    loft(soot,[(1190,90,76,0,-4),(1300,82,70,0,-6),(1440,122,94,0,-4)],10,2)
    for i in range(4): lathe(gunmetal,(0,1196+i*62,2),(0,1,0),[(0,92+i*7),(12,106+i*7),(32,106+i*7),(44,92+i*7)],9,'Belly ring')
    for s in (-1,1): piston(gunmetal,steel,(s*116,1160,-30),(s*166,1470,-40),18)
    on('chest')
    loft(soot,[(1400,138,104,0,-6),(1520,184,126,0,-10),(1660,198,126,0,-18),(1760,146,100,0,-26)],11,2)
    cage(gunmetal,[(1416,1444,166,138,-4),(1468,1500,186,150,-6),(1524,1560,200,154,-8)],17,.12,1.9)
    shard(ceramic,[(16,1590,166),(22,1744,128),(150,1786,66),(236,1700,44),(220,1600,80),(110,1570,140)],(.42,.06,.9),34,34,'Breastplate')
    shard(grey,[(-16,1540,166),(-22,1744,128),(-150,1780,66),(-230,1690,46),(-206,1580,84),(-100,1520,144)],(-.42,.06,.9),34,30,'Breastplate')
    cut([(0,1770,130),(0,1640,176),(0,1500,170),(0,1390,120)],12)
    # Slabs on the back, tall as a second pair of shoulders, cut off at one angle.
    for x,lo,hi,w,m in ((-268,1390,2010,104,gunmetal),(-156,1270,2150,112,grey),(158,1240,2400,122,ceramic),(280,1330,2190,110,gunmetal)):
        with core(): panel('Slab',m,x,0,-222-abs(x)*.12,[(-w/2,lo+60),(0,lo),(w/2,lo+70),(w/2,hi),(-w/2,hi-110)],34,8,0)
        blade(steel,[(x-w/2,hi-110,-222-abs(x)*.12),(x+w/2,hi,-222-abs(x)*.12)],[26,26],38,(0,0,1),'Edge')
    block(soot,0,1580,-176,360,340,70,16,0,'Pack')
    pauldron(ceramic,1,430,1722,110,220,140,84)
    pauldron(gunmetal,1,392,1780,76,160,132,80)
    pauldron(grey,1,330,1846,70,130,116,100)
    pauldron(grey,-1,374,1730,100,190,136,60)
    pauldron(gunmetal,-1,314,1796,76,140,122,70)
    gorget(gunmetal,soot,1980,206,1744,64,90)
    with core(): shard(grey,[(-110,1744,150),(-10,1744,176),(-10,1836,196),(-124,1816,150)],(-.2,.1,1),26,12,'Throat plate')
    with core(): shard(ceramic,[(10,1744,176),(116,1744,150),(132,1846,150),(10,1866,196)],(.2,.1,1),26,12,'Throat plate')
    on('head')
    helm=[(1750,30,150,-30),(1810,74,186,-74),(1890,88,190,-104),(1970,76,160,-114),(2050,50,90,-106),(2100,20,20,-96)]
    with core(): wedge(soot,helm,'Helm')
    mask(ceramic,helm,[(1764,.1),(1806,1.04),(1846,.44),(1884,.56),(1912,1.07),(1990,1.02),(2070,.9),(2090,.12)],12,20,0)
    mask(gunmetal,helm,[(1764,-.1),(1816,-1.04),(1870,-1.06),(1880,-.1)],12,20,0)
    mask(grey,helm,[(1892,-.1),(1884,-1.07),(1990,-1.02),(2070,-.9),(2090,-.12)],12,20,0)
    slit(redlamp,helm,1940,0,200,11,0,11)
    for side in (1,-1):
        upper_arm(side,soot,gunmetal,62,2)
        for i in range(2): torn((ceramic,gunmetal)[i] if side>0 else (grey,gunmetal)[i],[(-170-i*70,74,82,0,-3),(-60-i*70,86,94,0,0)],-.4,3.2,(0,34,6,24,0),5,16,name='Arm plate')
        on('lowerarm',side)
        pin(gunmetal,0,0,0,52,122,'x',9,'Elbow')
        with core(): loft(soot,[(0,52,56,0,0),(-120,62,68,0,0),(-260,52,58,0,0),(-330,46,58,0,0)],9,name='Forearm')
        torn(grey if side<0 else gunmetal,[(-300,72,80,0,0),(-150,90,100,0,0),(-20,80,90,0,0)],-.4,3.3,(0,36,8,44,10),6,18,name='Gauntlet')
        if side>0:
            # A slab as long as the leg. The lower end is cut slanting, that is the edge.
            with core(): shard(ceramic,[(110,170,-150),(118,190,60),(116,-560,150),(112,-900,-40),(112,-700,-150)],(1,0,.06),40,14,'Slab')
            blade(steel,[(104,-560,160),(100,-910,-46)],[50,50],22,(1,0,0),'Edge')
            blade(steel,[(106,200,72),(104,-560,162)],[30,30],20,(1,0,0),'Edge')
            cut([(138,150,-40),(142,-200,0),(138,-640,20)],12)
            for y in (-40,-250): pin(gunmetal,84,y,0,26,80,'x',7,'Bolt')
            talons(steel,soot,-316,170,3,44,40)
        else: talons(steel,soot,-316,300,3,52,50)
    for side in (1,-1):
        heavy_leg(side,soot,soot,ceramic if side<0 else grey,gunmetal,grey if side<0 else ceramic,94,62)
        on('foot',side)
        boot(soot,gunmetal,64,176,-92,70)
        for x in (-38,0,38): blade(steel,[(x,-70,110),(x*1.1,-84,176),(x*1.2,-132,214)],[34,32,8],40,(1,0,0),'Toe')

def heretic(key):
    """The tallest. Its own ribs are pulled out and stand open behind it like the frame of a wing."""
    figure(key)
    trunk(44,112)
    ribbons(mourning,[(1140,100,80,0),(840,160,150,-12),(520,220,206,-32),(200,262,244,-60)],(.8,1.25,1.7,2.1,2.5,2.9,3.3,3.7,4.1,4.55,5.0,5.45),(54,66,70,64,80,72,84,70,64,74,60,48),(.46,.8,.62,1.0,.7,1.08,.82,1.04,.6,.96,.7,.42),lambda j:(soot,mourning,mourning,grey,mourning,soot,mourning,mourning,grey,mourning,mourning,soot)[j])
    on('chest')
    cage(grey,[(1420,1456,96,78,-8),(1470,1510,116,90,-12),(1524,1566,130,96,-16)],10,.16,2.5)
    for s in (-1,1): shard(ceramic if s>0 else gunmetal,[(s*12,1580,112),(s*16,1740,86),(s*70,1776,46),(s*156,1750,12),(s*160,1670,34),(s*70,1590,94)],(s*.42,.08,.9),16,20,'Breastplate')
    cut([(0,1790,84),(0,1660,112),(0,1500,112),(0,1360,76)])
    backbone(grey,gunmetal,[(1480,-104,60),(1580,-118,80),(1680,-122,70)],26)
    # Open ribs: long on the left, short and one snapped on the right.
    for s,j,l in [(1,j,l) for j,l in enumerate((1,.96,.86,.72,.56))]+[(-1,j,l) for j,l in enumerate((.7,.62,.3,.46))]:
        y=1730-j*62
        up=.95-j*.36
        w=30-j*2
        with core(): blade(ceramic if (j+(s<0))%2==0 else grey,[(s*24,y,-130),(s*(150+90*l),y+150*up*l,-250),(s*(210+240*l),y+440*up*l,-250),(s*(190+330*l),y+800*up*l-30*j,-130)],[w,w*1.5,w*1.3,3],18,(.3*s,-.6,1),'Open rib')
        with fine():
            if l>.5: tendon(lacquer,(s*40,y-10,-140),(s*(200+200*l),y+400*up*l-20,-240),4,(0,-30,0),3)
    pauldron(ceramic,1,296,1800,72,136,108,110)
    pauldron(gunmetal,1,240,1842,46,90,96,90)
    pauldron(gunmetal,-1,264,1782,70,120,108,60)
    gorget(gunmetal,soot,1960,134,1736,66,30)
    on('head')
    face=[(1600,4,206,176),(1720,34,212,80),(1830,58,194,-30),(1930,66,164,-80),(2030,52,116,-100),(2120,26,46,-104),(2170,6,-20,-96)]
    with core(): wedge(soot,face,'Skull')
    mask(ceramic,face,[(1620,.12),(1720,.98),(1800,.9),(1846,.42),(1890,.54),(1926,1.05),(2040,1),(2120,.86),(2150,.14)],9,14,0)
    mask(ceramic,face,[(1760,-.1),(1850,-.5),(1890,-.6),(1926,-1.05),(2040,-1),(2120,-.86),(2150,-.14)],9,14,0)
    slit(redlamp,face,1950,0,300,8,0,8)
    for side in (1,-1):
        upper_arm(side,soot,gunmetal,38,3)
        torn(ceramic if side>0 else grey,[(-250,40,46,0,-3),(-90,51,55,0,0),(8,54,58,0,0)],-.3,2.9,(0,44,8,26),4,12,name='Arm plate')
        on('lowerarm',side)
        pin(gunmetal,0,0,0,27,68,'x',8,'Elbow')
        with core(): loft(soot,[(-6,29,32,0,0),(-120,34,40,0,0),(-280,21,27,0,0),(-370,19,34,0,0)],8,name='Forearm')
        shard(grey if side>0 else ceramic,[(36,20,-40),(42,0,36),(36,-220,32),(26,-330,0),(36,-190,-36)],(1,0,0),13,12,'Cuff')
        # Needles for hands, each longer than the forearm.
        for z,l in ((-40,360),(-13,500),(15,450),(42,320)):
            rod(gunmetal,(0,-360,z*.7),(10,-440,z),10,7,5)
            with core(): rod(steel,(10,-430,z),(-16,-430-l,z*1.7),9,1.2,5)
    for side in (1,-1):
        raptor_leg(side,soot,grey if side<0 else gunmetal,gunmetal,ceramic if side>0 else grey,60,37)
        claw_foot(side,gunmetal,steel,26,180)

publish(dict(court_standin=standin,court_enforcer=enforcer,court_heretic=heretic))
