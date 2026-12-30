"""Sector II: four bodies that the foundry has fused together, in the patina finish of the sculpted family.
Run blender -b -t 6 -P scripts/blender/figures_slag.py, then figure_bake.py the same way, then
node scripts/forge-figures.mjs --skin foundry_hand slag_brute foundry_smelter ferrofluid_hound. One body only: add -- slag_brute.

Shells, legs and cables are the tools of figures_warden.py; the paints below give them their colour. Metal that ran and
froze (`pour`) holds the parts together, and no two of them are held in the same way: the brute is half drowned in slag, the
smelter still stands in the open mould it was cast in, the hound bristles with fluid that froze in a magnetic field, and
the trooper was cut in two and welded together again out of line.
Nobody is inside: hollows show works or darkness, never flesh.
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())
exec(Path(__file__).with_name('figures_limbs.py').read_text())
exec(Path(__file__).with_name('figures_blades.py').read_text())

# Every paint is a value of the Zone palettes of Sector II (zonePalettes.ts) or a shade of one. The names on the left are
# those that figures_warden.py builds with.
ink=paint('Tar rubber','352e2a',.74,.02)
inkcloth=paint('Charred cloth','3d3431',.97,0)
porcelain=paint('Verdigris shell','6c7873',.5,.15)
chalk=paint('Pale patina','a09a8d',.55,.1)
skullcap=paint('Pale dome','a09a8d',.5,.1)
graphite=paint('Corroded plate','6e5444',.66,.25)
gunnickel=paint('Fused iron','6b6259',.44,.75)
nickel=paint('Ground steel','a39d90',.34,.85)
slag=paint('Frozen slag','645b55',.66,.3)
# Two polished surfaces: lights run over them when the body moves. Everything else is matt and burnt.
fluid=paint('Wet ferrofluid','565b61',.10,.85)
glass=paint('Glassy slag','6f747a',.13,.85)
# Below the knee everything stood in the fire: soot, a third as bright as the shells above, so that heads and lit edges lead.
sootshell=paint('Sooted shell','3f4643',.72,.08)
sootplate=paint('Sooted plate','40332b',.78,.1)
sootslag=paint('Sooted slag','3a332e',.8,.1)
sootclaw=paint('Sooted claw','4a4541',.6,.3)
resin=paint('Old resin','7a6540',.22,.05)
molten=paint('Molten seam','9a5632',.3,0,1)

exec(Path(__file__).with_name('figures_warden.py').read_text())

def torn_cable(m,points,r=12):
    """A cable that ends in the open: its core stands out of the sleeve."""
    cable(m,points,r,4,1)
    a,b=Vector(points[-2]),Vector(points[-1])
    d=(b-a).normalized()
    with fine(): rod(nickel,b-d*4,b+d*r*2.8,r*.4,r*.2,4)

def drowned_head():
    """A calm face of metal without a mouth. Slag ran over one half of it; in the other half one optic still burns."""
    on('head')
    carry(64,70,(1,.98,1),.06)
    with core(): hull(ink,[(1776,56,74,0,50),(1840,78,112,0,36),(1910,88,124,0,20),(1984,82,116,0,6)],10,.95,'Skull')
    with core(): hull(skullcap,[(1926,97,138,0,24,34,-12),(1976,103,146,0,12,14,0),(2030,90,130,0,-2),(2066,60,92,0,-16),(2084,24,40,0,-26)],14,.95,'Dome')
    with core():
        # Brow and cheek of one casting leave one deep, slanted hole.
        blade(skullcap,[(-108,1958,60),(-66,1952,146),(-8,1922,186)],[40,54,30],34,(0,1,-.2),'Brow')
        hull(chalk,[(1758,30,26,-6,136),(1790,56,54,-4,112),(1840,68,64,-2,104),(1880,64,58,-2,108),(1900,34,40,0,118)],11,.84,'Face')
        blade(chalk,[(-4,1952,166),(-4,1900,196),(-4,1852,178)],[20,28,34],24,(1,0,0),'Nose')
        rod(ink,(-46,1924,90),(-46,1912,158),36,28,8)
        pour(glass,[[(48,2066,-30,44),(66,2024,60,42),(70,1956,112,40),(68,1886,130,34),(62,1806,134,23),(58,1736,132,13)],[(88,2010,-20,40),(100,1920,20,38),(98,1830,40,26),(92,1760,50,14)],[(34,1990,136,24),(32,1930,166,18),(32,1870,172,11)]],130,'Drowned half')
    slot(molten,(-58,1914,168),(-34,1904,184),17,14)
    with core(): lathe(gunnickel,(-88,1908,-6),(-1,0,0),[(0,64),(18,62),(22,40),(6,32)],9,'Ear ring')

def brute(key):
    """The brute: metal ran over its left side, froze, and took the arm with it. What is left of the man is thin."""
    figure(key)
    on('hips')
    with core(): loft(ink,[(946,58,64,0,0),(1016,118,100,0,-2),(1110,122,100,0,-4),(1214,92,76,0,-8)],10)
    with core(): shell(porcelain,[(910,66,124,0,2,-.14,.14),(1004,138,130,0,2,-.5,.5),(1088,162,122,0,0,-1.0,1.0),(1134,154,112,0,-2,-1.2,1.2)],0,0,8,22,name='Pelvis')
    torn(graphite,[(940,188,140,0,-6),(1050,184,136,0,-6),(1130,162,124,0,-6)],-2.6,-.95,(80,14,104,30,64),6,18,name='Tasset')
    ribbons(inkcloth,[(1110,120,96,-4),(930,166,130,-14),(700,190,160,-34)],(2.7,3.3,3.8),(110,120,90),(1,1.25,.8))
    # The belly moves with the hips: a body has at most 16 parts, and the lamps take three.
    with core(): loft(ink,[(1180,86,70,0,-6),(1300,78,64,0,-10),(1440,124,90,0,-8)],9)
    for i,m in enumerate((graphite,gunnickel,porcelain)):
        with core() if i!=1 else fine(): shell(m,[(1164+i*72,92+i*10,92+i*6,0,-4,-1.1,.35),(1204+i*72,104+i*10,100+i*6,0,-6,-1.4,.6),(1252+i*72,106+i*12,98+i*7,0,-6,-1.3,.5)],0,0,5,15,name='Belly plate')
    piston(gunnickel,nickel,(-116,1150,4),(-160,1480,0),18)
    on('chest')
    with core(): loft(ink,[(1400,130,98,0,-8),(1520,170,118,0,-12),(1660,184,120,0,-20),(1764,130,94,0,-26)],11,name='Core')
    # The right side is eaten open: ribs, hoses, dark.
    cage(gunnickel,[(1436,1480,148,120,-10),(1506,1560,172,132,-12),(1582,1640,186,140,-16)],17,.14,2.5,(-1,))
    with core(): shell(porcelain,[(1650,204,146,0,-16,-1.35,-.12),(1716,192,134,0,-20,-1.3,-.10),(1776,140,104,0,-26,-.95,-.3)],0,0,7,24,name='Breast')
    with fine(): loom(ink,gunnickel,[(-40,1450,98),(-92,1530,116),(-78,1640,104)],3,15,(28,-6,-9))
    with core(): shell(graphite,[(1440,160,122,0,-16,2.35,4.1),(1590,196,140,0,-22,2.1,4.35),(1740,160,108,0,-28,2.25,4.2)],0,0,8,20,name='Back')
    # The flood. It came from behind the left shoulder, and tongues of it hang over the breast and down the back.
    with core(): pour(glass,[
        [(66,1800,-150,86),(150,1866,-110,112),(224,1850,-40,104),(170,1790,30,84)],
        [(150,1790,60,72),(120,1690,112,66),(100,1580,136,52),(84,1470,138,36),(80,1390,130,22)],
        [(190,1760,40,74),(196,1650,90,56),(182,1530,110,38),(172,1450,104,22)],
        [(40,1780,70,52),(26,1700,120,40),(20,1630,134,24)],
        [(110,1740,-150,86),(96,1600,-170,66),(80,1460,-166,42),(76,1340,-150,24)],
        [(-20,1790,-160,62),(-70,1720,-164,42),(-90,1640,-160,24)]],280,'Flood')
    # Plates that were standing in it when it froze, broken off at different heights.
    for p,w,k,m in (([(70,1800,-130),(50,1980,-230),(10,2130,-330)],(120,130,30),.3,porcelain),([(170,1850,-130),(210,2060,-210),(230,2260,-330)],(150,120,14),-.2,graphite),([(270,1820,-90),(360,1960,-150),(450,2040,-250)],(120,100,10),-.7,gunnickel)):
        with core(): blade(m,p,w,30,(1,k,.35),'Stuck plate')
    torn_cable(ink,[(20,1800,-190),(-20,1980,-250),(-90,2020,-330)],15)
    for s in (-1,): 
        with core(): shell(graphite,[(1716,150,130,0,-24,-2.6,-.75),(1800,156,136,0,-22,-2.4,-.95),(1864,166,144,0,-24,-2.0,-1.3)],0,0,6,20,name='Collar')
    with core(): loft(ink,[(1700,100,86,0,-26),(1770,78,80,0,0),(1830,62,70,0,30)],9,name='Neck')
    loom(ink,gunnickel,[(-70,1850,-40),(-112,1830,-130),(-90,1720,-150)],3,14,(-17,-8,14))
    ember(molten,[(24,1902,6),(96,1976,-26),(196,1992,-26),(300,1944,-6),(344,1850,14)],((.02,.34),(.40,.46),(.54,.94)),20)
    ember(molten,[(152,1700,176),(140,1600,186),(122,1500,176)],((0,.5),(.62,.78)),13)
    drowned_head()
    on('chest')

    # The arm of slag: no hand, one mass, broken off flat where it left the floor.
    on('upperarm',1)
    with core(): pour(slag,[[(30,40,0,112),(46,-70,0,104),(40,-190,4,92),(24,-300,4,86)],[(100,10,-60,66),(120,-120,-50,46),(112,-230,-40,28)],[(60,20,90,58),(70,-110,96,40),(60,-200,90,22)]],130,'Arm of slag')
    shell(chalk,[(-190,140,136,30,0,.2,1.9),(-70,166,152,30,0,-.1,2.3),(30,158,146,30,0,.3,2.0)],0,0,7,18,name='Drowned plate')
    on('lowerarm',1)
    pin(gunnickel,14,0,0,84,190,'x',10,'Elbow')
    with core():
        pour(slag,[[(10,-20,0,80),(20,-140,0,98),(34,-260,0,116),(40,-370,0,112),(30,-450,0,90)],
            [(120,-230,20,58),(150,-330,30,64),(170,-470,30,50),(180,-640,16,32),(170,-800,-10,13)],
            [(20,-420,70,70),(24,-560,96,52),(14,-720,110,34),(-20,-900,96,13)],
            [(70,-420,-50,66),(90,-560,-76,46),(92,-700,-96,28),(80,-830,-120,12)],
            [(-50,-380,-20,60),(-76,-500,-30,42),(-96,-620,-20,24),(-120,-710,0,11)]],300,'Mass')
        # What it swallowed: a girder, a clamp, bars.
        blade(graphite,[(130,-120,-70),(220,-40,-130),(330,100,-190)],[90,70,8],34,(0,.2,1),'Girder')
    with core(): shell(porcelain,[(-236,150,150,20,4,-.7,1.6),(-150,136,138,18,2,-1.0,2.0),(-70,112,118,14,0,-.7,1.7)],0,0,7,18,name='Drowned plate')
    ember(molten,[(150,-160,70),(186,-290,84),(204,-420,76),(214,-560,56),(206,-700,24)],((0,.36),(.42,.47),(.56,1)),17)
    with fine(): cord(ink,(-60,20,-60),(-110,-330,-120),17,(-60,0,-60))

    # The other arm is bare works: two bars, a ram, three hooks.
    upper_arm(-1,ink,gunnickel,50,0)
    shoulder(porcelain,.86,10)
    with core(): shell(graphite,[(-296,54,62,2,-6,-.5,2.0),(-222,64,72,2,-4,-.8,2.3),(-150,58,68,2,0,-.6,2.1)],0,0,6,15,name='Upper shell')
    on('lowerarm',-1)
    pin(gunnickel,0,0,0,46,112,'x',9,'Elbow')
    with core():
        rod(gunnickel,(26,0,-20),(20,-360,-8),19,15,7)
        rod(gunnickel,(-24,0,18),(-14,-360,10),16,13,7)
        shell(chalk,[(-250,52,58,6,0,-.4,2.0),(-150,60,66,6,0,-.8,2.5),(-50,50,58,4,-2,-.5,2.1)],0,0,6,15,name='Fore shell')
    piston(gunnickel,nickel,(6,-20,56),(4,-350,34),12)
    with fine(): cord(ink,(20,-10,-50),(14,-360,-34),11,(16,0,-26))
    talons(gunnickel,ink,-350,300,3,46,36)

    for side in (1,-1):
        on('upperleg',side)
        with core(): loft(ink,[(56,80,90,-10,0),(-40,94,106,0,0),(-200,78,88,3,4),(-390,58,66,6,10),(-456,58,64,7,12)],9,name='Thigh')
        thigh_shell(porcelain if side>0 else graphite,1.18)
        on('lowerleg',side)
        with core(): loft(ink,[(44,54,56,0,2),(-30,60,66,0,0),(-150,64,76,0,-22),(-320,48,54,1,-28),(-462,48,54,3,-24)],9,name='Shin')
        lathe(gunnickel,(-70,0,0),(1,0,0),[(0,56),(140,56)],9,'Knee joint')
        if side>0:
            # It stood in the metal up to the shin.
            with core(): pour(sootslag,[[(0,-150,10,66),(2,-270,4,84),(6,-380,14,98),(8,-440,30,104)],[(40,-90,40,34),(50,-200,50,44)]],90,'Boot of slag')
            with core(): hull(sootshell,[(-34,40,30,0,62),(0,60,42,0,58),(60,44,30,0,50)],9,.9,'Knee cap')
        else: shin_shell(sootshell,sootplate,1.42)
        on('foot',side)
        with core(): loft(ink if side<0 else sootslag,[(-135,72 if side<0 else 92,134,2,40),(-92,66 if side<0 else 88,126,2,35),(-50,56 if side<0 else 78,86,1,6),(66,48,58,0,0)],8,box=.8,name='Boot')
        for x in (-42,0,42):
            with core(): blade(sootclaw,[(x,-66,104),(x*1.08,-82,170),(x*1.16,-130,208)],[38,36,10],42,(1,0,0),'Toe')

def mould(m,s,at,turn,outline,cast,lit,t=58):
    """One half of a casting mould: a thick torn slab, and in it the dark hollow of one half of a person.
    outline and cast: (away from the middle, up). `lit` holds the parts of the hollow's edge that still burn."""
    x,n=Vector((s*cos(turn),0,sin(turn))),Vector((-s*sin(turn),0,cos(turn)))
    place=lambda q,push=0:Vector(at)+x*q[0]+Vector((0,q[1],0))+n*push
    k=len(outline)
    mid=(sum(q[0] for q in outline)/k,sum(q[1] for q in outline)/k)
    inner=[(q[0]+(mid[0]-q[0])*.13,q[1]+(mid[1]-q[1])*.05) for q in outline]
    v=[tuple(place(q,-t)) for q in inner]+[tuple(place(q,-t*.3)) for q in outline]+[tuple(place(q)) for q in outline]
    with core(): part('Mould',m,(0,0,0),v,skin(k,3))
    j=len(cast)
    v=[tuple(place(q,-6)) for q in cast]+[tuple(place(q,4)) for q in cast]
    with core(): part('Hollow',ink,(0,0,0),v,skin(j,2))
    ember(molten,[place(q,8) for q in cast],lit,14)

