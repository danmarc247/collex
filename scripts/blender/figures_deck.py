"""The people of the Outposts in the deck suit (people_suit.py). The crew that walks about in Outpost-04: Pell, Solis,
Kroll, the sweeper, the courier and the runner. At their stations: Pell (`op_quartermaster`), Solis (`op_optics_tech`)
and Kroll (`op_telemetry_archivist`) with their hands at work. Marguerite (`op_lamp_rigger`) and Philippa
(`op_records_clerk`) only have a station: figures_posts.py.

  blender -b -t 4 --python-exit-code 1 -P scripts/blender/figures_deck.py [-- crew_pell]
  blender -b -t 4 --python-exit-code 1 -P scripts/blender/figure_bake.py -- crew_pell
  node scripts/forge-people.mjs crew_pell

From the camera of the game a person is 150 pixels high and seen from above, so each has one shape larger than the body
that nobody else has, on the back or over the head: Pell's three thick vessels, Solis's great lens, Kroll's crossbar,
the sweeper's drum, the courier's slab, the runner's cowl. Each has one lamp and one colour.
Limbs, head and what hangs from gear() turn on their own
(hubNpcView/stride.ts), so nothing may cross a joint, hoses end at the neck ring and not at the helmet, and what a hand holds stays off the floor by 60.
"""
from pathlib import Path
exec(Path(__file__).with_name('people_bench.py').read_text())
exec(Path(__file__).with_name('people_suit.py').read_text())

def pell(key,work=False):
    """The stores: broad, heavy, a rack of sealed vessels as wide as the shoulders. One place in it is empty."""
    person(key)
    for side in (1,-1): suit_leg(side,1.08,graphite,porcelain if side>0 else rosy,porcelain if side<0 else None)
    suit_body(1.16,26,porcelain)
    on('hips')
    for s in (-1,1):
        with core(): hull(ink,[(1000,30,52,s*168,-10),(1024,36,60,s*170,-10),(1110,34,58,s*164,-10),(1128,26,48,s*160,-10)],8,.7,'Belt pouch')
    on('chest')
    # The rack: three vessels as thick as a thigh and wider together than the shoulders, of unlike height. The third was
    # sheared off above its clamp.
    with core(): block(gunnickel,0,1440,-190,560,70,64,8,0,'Rack foot')
    with core(): block(gunnickel,-60,1720,-190,500,46,56,8,0,'Rack bar')
    tank(chalk,-226,1290,2330,-290,112)
    tank(graphite,8,1270,2060,-306,112)
    with core(): lathe(rosy,(-226,1840,-290),(0,1,0),[(0,116),(150,116)],12,'Band')
    with core(): hull(porcelain,[(1230,66,66,240,-290),(1270,110,110,240,-290),(1520,110,110,240,-290),(1660,108,108,240,-290,-86,40)],11,1,'Sheared vessel')
    with fine():
        for x in (-226,8,240): lathe(gunnickel,(x,1430,-292),(0,1,0),[(0,118),(36,118)],11,'Clamp')
    for s in (-1,1): 
        with core(): blade(gunnickel,[(s*150,1690,-150),(s*150,1788,-40),(s*138,1756,82),(s*126,1600,136)],[44,46,44,34],18,(1,0,0),'Harness')
    # A hose runs from the tall vessel round to the neck ring.
    with core(): cable(ink,[(-226,2360,-290),(-330,2240,-150),(-270,1880,10),(-110,1780,70)],20,5,2)
    # A low helmet, flat and wide like a lid.
    helm(graphite,shine(smooth_shell),1.16,1.04,-34)
    # The mask: a broad black visor, cracked across, above two canisters.
    with core(): shell(visor,[(1916,112,134,0,8,-1.12,1.12),(1960,118,140,0,8,-1.18,1.18),(1994,114,134,0,8,-1.05,1.05)],0,0,8,12,name='Visor')
    with core(): hull(graphite,[(1804,58,52,0,84),(1840,82,66,0,88),(1892,92,70,0,82),(1922,88,58,0,82)],9,.8,'Mask')
    filters(chalk,-1,(-46,1846,128),(-.55,-.25,1),36,46)
    filters(graphite,1,(46,1846,128),(.55,-.25,1),36,46)
    ember(roselight,[(-122,1990,78),(-66,1994,132),(0,1996,150),(66,1994,132),(122,1990,78)],((0,.52),(.62,.7)),13)
    # At the shop he compares two slates.
    if work: arm(1,(176,1376,330)); arm(-1,(170,1290,322))
    else: arm(1,(276,1104,70),(.6,-.6,-1)); arm(-1,(280,1130,110),(.6,-.6,-1))
    suit_arm(1,1.18,shine(smooth_shell),graphite)
    suit_arm(-1,1.18,graphite,shine(smooth),rosy)
    gear((240,1600,-300))
    torn_cable(ink,[(240,1600,-300),(300,1520,-390),(310,1200,-400),(290,1010,-380)],19)
    strap(ink,(190,1440,-400),430,56)
    if work:
        hold(1,(150,1428,392),.95,-.16,.06); slate(chalk,176,236,porcelain,5,False)
        hold(-1,(-150,1342,392),.95,.2,-.05); slate(chalk,172,206,graphite,4,False)