def empty_head():
    """A face and nothing behind it. The plate hangs in front of the neck on its own cables."""
    on('head')
    carry(24,74,(1,1,1),.1)
    with core():
        shell(chalk,[(1770,30,44,0,96,-1.1,1.1),(1812,60,70,0,84,-1.35,1.35),(1880,82,92,0,74,-1.5,1.5),(1950,84,98,0,70,-1.55,1.5),(2020,74,88,0,64,-1.5,1.2),(2076,44,58,0,60,-1.5,.7)],0,0,10,13,True,'Face')
        blade(chalk,[(-86,1956,104),(-44,1950,164),(0,1932,186),(44,1950,164),(86,1962,104)],[14,30,34,30,14],22,(0,1,-.3),'Brow')
        blade(chalk,[(0,1940,172),(0,1892,190),(0,1850,174)],[18,24,30],22,(1,0,0),'Nose')
    for s in (-1,1):
        with core(): blade(ink,[(s*22,1912,172),(s*46,1914,164),(s*68,1922,146)],[14,30,10],12,(0,1,0),'Eye hollow')
    slot(molten,(34,1910,176),(56,1917,168),11,14)
    with fine(): blade(ink,[(-34,1806,150),(0,1800,160),(34,1806,150)],[4,8,4],8,(0,1,0),'Joint')
    with core(): shard(graphite,[(14,2086,118),(60,2052,122),(84,1980,110),(92,1930,70),(98,2010,20),(66,2100,36)],(.5,.5,.7),14,8,'Patch')
    # Where the skull should be: a stump and what still leads to the face.
    with core(): lathe(gunnickel,(0,1800,-24),(0,1,.1),[(0,56),(30,60),(52,46),(52,30),(20,24)],9,'Stump')
    for x,y,b in ((-62,2010,-46),(62,1990,-56),(-52,1840,-20),(48,1850,-26),(0,2050,-70)):
        with core() if y>1900 else fine(): cable(ink if x else gunnickel,[(x*.5,1828,-26),(x*1.1,(1828+y)/2+20,b),(x,y,76 if x else 90)],10 if x else 13,4,1)