def solis(key,work=False):
    """Optics: tall and narrow, a blank face, and a lens on a jointed arm that rises from the back over the head."""
    person(key)
    for side in (1,-1): suit_leg(side,.86,chalk if side>0 else graphite,shine(smooth_chalk) if side<0 else chalk)
    suit_body(.88,0,chalk,30,chalk)
    on('chest')
    with core(): hull(graphite,[(1440,92,40,0,-150),(1480,112,58,0,-156),(1680,112,58,0,-160),(1720,84,40,0,-156)],10,.7,'Optics pack')
    with core(): shell(chalk,[(1500,120,74,0,-154,2.3,3.98),(1660,122,76,0,-158,2.2,4.08)],0,0,6,14,name='Pack lid')
    # The arm: a bearing on one shoulder blade, two members, a ring lens that looks where she looks.
    with core(): lathe(gunnickel,(-66,1700,-190),(-1,0,0),[(0,44),(64,44),(74,28)],10,'Arm bearing')
    with core(): blade(nickel,[(-112,1700,-190),(-206,1960,-300),(-216,2250,-230)],[64,54,48],36,(0,.3,1),'Lower member')
    with core(): lathe(gunnickel,(-186,2250,-230),(-1,0,0),[(0,42),(62,42)],9,'Arm joint')
    with core(): blade(chalk,[(-216,2250,-230),(-222,2400,-60),(-190,2370,120)],[54,48,38],30,(0,1,.2),'Upper member')
    with fine(): piston(gunnickel,nickel,(-176,1800,-236),(-236,2200,-262),14)
    ring_at=Vector((-60,2360,170))
    with core(): lathe(shine(smooth),ring_at,(.1,.5,1),[(-30,160),(-30,206),(32,206),(32,168)],18,'Lens ring')
    with core(): lathe(visor,ring_at+Vector((0,-4,-8)),(.1,.5,1),[(0,170),(20,140),(36,60)],14,'Lens')
    z=Vector((.1,.5,1)).normalized(); x=z.orthogonal().normalized(); y=z.cross(x)
    p=[ring_at+z*36+(x*cos(a)+y*sin(a))*188 for a in [2*pi*j/14 for j in range(15)]]
    ember(teal,p,((0,.66),(.74,.86)),15)
    # Its lines hang in a slack loop into the pack.
    with core(): cable(ink,[(-190,2400,40),(-60,2420,-160),(70,2200,-300),(66,1800,-300),(40,1680,-200)],13,5,2)
    helm(chalk,shine(smooth_chalk),.84,.9,74)
    # No visor: one smooth plate where a face would be, split from brow to chin.
    with core(): hull(chalk,[(1796,38,34,-4,90),(1836,66,50,-3,86),(1910,88,58,0,80),(1984,92,60,0,76),(2026,82,48,0,72)],12,.92,'Blank face')
    with core(): blade(ink,[(14,2020,124),(20,1950,140),(8,1890,142),(18,1822,126)],[9,13,11,5],16,(1,0,0),'Split')
    with fine():
        for s in (-1,1): lathe(gunnickel,(s*96,1930,4),(s,0,0),[(0,36),(16,34),(22,20)],9,'Ear seal')
    if work: arm(1,(120,1372,318),(.7,-1,-.4)); arm(-1,(186,1400,250),(.8,-.8,-.5))
    else: arm(1,(236,1088,64),(.4,-.7,-1)); arm(-1,(210,1190,220),(.7,-.6,-.6))
    suit_arm(1,.9,shine(smooth_chalk),chalk,graphite)
    suit_arm(-1,.9,chalk,chalk)
    gear((60,1480,-210))
    torn_cable(ink,[(60,1480,-210),(120,1400,-280),(130,1130,-290)],16)
    strap(graphite,(-30,1470,-215),470,50)
    if work:
        # Left a lens in its ring, laid flat, right the probe that measures it.
        hold(1,(96,1402,366),.7,-.2)
        with core(): lathe(gunnickel,(0,0,0),(0,0,1),[(-10,56),(-10,78),(12,78),(12,58)],13,'Lens frame')
        with core(): lathe(visor,(0,0,-2),(0,0,1),[(0,62),(9,48),(14,16)],11,'Lens')
        hold(-1,(-186,1420,300),1.3,.22)
        with core(): rod(ink,(0,-70,0),(0,50,0),17,15,7)
        with core(): rod(nickel,(0,50,0),(0,190,0),9,3,5)

def kroll(key,work=False):
    """The line: thin, no eyes, two huge ear housings, a split aerial taller than anyone and a sounding rod."""
    person(key)
    for side in (1,-1): suit_leg(side,.84,graphite,graphite if side>0 else shine(smooth),None)
    suit_body(.86,0,graphite)
    on('hips')
    # Loops of line on the belt, on one side only.
    for r,y,z in ((124,1010,-10),(98,1030,18)):
        with core() if r>100 else fine(): ring(ink,(176,y,z),(1,0,.15),r,17,12,4)
    on('chest')
    with core(): block(graphite,0,1590,-168,196,250,84,16,0,'Receiver')
    with fine():
        for i in range(4): block(gunnickel,-8,1510+i*52,-214,150,16,14,3,0,'Cooling rib')
    # The aerial: a short mast and a flat heavy bar across it, wider than two shoulders. One half was bent down and is dead.
    with core(): lathe(gunnickel,(20,1600,-196),(0,1,0),[(0,38),(110,38),(124,26)],8,'Mast socket')
    a,q=Vector((20,1710,-196)),Vector((20,2190,-236))
    with core(): blade(gunnickel,[a,q],[56,48],36,(1,0,0),'Mast')
    with core(): block(gunnickel,20,2190,-236,150,96,130,14,0,'Mast head')
    with core(): block(porcelain,330,2214,-236,520,54,132,12,.05,'Bar')
    with core(): block(graphite,-210,2130,-236,360,50,124,12,.36,'Dead bar')
    with core(): block(ink,-404,2012,-236,90,40,96,6,.70,'Broken end')
    for x in (190,370,540):
        with fine(): block(gunnickel,x,2214+(x-330)*.05,-236,26,72,146,5,.05,'Clamp')
    ember(coldlight,[(96,2236,-186),(330,2247,-186),(584,2260,-186)],((0,.40),(.48,.62),(.7,1)),18)
    with core(): cable(ink,[(60,1700,-170),(150,1850,-190),(140,1840,-60),(96,1770,20)],14,5,2)
    # The narrowest helmet, between the largest ears.
    helm(graphite,shine(smooth),.8,.9,10)
    with core(): hull(graphite,[(1800,40,38,0,82),(1836,68,54,0,82),(1920,88,58,0,78),(1980,92,58,0,74),(2016,86,48,0,70)],11,.86,'Blind plate')
    # Three upright louvres where a mouth would be: it listens, it does not speak.
    for i in range(3):
        with core() if i==1 else fine(): block(gunnickel,-40+i*40,1850,134-abs(i-1)*7,15,84,18,3,0,'Louvre')
    for s,r in ((1,128),(-1,92)):
        with core(): lathe(ink,(s*84,1940,-6),(s,0,0),[(0,r*.8),(26,r*.9)],11,'Ear seal')
        with core(): lathe(porcelain if s>0 else graphite,(s*108,1940,-6),(s,0,0),[(0,r),(26,r),(34,r*.8),(34,r*.55),(16,r*.4)],12,'Ear housing')
        with fine(): lathe(gunnickel,(s*124,1940,-6),(s,0,0),[(0,r*.42),(10,r*.36),(12,r*.1)],8,'Ear coil')
    if work: arm(1,(112,1420,344),(.7,-1,-.3)); arm(-1,(262,1080,60),(.4,-1,-1))
    else: arm(1,(230,1086,40),(.4,-.7,-1)); arm(-1,(252,1120,150),(.5,-.7,-.8))
    suit_arm(1,.84,graphite,shine(smooth))
    suit_arm(-1,.84,graphite,graphite,rosy)
    # Two lines hang out of the receiver.
    gear((-20,1480,-226))
    torn_cable(ink,[(-60,1500,-216),(-120,1400,-300),(-104,1130,-310),(-130,900,-290)],16)
    torn_cable(ink,[(40,1490,-216),(70,1360,-290),(60,1170,-300)],14)
    if work:
        hold(1,(96,1474,400),.95,-.2); slate(chalk,196,146,graphite,4,False)
        return
    # The sounding rod hangs in the hand, a coil at its foot.
    hold(-1,(-258,1120,176),.10)
    with core(): rod(nickel,(0,-900,0),(0,330,0),12,10,6)
    with core(): lathe(graphite,(0,-960,0),(0,1,0),[(0,18),(16,40),(100,40),(120,18)],9,'Rod coil')
    with fine(): lathe(ink,(0,-70,0),(0,1,0),[(0,20),(150,20)],8,'Rod grip')