def smelter(key):
    """The smelter: thin, and still standing in the open mould that it was cast in. The mould is taller than the man."""
    figure(key)
    on('hips')
    with core(): loft(ink,[(950,44,50,0,-4),(1010,90,74,0,-4),(1086,92,72,0,-6),(1190,56,48,0,-12)],9)
    with core(): shell(porcelain,[(930,46,92,0,2,-.10,.10),(1012,98,98,0,2,-.42,.42),(1084,118,92,0,-2,-.95,.95),(1118,114,84,0,-4,-1.1,1.1)],0,0,7,16,name='Pelvis')
    # A skirt that ran from the hips and froze before it reached the floor.
    with core(): pour(slag,[
        [(-104,1112,-20,44),(-150,960,-40,40),(-176,780,-64,32),(-190,600,-92,22),(-196,450,-116,10)],
        [(-60,1110,-76,46),(-84,940,-130,42),(-96,700,-178,34),(-104,470,-214,22),(-104,300,-236,10)],
        [(20,1110,-86,46),(24,920,-150,40),(30,720,-196,28),(30,560,-226,11)],
        [(84,1112,-60,46),(124,930,-108,40),(150,720,-156,34),(164,520,-190,24),(168,340,-214,10)],
        [(112,1100,4,36),(152,980,0,32),(176,840,-16,20),(180,740,-20,10)]],330,'Skirt')
    on('spine')
    with core(): loft(ink,[(1170,46,42,0,-18),(1300,40,38,0,-22),(1440,62,48,0,-18)],7)
    for i in range(4):
        with core() if i%2==0 else fine(): lathe(gunnickel,(0,1190+i*62,-18),(0,1,0),[(0,38),(8,60),(28,60),(38,38)],7,'Vertebra')
    piston(gunnickel,nickel,(50,1160,4),(74,1480,4),12)
    cable(ink,[(-46,1160,10),(-78,1300,24),(-64,1470,18)],14,4,1)
    on('chest')
    with core(): loft(ink,[(1400,56,42,0,-34),(1510,84,54,0,-42),(1650,118,66,0,-44),(1760,82,60,0,-40)],9,name='Core')
    # The ribs hold a lump of old resin.
    with core(): pour(resin,[[(-10,1560,20,56),(16,1510,26,46),(6,1450,20,24)],[(30,1590,16,34)]],70,'Resin')
    cage(gunnickel,[(1424,1470,98,84,-10),(1486,1532,114,94,-12),(1550,1596,126,100,-16)],14,.16,2.5)
    with core(): shell(porcelain,[(1640,164,116,0,-14,-1.35,-.08),(1722,150,96,0,-20,-1.2,-.10),(1766,106,76,0,-26,-.9,-.3)],0,0,6,18,name='Breast')
    with core(): shell(graphite,[(1612,162,118,0,-14,.12,1.3),(1722,150,96,0,-20,.12,1.2),(1766,106,76,0,-26,.3,.9)],0,0,6,18,name='Breast')
    with core(): loft(ink,[(1700,76,66,0,-36),(1770,58,60,0,-28),(1812,48,52,0,-22)],8,name='Neck')
    # The mould. The left half is whole; the right one broke off at the height of the ear.
    person=[(0,-560),(120,-540),(128,-330),(196,-200),(224,-20),(196,86),(70,124),(58,170),(106,230),(112,310),(66,386),(0,404)]
    mould(graphite,1,(66,1800,-176),-.42,[(-26,-470),(70,-660),(150,-560),(236,-640),(372,-520),(380,-130),(330,-60),(388,40),(352,300),(236,326),(206,440),(130,590),(40,520),(-26,540)],person,((.30,.47),(.51,.55),(.62,.92)))
    mould(porcelain,-1,(-66,1800,-176),-.30,[(-26,-520),(80,-600),(170,-500),(300,-560),(350,-230),(290,-150),(344,30),(236,70),(180,-20),(110,176),(-26,140)],person[:6]+[(70,110),(0,120)],((.36,.56),(.62,.68)))
    with core():
        blade(gunnickel,[(-250,1640,-196),(0,1650,-168),(260,1640,-206)],[60,92,60],46,(0,1,0),'Hinge beam')
        pour(glass,[[(40,1790,-140,60),(120,1830,-130,56),(190,1790,-90,40),(200,1690,-60,20)],[(-50,1780,-140,56),(-130,1770,-130,44),(-170,1690,-110,20)],[(10,1750,-160,60),(16,1600,-190,40),(20,1470,-200,16)]],120,'Weld')
    torn_cable(ink,[(-210,1840,-250),(-260,2020,-270),(-220,2140,-330)],14)
    empty_head()
    for side in (1,-1):
        upper_arm(side,ink,gunnickel,40,0)
        shoulder(graphite if side>0 else chalk,.82,9)
        with fine(): shell(porcelain,[(-280,46,54,2,-6,-.4,1.9),(-216,54,60,2,-2,-.7,2.2),(-150,50,56,2,0,-.5,2.0)],0,0,6,13,name='Upper shell')
        on('lowerarm',side)
        pin(gunnickel,0,0,0,32,80,'x',8,'Elbow')
        with core(): loft(ink,[(20,32,34,0,0),(-120,38,42,0,0),(-300,26,30,0,0),(-400,22,30,0,0)],8,name='Forearm')
        gauntlet(chalk if side>0 else porcelain,.8)
        if side>0:
            # The fingers ran, too: three of them are one piece.
            with core(): pour(glass,[[(4,-330,0,40),(10,-430,-26,28),(16,-560,-46,18),(-10,-690,-60,9)],[(6,-430,10,28),(24,-570,24,19),(4,-760,30,9)],[(4,-420,34,24),(16,-520,62,16),(-6,-620,76,9)]],110,'Hand of slag')
        else: talons(gunnickel,ink,-390,300,4,24,24)
    for side in (1,-1):
        hock_leg(side,graphite if side<0 else porcelain,sootshell if side<0 else sootplate,sootclaw,sootclaw,60,37)
        claw_foot(side,ink,sootclaw,27,184)