def sump_sweeper(key):
    """The sump: the heaviest suit, a drum across the back and a fat hose down to the mouth of a suction lance."""
    person(key)
    for side in (1,-1): suit_leg(side,1.12,ink,graphite,chalk if side>0 else None)
    suit_body(1.12,34,graphite)
    on('hips')
    # Waders: the coverall ends in a stiff torn rim over the thighs.
    with core(): torn(ink,[(1010,196,152,0,4),(1080,178,146,0,6),(1140,156,136,0,8)],-2.6,2.6,(26,54,10,40,0,34,16,48),11,14,True,name='Wader rim')
    on('chest')
    # The drum lies across the back, wider than the shoulders, longer on one side, and one of its hoops has slipped.
    with core(): lathe(graphite,(-430,1560,-330),(1,.05,0),[(0,90),(26,150),(54,168),(680,168),(714,146),(736,80)],15,'Drum')
    for t,w,r in ((110,40,176),(420,40,176),(610,34,182)):
        with core() if t==420 else fine(): lathe(gunnickel,Vector((-430,1560,-330))+Vector((t,t*.05,0)),(1,.05 if t!=610 else .22,0),[(0,r),(w,r)],15,'Hoop')
    with core(): lathe(rosy,(-250,1569,-330),(1,.05,0),[(0,172),(130,172)],15,'Band')
    for s in (-1,1):
        with core(): blade(ink,[(s*130,1420,-150),(s*146,1700,-150),(s*136,1786,-20),(s*126,1690,110),(s*110,1500,140)],[40,42,46,42,34],18,(1,0,0),'Harness')
    with core(): lathe(gunnickel,(-430,1550,-330),(-1,-.1,.1),[(0,62),(46,62),(64,80),(90,80)],11,'Drum mouth')
    # A bell without a neck: helmet and shoulders are one slope. One low slit in it, off centre.
    helm(ink,shine(smooth),1.26,1.16,-30)
    with core(): shell(graphite,[(1730,236,196,0,-10),(1790,216,186,0,-4),(1890,166,164,0,4),(1990,144,150,0,6)],-pi,pi,15,18,True,'Bell')
    with core(): shell(gunnickel,[(1866,186,190,0,0,-.80,.50),(1950,166,172,0,4,-.86,.56)],0,0,7,22,name='Slit frame')
    with core(): shell(visor,[(1884,190,196,0,0,-.66,.36),(1932,180,186,0,2,-.70,.40)],0,0,6,10,name='Slit')
    ember(roselight,[(-124,1858,146),(-66,1856,182),(0,1855,193),(60,1857,184)],((0,.46),(.60,.74)),13)
    arm(1,(262,1110,80),(.6,-.6,-1))
    arm(-1,(290,1180,140),(.7,-.6,-.9))
    suit_arm(1,1.14,shine(smooth),graphite,porcelain)
    suit_arm(-1,1.14,graphite,shine(smooth))
    # The hose that is torn off the lance hangs from the mouth of the drum.
    gear((-510,1540,-324))
    with core(): cable(ink,[(-510,1540,-324),(-620,1500,-330),(-650,1250,-340),(-610,1010,-330),(-630,880,-320)],40,6,3)
    with core(): lathe(gunnickel,(-629,900,-320),(-.15,-1,.08),[(0,44),(12,52),(56,52),(66,42)],9,'Coupling')
    # The lance moves with the arm. Its mouth hangs under the shoulder, so that a step does not push it into the floor.
    hold(-1,(-300,1180,164),.12,0,.05)
    with core(): rod(gunnickel,(0,-860,0),(0,250,0),25,23,9)
    with core(): hull(ink,[(-1040,150,56,0,10),(-1010,152,58,0,10),(-930,92,46,0,4),(-850,38,36,0,0)],10,.72,'Lance mouth')
    with core(): block(nickel,0,-1034,12,316,22,130,4,0,'Lip')
    with fine():
        lathe(ink,(0,-60,0),(0,1,0),[(0,32),(120,32)],9,'Grip')
        lathe(porcelain,(0,-560,0),(0,1,0),[(0,33),(80,33)],9,'Sleeve')
    with core(): cable(ink,[(0,230,0),(-14,360,-40),(-60,430,-120),(-90,390,-200)],33,6,3)

def courier(key):
    """Carries sealed cases: one held against the chest with both arms, one wide on the back. No arm is free."""
    person(key)
    for side in (1,-1): suit_leg(side,1.02,graphite,ink,rosy if side<0 else None)
    suit_body(1.06,12,graphite,-20)
    on('chest')
    # The slab hangs on the back like a door that came off: far out of the upright, one corner high over the shoulder, the
    # other below the hip. A corner is broken out of its top.
    global frame
    frame=Matrix.Translation((30,1660,-322))@Matrix.Rotation(-.62,4,'Z')
    with core(): block(graphite,0,0,0,560,1240,200,34,0,'Slab')
    with core(): block(shine(smooth_shell),0,150,-2,486,800,226,26,0,'Slab face')
    with core(): block(ink,222,576,0,130,110,206,12,0,'Broken corner')
    for y in (-400,440):
        with core(): block(gunnickel,0,y,0,592,48,234,8,0,'Hoop')
    ember(teal,[(-262,-500,112),(-262,60,112),(-262,590,112)],((0,.50),(.60,.70),(.8,1)),22)
    on('chest')
    for s in (-1,1):
        with core(): blade(ink,[(s*140,1360,-180),(s*146,1700,-150),(s*136,1786,-20),(s*126,1690,110),(s*110,1560,140)],[40,42,46,42,34],18,(1,0,0),'Harness')
    ember(teal,[(-496,1262,-181),(-496,1392,-181),(-490,1452,-181)],((0,.5),(.66,.82)),10)
    # The case in front: a pressure vessel held level. It hangs on its own, and both hands go where it goes.
    gear((0,1700,60))
    with core(): lathe(chalk,(-230,1330,300),(1,0,0),[(0,50),(26,104),(50,120),(410,120),(434,104),(460,50)],12,'Sealed case')
    for x in (-150,120):
        with fine(): lathe(gunnickel,(x,1330,300),(1,0,0),[(0,127),(32,127)],12,'Case hoop')
    with core(): block(graphite,0,1330,424,130,90,26,8,0,'Lock')
    # A block for a helmet.
    on('head')
    with core(): hull(shine(smooth),[(1960,124,120,0,-4),(2030,128,128,0,-6),(2092,122,122,0,-8),(2110,104,104,0,-8)],8,.5,'Helmet')
    with core(): hull(ink,[(1800,80,84,0,0),(1850,112,112,0,0),(1968,118,116,0,0)],8,.6,'Inner helmet')
    # A flat grid instead of a face, bent in on one side.
    with core(): hull(graphite,[(1796,70,50,0,80),(1836,100,62,0,84),(1970,106,64,0,78),(2010,94,50,0,72)],8,.7,'Face frame')
    for i in range(4):
        with core() if i in (0,2) else fine(): block(gunnickel,-6 if i==2 else 0,1850+i*38,134,142 if i==2 else 166,15,26,3,.05 if i==2 else 0,'Grid bar')
    arm(1,(196,1300,330),(1,-.6,-.6))
    arm(-1,(196,1300,330),(1,-.6,-.6))
    suit_arm(1,1.02,shine(smooth_shell),graphite)
    suit_arm(-1,1.02,graphite,porcelain,chalk)