def bristle(m,mid,out,rows,r=24,name='Spike'):
    """Fluid that froze while a magnet pulled at it: cones in rows, longest in the middle. rows: (along, across, length)."""
    mid,out=Vector(mid),Vector(out).normalized()
    for k,(a,b,l) in enumerate(rows):
        foot=mid+Vector(a)*1+Vector(b)*1
        way=(out+(foot-mid)*.0042).normalized()
        with core() if l>150 else fine(): lathe(m,foot-way*24,way,[(0,r*1.35),(24+l*.22,r*.72),(24+l,r*.07)],5 if not crowd else 6,name)

def hound(key):
    """The hound: a stripped cage on four legs. Its face is split down the middle and stands open, and the fluid that
    broke out of it froze in spikes. It runs on all fours, so in this standing pose up is forward: back -z, belly +z."""
    figure(key,short=('rig_medium','anim_hound'))
    on('hips')
    with core(): loft(ink,[(330,50,46,0,-30),(430,88,88,0,-36),(560,92,96,0,-34),(640,74,78,0,-30)],8,name='Pelvis')
    for s in (-1,1):
        with core(): shell(porcelain if s>0 else graphite,[(400,104,112,0,-40,*sorted((s*1.2,s*3.0))),(500,126,128,0,-40,*sorted((s*1.05,s*3.0))),(610,108,116,0,-36,*sorted((s*1.3,s*3.0)))],0,0,6,16,name='Hip shell')
    for k,(y,z,q,w,r) in enumerate(((400,-130,310,-256,30),(320,-250,240,-376,23),(246,-370,180,-494,17))):
        with core(): lathe(gunnickel if k%2 else ink,(0,y,z),(0,q-y,w-z),[(0,r*.8),(20,r),(130,r*.9),(158,r*.55)],6,'Tail joint')
    with core(): blade(nickel,[(0,186,-484),(16,110,-580),(4,24,-690)],[24,34,3],14,(1,0,0),'Tail blade')
    on('chest')
    with core(): loft(ink,[(540,60,60,0,-44),(700,66,62,0,-46),(900,84,78,0,-40),(1100,110,102,0,-34),(1240,80,84,0,-24)],8,name='Core')
    with core(): pour(fluid,[[(0,620,-120,40),(6,780,-146,56),(0,950,-160,74),(0,1120,-150,86),(0,1230,-110,56)],[(80,1130,-96,56),(150,1090,-40,34),(170,1010,10,14)],[(-80,1090,-96,52),(-140,1010,-50,30),(-150,920,-10,13)],[(60,900,-120,38),(110,840,-60,16)]],190,'Flood')
    cage(gunnickel,[(640,690,116,108,-34),(742,792,134,122,-36),(844,896,152,134,-38),(948,1000,166,142,-40)],15,.26,2.6,skip=((1,1),))
    with fine(): cable(resin,[(40,640,64),(56,860,92),(44,1080,86)],17,5)
    with core(): shell(porcelain,[(1010,186,158,0,-38,.5,1.9),(1110,194,160,0,-34,.4,2.1),(1220,140,122,0,-28,.5,2.0)],0,0,6,18,name='Chest shell')
    with core(): shell(chalk,[(1050,186,158,0,-38,-1.8,-.4),(1140,186,152,0,-34,-2.0,-.4),(1226,134,118,0,-28,-1.9,-.6)],0,0,6,18,name='Chest shell')
    # The mane: pulled up and back, as if the magnet were still there.
    bristle(fluid,(0,1010,-206),(0,-.45,-1),[((0,y,0),(x,0,-abs(x)*-.4),l) for y,x,l in ((200,0,150),(130,-54,190),(130,54,210),(60,0,300),(20,-84,170),(10,78,190),(-50,-40,250),(-60,44,220),(-140,0,240),(-200,-46,140),(-220,40,150),(-300,0,130))],30)
    ember(molten,[(104,1236,-96),(140,1130,-134),(118,980,-150),(84,820,-144),(60,680,-120)],((0,.30),(.37,.43),(.52,.90)),14)
    ember(molten,[(-104,1236,-96),(-132,1120,-134),(-108,960,-152)],((.12,.5),(.62,.94)),14)
    with core(): loft(ink,[(1200,72,70,0,-20),(1300,62,66,0,0),(1380,56,62,0,10)],8,name='Neck')
    on('head')
    with core(): hull(ink,[(1356,50,96,0,20),(1410,74,132,0,20),(1470,72,130,0,8),(1520,42,92,0,-14)],10,.95,'Skull')
    with core(): hull(skullcap,[(1446,86,148,0,-4,16,0),(1486,86,146,0,-10,8,0),(1524,66,118,0,-20),(1548,26,56,0,-34)],13,.95,'Dome')
    # A blank face, torn open from below by what was behind it.
    for s,m,k in ((1,chalk,0),(-1,porcelain,.12)):
        with core(): shell(m,[(1318-k*200,70,176,s*22,0,*sorted((s*(.62+k),s*1.25))),(1366,84,184,s*12,-4,*sorted((s*(.42+k),s*1.5))),(1420,90,178,s*4,-6,*sorted((s*(.20+k),s*1.55))),(1466,90,164,0,-6,*sorted((s*.05,s*1.55)))],0,0,7,18,True,'Face half')
        with core(): blade(m,[(s*8,1470,178),(s*50,1472,154),(s*92,1470,70)],[26,40,14],26,(0,1,-.3),'Brow half')
        slot(molten,(s*34,1440,174),(s*(58 if s>0 else 50),1448,156),13 if s>0 else 9,14)
        with core(): blade(gunnickel,[(s*88,1400,30),(s*78,1330,110),(s*(50+k*200),1262,214)],[44,38,4],20,(0,.8,.6),'Jaw hook')
    bristle(fluid,(0,1398,104),(0,.02,1),[((0,y,0),(x,0,-abs(x)*.4),l) for y,x,l in ((8,0,330),(-26,30,250),(26,24,190),(-34,-20,290),(12,-34,240),(-62,8,200),(40,-14,150))],25)
    for side in (1,-1):
        on('upperarm',side)
        pin(gunnickel,0,0,0,56,130,'x',8,'Shoulder joint')
        with core(): loft(ink,[(30,58,60,0,0),(-120,52,56,4,0),(-250,38,42,0,4)],7,name='Upper leg')
        with core(): shell(graphite if side>0 else porcelain,[(-210,50,62,0,0,.7,2.4),(-90,82,92,0,0,-.1,3.1),(70,86,98,0,0,.2,2.9)],0,0,6,17,name='Shoulder plate')
        piston(gunnickel,nickel,(-40,-10,54),(-30,-236,44),14)
        on('lowerarm',side)
        with core(): pin(nickel,0,0,0,40,104,'z',7,'Elbow')
        with core(): loft(ink,[(14,42,44,0,0),(-160,36,40,6,0),(-396,28,30,8,0)],7,name='Fore leg')
        with core(): shell(sootshell if side>0 else sootplate,[(-350,42,50,6,0,-.4,2.4),(-190,56,64,6,0,-.9,2.8),(-20,54,62,2,0,-.6,2.6)],0,0,6,15,name='Fore shell')
        with core(): blade(gunnickel,[(40,-20,-20),(110,70,-60),(124,190,-130)],[50,40,3],18,(0,.4,1),'Elbow spur')
        with core(): block(ink,34,-418,0,116,56,104,14,0,'Paw')
        for z in (-36,0,36):
            with core(): blade(sootclaw,[(70,-414,z),(130,-408,z*1.3),(186,-448,z*1.5)],[32,30,3],24,(0,0,1),'Claw')
        on('upperleg',side)
        with core(): loft(ink,[(60,72,76,-6,0),(-60,68,74,0,6),(-236,40,44,0,10)],8,name='Haunch')
        with core(): shell(porcelain if side>0 else chalk,[(-200,52,62,0,8,-.2,2.3),(-70,82,92,0,4,-.5,2.7),(74,80,88,-4,0,0,2.4)],0,0,7,18,name='Haunch shell')
        piston(gunnickel,nickel,(30,20,-90),(16,-236,-60),17)
        on('lowerleg',side)
        pin(nickel,0,0,0,36,96,'x',7,'Knee')
        with core(): loft(ink,[(6,42,42,0,0),(-120,34,36,0,-14),(-244,32,34,0,-6)],7,name='Hind leg')
        if side<0:
            with core(): pour(sootslag,[[(0,-70,-8,42),(2,-160,-10,50),(0,-236,0,56)]],44,'Clot')
        else:
            with fine(): shell(sootplate,[(-220,42,46,0,-6,-1.2,1.2),(-120,50,54,0,-12,-1.4,1.4),(-30,48,52,0,0,-1.0,1.0)],0,0,6,14,name='Shin shell')
        with core(): block(ink,0,-262,22,104,60,142,14,0,'Hind paw')
        for x in (-34,0,34):
            with core(): blade(sootclaw,[(x,-262,80),(x*1.2,-258,134),(x*1.3,-289,180)],[30,28,3],22,(1,0,0),'Claw')