def runner(key):
    """Off shift: the lightest suit, one shoulder bare of its shell, a breathing bag that hangs on one hip."""
    person(key)
    for side in (1,-1): suit_leg(side,.9,ink if side>0 else graphite,graphite)
    suit_body(.9,0,graphite,40)
    on('chest')
    # The cowl: three hard plates that stand around the back of the head like a broken wall, the first far above it.
    for i,(a,b,top,r,m) in enumerate(((1.0,2.0,2400,272,chalk),(2.12,3.0,2190,262,porcelain),(3.14,4.1,1990,250,chalk))):
        w=r/272
        with core(): shell(m,[(1590,236*w,196*w,0,-40),(1780,270*w,234*w,0,-50),(top-120,284*w,262*w,0,-60),(top,268*w,250*w,0,-56,a+.03+.05*i,b-.14)],a,b,3,30,True,'Cowl plate')
        with core(): blade(gunnickel,[(140*sin((a+b)/2),1570,-20+120*cos((a+b)/2)),(238*w*sin((a+b)/2),1700,-44+200*w*cos((a+b)/2))],[60,70],30,(cos((a+b)/2),0,-sin((a+b)/2)),'Cowl foot')
    # The broken edge of the tallest still shines.
    ember(roselight,[(240*sin(1.0),1680,-45+214*cos(1.0)),(284*sin(1.0),1900,-54+252*cos(1.0)),(290*sin(1.0),2280,-60+268*cos(1.0)),(276*sin(1.05),2404,-56+258*cos(1.05)),(276*sin(1.8),2406,-56+258*cos(1.8))],((0,.30),(.38,.74),(.82,1)),18)
    # A small pack, and the hose to the neck ring.
    with core(): hull(graphite,[(1330,70,40,-20,-140),(1370,104,64,-20,-150),(1540,104,60,-20,-156),(1580,70,36,-20,-150)],9,.75,'Pack')
    with core(): cable(ink,[(-110,1420,-170),(-190,1560,-120),(-180,1720,20),(-90,1770,70)],19,5,2)
    helm(ink,shine(smooth),.94,1.02,-6)
    with core(): shell(visor,[(1900,100,122,0,10,-1.2,1.2),(1960,106,130,0,10,-1.26,1.26),(1996,102,124,0,8,-1.1,1.1)],0,0,8,12,name='Visor')
    with core(): hull(porcelain,[(1798,48,46,0,86),(1836,72,58,0,88),(1886,76,58,0,82),(1910,70,46,0,82)],9,.84,'Mouthpiece')
    # The visor is patched where it broke.
    with core(): blade(chalk,[(26,1990,142),(58,1950,136),(74,1900,122)],[26,34,20],10,(1,.6,0),'Patch')
    arm(1,(232,1100,70),(.5,-.6,-1))
    arm(-1,(300,1170,130),(.9,-.4,-.8))
    suit_arm(1,.92,shine(smooth_chalk),porcelain)
    # The plate on the left wrist that the runner looks at.
    with core(): block(visor,34,-236,34,40,120,92,8,0,'Wrist plate')
    suit_arm(-1,.92,ink,graphite,rosy)
    # Two long ends trail behind.
    gear((-20,1400,-210))
    with core(): ribbon(ink,[(-70,1400,-206),(-86,1150,-250),(-64,900,-262),(-96,640,-236)],[74,80,72,40],14,(1,0,0),'Trailing end')
    with core(): ribbon(rosy,[(40,1390,-206),(52,1200,-246),(36,1010,-256),(48,860,-240)],[52,56,52,34],14,(1,0,0),'Trailing end')

publish_deck(dict(crew_pell=pell,crew_solis=solis,crew_kroll=kroll,crew_sump_sweeper=sump_sweeper,
    crew_crate_courier=courier,crew_offshift_runner=runner,
    op_quartermaster=lambda key: pell(key,True),op_optics_tech=lambda key: solis(key,True),
    op_telemetry_archivist=lambda key: kroll(key,True)))