def askew(shift,roll=0,at=(0,1500,0)):
    """Right after on('chest') or on('head'): the part above a cut slid sideways and tipped before it was welded on again."""
    global frame
    mid=Vector(at)
    frame=Matrix.Translation(mid+Vector(shift))@Matrix.Rotation(roll,4,'Z')@Matrix.Translation(-mid)@frame

def welded_head():
    """A blank plate welded over the face. A torch went through it once, and only the middle of that cut still burns."""
    on('head')
    carry(34,40,(1,1,1),.08)
    with core(): hull(ink,[(1776,46,70,0,50),(1840,72,108,0,34),(1910,84,122,0,18),(1984,80,112,0,4)],10,.95,'Skull')
    with core(): hull(porcelain,[(1936,96,132,0,16,30,-14),(1984,100,138,0,8,12,0),(2032,86,120,0,-6),(2064,56,86,0,-18),(2080,22,38,0,-28)],14,.95,'Dome')
    with core():
        # Two halves of one flat plate. The lower one slid along the cut and hangs further left.
        shard(chalk,[(-92,1944,84),(-20,1966,150),(78,1998,104),(80,2044,70),(34,2086,60),(-44,2076,66),(-94,2010,62)],(0,.12,1),22,34,'Face plate')
        shard(chalk,[(-80,1918,104),(12,1944,162),(104,1974,92),(106,1870,84),(88,1772,108),(48,1742,132),(-22,1748,136),(-62,1786,118),(-84,1850,98)],(0,-.05,1),22,42,'Face plate')
        blade(ink,[(-92,1930,100),(0,1956,144),(92,1986,100)],[30,34,30],20,(0,1,0),'Cut')
    slot(molten,(-30,1946,158),(16,1960,163),14,24)
    with core(): pour(glass,[[(100,1962,66,20),(102,1890,76,22),(92,1810,92,17),(82,1750,96,8)],[(102,1930,30,18),(98,1870,0,14)]],50,'Weld bead')
    with core(): lathe(gunnickel,(-84,1906,-4),(-1,0,0),[(0,56),(16,54),(20,36),(6,30)],9,'Ear ring')
    loom(ink,gunnickel,[(-70,1900,-60),(-96,1840,-140),(-60,1730,-130)],2,13,(-12,-8,12))

def hand(key):
    """The trooper: cut through once from the left hip to the right shoulder and welded together again, a hand's breadth out of line.
    The right arm ends in the hooked jaw that did it."""
    figure(key)
    on('hips')
    with core(): loft(ink,[(946,46,54,0,-4),(1006,98,80,0,-4),(1080,102,82,0,-6),(1190,70,58,0,-10)],9)
    with core(): shell(porcelain,[(924,54,98,0,2,-.12,.12),(1008,108,104,0,2,-.45,.45),(1084,130,98,0,0,-1.0,1.0),(1122,126,90,0,-2,-1.15,1.15)],0,0,8,17,name='Pelvis')
    torn(graphite,[(940,150,116,0,-6),(1040,148,112,0,-6),(1118,132,102,0,-6)],.7,2.5,(84,20,110,34,60),6,16,name='Tasset')
    ribbons(inkcloth,[(1100,112,88,-4),(930,146,118,-14),(720,170,140,-30)],(2.5,3.1,3.8),(96,104,84),(1,1.25,.8))
    # The belly moves with the hips, as on the brute: a body has at most 16 parts.
    with core(): loft(ink,[(1170,70,58,0,-10),(1300,64,54,0,-14),(1450,92,68,0,-12)],8)
    for i,m in enumerate((graphite,gunnickel)):
        with core() if i==0 else fine(): shell(m,[(1150+i*74,72+i*4,72+i*3,0,-6,-1.0,.5),(1192+i*74,82+i*6,80+i*4,0,-8,-1.3,.8),(1240+i*74,80+i*6,74+i*4,0,-8,-1.2,.7)],0,0,5,14,name='Belly plate')
    piston(gunnickel,nickel,(76,1150,-20),(112,1470,-20),14)
    on('chest')
    # Below the cut: the right flank, its flat upper face open to the dark.
    with core(): loft(ink,[(1400,88,64,0,-12),(1510,126,88,0,-12),(1600,132,88,-6,-16)],10,name='Lower core')
    with core(): shell(porcelain,[(1420,112,96,-8,-10,-1.5,.1),(1500,146,116,-14,-10,-1.75,-.1),(1572,166,122,-20,-12,-1.8,-.45),(1636,172,118,-24,-16,-1.8,-.95)],0,0,8,22,name='Flank')
    cage(gunnickel,[(1440,1490,122,96,-10),(1510,1562,142,110,-12)],15,.14,2.5,(1,))
    # Above it: everything slid to the left and tipped.
    askew((40,14,6),-.13)
    with core(): loft(ink,[(1560,140,88,0,-16),(1660,150,92,0,-20),(1756,96,72,0,-28)],10,name='Upper core')
    with core(): shell(graphite,[(1548,158,124,0,-10,.15,1.35),(1626,176,130,0,-12,-.35,1.45),(1706,166,112,0,-18,-1.0,1.3),(1760,118,86,0,-26,-.9,.95)],0,0,9,24,name='Breast')
    with core(): shell(chalk,[(1530,140,108,0,-18,2.3,4.0),(1640,170,122,0,-22,2.1,4.2),(1744,136,98,0,-28,2.25,4.05)],0,0,8,18,name='Back')
    # The weld: a bead that lies in the cut, front and back. It sagged in one place before it set.
    with core(): pour(glass,[
        [(136,1486,40,20),(100,1508,94,26),(24,1556,114,24),(-60,1606,110,29),(-126,1652,78,25),(-156,1690,20,24)],
        [(96,1512,110,24),(92,1452,112,17),(90,1400,104,8)],
        [(-156,1690,20,24),(-130,1680,-86,25),(-30,1616,-138,28),(80,1540,-122,25),(136,1486,-40,20)]],190,'Weld')
    # What stood over the left shoulder when the halves slid: a slab whose upper rim is the same cut.
    with core():
        shard(graphite,[(70,1744,-104),(190,1752,-120),(318,1836,-150),(346,1930,-166),(236,1996,-172),(112,2096,-180),(70,2060,-172),(44,1880,-136)],(.16,.12,1),34,12,'Off-cut')
        blade(gunnickel,[(-40,1690,-150),(90,1770,-184),(250,1830,-204)],[50,60,30],34,(0,1,0),'Brace')
    ember(molten,[(346,1932,-140),(236,1998,-146),(112,2098,-154)],((0,.30),(.42,.48),(.58,.94)),16)
    ember(molten,[(136,1494,92),(62,1546,143),(-30,1598,148),(-116,1656,116)],((0,.36),(.45,.52),(.64,.95)),12)
    with core(): loft(ink,[(1700,80,72,0,-34),(1764,62,68,0,-20),(1826,52,62,0,-6)],8,name='Neck')
    with core(): shell(gunnickel,[(1716,118,104,0,-26,-2.6,-.75),(1780,112,100,0,-22,-2.4,-1.0),(1812,114,102,0,-24,-2.1,-1.3)],0,0,6,16,name='Collar')
    welded_head()
    for side in (1,-1):
        upper_arm(side,ink,gunnickel,44,0)
        shoulder(chalk if side>0 else porcelain,1.06 if side>0 else .8,10)
        with core(): shell(graphite if side>0 else porcelain,[(-290,48,56,2,-6,-.4,1.9),(-216,58,66,4,-2,-.7,2.2),(-140,56,64,6,0,-.5,2.0)],0,0,6,14,name='Upper shell')
        on('lowerarm',side)
        pin(gunnickel,0,0,0,38,94,'x',9,'Elbow')
    on('lowerarm',1)
    with core(): loft(ink,[(20,34,36,0,0),(-120,42,46,0,0),(-326,28,38,0,0)],8,name='Forearm')
    gauntlet(porcelain,1.02)
    talons(gunnickel,ink,-316,210,3,34,28)
    on('lowerarm',-1)
    # The cutter grew into the arm: slag up to the elbow, one long hooked jaw, and the stump of the other.
    with core():
        pour(slag,[[(0,-20,0,46),(6,-130,-6,52),(2,-240,8,66),(14,-340,4,54),(8,-440,14,46)],[(46,-150,-40,34),(40,-260,-66,34),(20,-370,-70,16)],[(-34,-250,40,34),(-30,-350,60,24),(-24,-450,56,10)]],130,'Grown sleeve')
        shell(graphite,[(-360,70,82,12,4,-.5,1.5),(-230,90,98,8,4,-.9,2.1),(-60,66,76,2,0,-.7,1.6)],0,0,6,17,name='Sleeve plate')
        blade(gunnickel,[(26,-260,64),(34,-520,96),(28,-770,112),(8,-900,70),(0,-936,-40)],[70,104,100,74,3],30,(0,.2,1),'Long jaw')
        blade(gunnickel,[(6,-360,-60),(8,-500,-84),(6,-590,-70)],[64,70,34],34,(0,.2,1),'Stump')
        blade(nickel,[(24,-520,40),(18,-760,54),(4,-880,24)],[10,22,8],14,(0,.2,1),'Ground edge')
        blade(graphite,[(16,-50,-30),(50,60,-104),(48,190,-180)],[74,56,3],22,(0,.3,1),'Elbow spur')
    ember(molten,[(40,-400,140),(44,-540,152),(38,-770,166),(16,-890,120)],((0,.30),(.38,.44),(.55,.94)),13)
    piston(gunnickel,nickel,(20,-60,84),(30,-420,120),13)
    with fine(): cord(ink,(0,60,-44),(30,-170,-70),14,(14,0,-34))
    for side in (1,-1):
        on('upperleg',side)
        with core(): loft(ink,[(56,62,72,-12,0),(-40,78,90,-2,0),(-200,64,74,3,4),(-390,44,52,6,10),(-456,44,48,7,12)],9,name='Thigh')
        thigh_shell(graphite if side>0 else porcelain,1.02)
        on('lowerleg',side)
        with core(): loft(ink,[(44,42,44,0,2),(-30,46,50,0,0),(-150,50,60,0,-22),(-320,36,42,1,-28),(-462,36,40,3,-24)],8,name='Shin')
        lathe(gunnickel,(-52,0,0),(1,0,0),[(0,44),(104,44)],8,'Knee joint')
        shin_shell(sootplate if side>0 else sootshell,sootclaw,1.1)
        claw_foot(side,ink,sootclaw,34,184)

publish(dict(foundry_hand=hand,slag_brute=brute,foundry_smelter=smelter,ferrofluid_hound=hound))
