"""The people of the Outposts in the deck suit (people_suit.py). The crew that walks about in Outpost-04: Pell, Solis,
Kroll, the sweeper, the courier and the runner. At their stations: Pell (`op_quartermaster`), Solis (`op_optics_tech`)
and Kroll (`op_telemetry_archivist`) with their hands at work.

  blender -b -t 4 --python-exit-code 1 -P scripts/blender/figures_deck.py [-- crew_pell]
  blender -b -t 4 --python-exit-code 1 -P scripts/blender/figure_bake.py -- crew_pell
  node scripts/forge-people.mjs crew_pell

The job shows through one large shape each: Pell's rack of vessels, Solis's lens on its arm over the head, Kroll's
split aerial, the sweeper's drum and suction lance, the courier's sealed cases, the runner's breathing bag. Legs and arms turn in one piece at hip, knee and shoulder
(hubNpcView/stride.ts), so nothing may cross them, and what a hand holds stays off the floor by 60.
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
    # The rack: a frame on the back, three vessels of unlike height, an empty clamp, a torn line.
    with core(): block(gunnickel,0,1470,-176,430,60,56,8,0,'Rack foot')
    with core(): block(gunnickel,-40,1700,-176,430,40,50,8,0,'Rack bar')
    tank(porcelain,-176,1330,2300,-256,78)
    tank(graphite,-4,1310,2060,-274,78)
    with core(): lathe(rosy,(-4,1900,-274),(0,1,0),[(0,81),(34,81)],11,'Band')
    # The third was sheared off above its clamp.
    with core(): hull(chalk,[(1270,46,46,176,-262),(1304,76,76,176,-262),(1500,76,76,176,-262),(1620,75,75,176,-262,-52,30)],10,1,'Sheared vessel')
    with fine():
        for x in (-176,-4,176): lathe(gunnickel,(x,1452,-264),(0,1,0),[(0,83),(28,83)],10,'Clamp')
    torn_cable(ink,[(176,1580,-262),(206,1730,-250),(262,1752,-310)],13)
    for s in (-1,1): 
        with core(): blade(gunnickel,[(s*150,1690,-150),(s*150,1788,-40),(s*138,1756,82),(s*126,1600,136)],[44,46,44,34],18,(1,0,0),'Harness')
    # Two hoses run from the vessels round to the mask.
    with core(): cable(ink,[(-176,2330,-256),(-262,2250,-130),(-246,1900,30),(-96,1850,130)],17,5,2)
    helm(porcelain,porcelain,1.02,1.0)
    # The mask: a broad black visor, cracked across, above two canisters.
    with core(): shell(visor,[(1916,112,134,0,8,-1.12,1.12),(1960,118,140,0,8,-1.18,1.18),(1994,114,134,0,8,-1.05,1.05)],0,0,8,12,name='Visor')
    with core(): hull(graphite,[(1804,58,52,0,84),(1840,82,66,0,88),(1892,92,70,0,82),(1922,88,58,0,82)],9,.8,'Mask')
    filters(chalk,-1,(-46,1846,128),(-.55,-.25,1),36,46)
    filters(graphite,1,(46,1846,128),(.55,-.25,1),36,46)
    ember(teal,[(-108,2002,78),(-60,2006,126),(0,2008,142),(60,2006,126),(108,2002,78)],((0,.52),(.62,.7)),10)
    # At the shop he compares two slates.
    if work: arm(1,(176,1376,330)); arm(-1,(170,1290,322))
    else: arm(1,(276,1104,70),(.6,-.6,-1)); arm(-1,(280,1130,110),(.6,-.6,-1))
    suit_arm(1,1.12,porcelain,graphite)
    suit_arm(-1,1.12,graphite,porcelain,rosy)
    if work:
        hold(1,(150,1428,392),.95,-.16,.06); slate(chalk,176,236,porcelain,5,False)
        hold(-1,(-150,1342,392),.95,.2,-.05); slate(chalk,172,206,graphite)

def solis(key,work=False):
    """Optics: tall and narrow, a blank face, and a lens on a jointed arm that rises from the back over the head."""
    person(key)
    for side in (1,-1): suit_leg(side,.86,porcelain if side>0 else graphite,chalk)
    suit_body(.88,0,chalk,30)
    on('chest')
    with core(): hull(graphite,[(1440,92,40,0,-150),(1480,112,58,0,-156),(1680,112,58,0,-160),(1720,84,40,0,-156)],10,.7,'Optics pack')
    with core(): shell(chalk,[(1500,120,74,0,-154,2.3,3.98),(1660,122,76,0,-158,2.2,4.08)],0,0,6,14,name='Pack lid')
    # The arm: a bearing on one shoulder blade, two members, a ring lens that looks where she looks.
    with core(): lathe(gunnickel,(-66,1700,-190),(-1,0,0),[(0,44),(64,44),(74,28)],10,'Arm bearing')
    with core(): blade(nickel,[(-112,1700,-190),(-206,1960,-300),(-216,2250,-230)],[64,54,48],36,(0,.3,1),'Lower member')
    with core(): lathe(gunnickel,(-186,2250,-230),(-1,0,0),[(0,42),(62,42)],9,'Arm joint')
    with core(): blade(chalk,[(-216,2250,-230),(-206,2400,-60),(-150,2380,150)],[54,48,38],30,(0,1,.2),'Upper member')
    with fine(): piston(gunnickel,nickel,(-176,1800,-236),(-236,2200,-262),14)
    ring_at=Vector((-132,2300,196))
    with core(): lathe(graphite,ring_at,(.1,-.35,1),[(-26,100),(-26,132),(28,132),(28,106)],15,'Lens ring')
    with core(): lathe(visor,ring_at+Vector((0,2,-8)),(.1,-.35,1),[(0,108),(14,90),(24,38)],12,'Lens')
    p=[ring_at+Vector((119*cos(a),119*sin(a)*.94+5,37+42*sin(a))) for a in [2*pi*j/10 for j in range(8)]]
    ember(teal,p,((0,.62),(.72,.8)),10)
    # Its lines hang in a slack loop into the pack.
    with core(): cable(ink,[(-190,2400,40),(-60,2420,-160),(70,2200,-300),(66,1800,-300),(40,1680,-200)],13,5,2)
    torn_cable(ink,[(60,1500,-200),(120,1420,-250),(126,1290,-262)],11)
    helm(chalk,chalk,.86,.92,30)
    # No visor: one smooth plate where a face would be, split from brow to chin.
    with core(): hull(chalk,[(1796,38,34,-4,90),(1836,66,50,-3,86),(1910,88,58,0,80),(1984,92,60,0,76),(2026,82,48,0,72)],12,.92,'Blank face')
    with core(): blade(ink,[(14,2020,124),(20,1950,140),(8,1890,142),(18,1822,126)],[9,13,11,5],16,(1,0,0),'Split')
    with fine():
        for s in (-1,1): lathe(gunnickel,(s*96,1930,4),(s,0,0),[(0,36),(16,34),(22,20)],9,'Ear seal')
    if work: arm(1,(120,1372,318),(.7,-1,-.4)); arm(-1,(186,1400,250),(.8,-.8,-.5))
    else: arm(1,(236,1088,64),(.4,-.7,-1)); arm(-1,(210,1190,220),(.7,-.6,-.6))
    suit_arm(1,.9,chalk,porcelain,graphite)
    suit_arm(-1,.9,graphite,chalk)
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
    for side in (1,-1): suit_leg(side,.84,graphite,graphite if side>0 else porcelain,None if side>0 else porcelain)
    suit_body(.86,0,graphite)
    on('hips')
    # Loops of line hang from the belt on one side only.
    for r,y,z in ((124,1010,-10),(98,1030,18)):
        with core() if r>100 else fine(): ring(ink,(176,y,z),(1,0,.15),r,15,12,4)
    on('chest')
    with core(): block(graphite,0,1590,-168,196,250,84,16,0,'Receiver')
    with fine():
        for i in range(4): block(gunnickel,-8,1510+i*52,-214,150,16,14,3,0,'Cooling rib')
    # The aerial: one mast that splits, one branch bent and dead.
    with core(): lathe(gunnickel,(84,1600,-196),(0,1,0),[(0,30),(110,30),(124,20)],8,'Mast socket')
    a=Vector((84,1710,-196)); q=Vector((100,2130,-226)); top=Vector((148,2720,-262))
    with core(): blade(gunnickel,[a,q],[30,24],22,(1,0,0),'Mast')
    with core(): blade(nickel,[q,q.lerp(top,.5),top],[22,17,4],16,(1,0,0),'Long aerial')
    with core(): blade(graphite,[q,(44,2330,-262),(-10,2440,-300),(-74,2420,-330)],[22,18,14,4],16,(1,0,0),'Bent aerial')
    for t,l in ((.18,84),(.36,66),(.54,48)):
        c=q.lerp(top,t)
        with core() if t<.3 else fine(): blade(nickel,[c+Vector((-l,l*.15,0)),c,c+Vector((l,-l*.15,0))],[4,15,4],9,(0,1,0),'Cross arm')
    ember(teal,[a+Vector((0,40,14)),q+Vector((0,0,13)),q.lerp(top,.12)+Vector((0,0,10))],((.04,.44),(.54,.60),(.7,.98)),9)
    with core(): cable(ink,[(60,1700,-170),(150,1850,-190),(140,1950,-90),(112,1950,-20)],12,5,2)
    helm(graphite,porcelain,.84,.9)
    with core(): hull(graphite,[(1800,40,38,0,82),(1836,68,54,0,82),(1920,88,58,0,78),(1980,92,58,0,74),(2016,86,48,0,70)],11,.86,'Blind plate')
    # Three upright louvres where a mouth would be: it listens, it does not speak.
    for i in range(3):
        with core() if i==1 else fine(): block(gunnickel,-40+i*40,1850,134-abs(i-1)*7,15,84,18,3,0,'Louvre')
    for s,r in ((1,94),(-1,72)):
        with core(): lathe(ink,(s*84,1940,-6),(s,0,0),[(0,r*.8),(26,r*.9)],11,'Ear seal')
        with core(): lathe(porcelain if s>0 else graphite,(s*108,1940,-6),(s,0,0),[(0,r),(26,r),(34,r*.8),(34,r*.55),(16,r*.4)],12,'Ear housing')
        with fine(): lathe(gunnickel,(s*124,1940,-6),(s,0,0),[(0,r*.42),(10,r*.36),(12,r*.1)],8,'Ear coil')
    if work: arm(1,(112,1420,344),(.7,-1,-.3)); arm(-1,(262,1080,60),(.4,-1,-1))
    else: arm(1,(230,1086,40),(.4,-.7,-1)); arm(-1,(252,1120,150),(.5,-.7,-.8))
    suit_arm(1,.86,graphite,graphite)
    suit_arm(-1,.86,porcelain,graphite,rosy)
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
    # The drum lies across the back, longer on one side, and one of its hoops has slipped.
    with core(): lathe(porcelain,(-300,1520,-286),(1,.05,0),[(0,64),(22,116),(44,128),(500,128),(524,112),(540,60)],13,'Drum')
    for t,w,r in ((90,30,135),(330,30,135),(452,26,140)):
        with core() if t==330 else fine(): lathe(gunnickel,Vector((-300,1520,-286))+Vector((t,t*.05,0)),(1,.05 if t!=452 else .22,0),[(0,r),(w,r)],13,'Hoop')
    with core(): lathe(rosy,(-160,1527,-286),(1,.05,0),[(0,131),(60,131)],13,'Band')
    for s in (-1,1):
        with core(): blade(ink,[(s*130,1420,-150),(s*146,1700,-150),(s*136,1786,-20),(s*126,1690,110),(s*110,1500,140)],[40,42,46,42,34],18,(1,0,0),'Harness')
    with core(): lathe(gunnickel,(-300,1512,-286),(-1,-.1,.1),[(0,52),(40,52),(56,66),(76,66)],10,'Drum mouth')
    helm(graphite,graphite,1.2,1.1,-14)
    # One round port, off centre and cracked, in a hood that reaches down to the chest.
    with core(): hull(graphite,[(1766,112,70,0,66),(1816,128,92,0,60),(1910,130,96,0,56),(1996,122,88,0,52),(2036,96,64,0,46)],11,.86,'Hood')
    with core(): lathe(gunnickel,(-18,1912,132),(-.08,-.05,1),[(0,78),(28,78),(34,66),(22,56)],12,'Port ring')
    with core(): lathe(visor,(-18,1912,142),(-.08,-.05,1),[(0,60),(10,48),(16,16)],10,'Port')
    ember(teal,[(-18+70*cos(a),1912+70*sin(a),169) for a in (3.5,2.9,2.3,1.7,1.1,.5)],((0,.42),(.56,.66)),10)
    with core(): cable(ink,[(74,1836,104),(150,1800,130),(178,1700,60),(170,1560,-120),(120,1540,-190)],20,5,2)
    arm(1,(262,1110,80),(.6,-.6,-1))
    arm(-1,(290,1180,140),(.7,-.6,-.9))
    suit_arm(1,1.14,graphite,graphite,chalk)
    suit_arm(-1,1.14,porcelain,graphite)
    # The lance moves with the arm. Its mouth hangs under the shoulder, so that a step does not push it into the floor.
    hold(-1,(-300,1180,164),.12,0,.05)
    with core(): rod(gunnickel,(0,-860,0),(0,250,0),25,23,9)
    with core(): hull(ink,[(-1040,150,56,0,10),(-1010,152,58,0,10),(-930,92,46,0,4),(-850,38,36,0,0)],10,.72,'Lance mouth')
    with core(): block(nickel,0,-1034,12,316,22,130,4,0,'Lip')
    with fine():
        lathe(ink,(0,-60,0),(0,1,0),[(0,32),(120,32)],9,'Grip')
        lathe(porcelain,(0,-560,0),(0,1,0),[(0,33),(80,33)],9,'Sleeve')
    # The hose leaves the lance upwards and swings out behind the arm, open to the drum: it is torn there.
    with core(): cable(ink,[(0,230,0),(-14,400,-40),(-90,470,-170),(-110,360,-300),(-60,280,-380)],33,6,3)

def courier(key):
    """Carries sealed cases: one held against the chest with both arms, one wide on the back. No arm is free."""
    person(key)
    for side in (1,-1): suit_leg(side,1.02,graphite,ink,rosy if side<0 else None)
    suit_body(1.06,12,graphite,-20)
    on('chest')
    # The wide case hangs lower on one side; a corner of its lid is gone and shows the dark inside.
    with core(): block(graphite,-30,1350,-300,920,320,230,40,.08,'Wide case')
    with core(): block(porcelain,-84,1530,-296,730,60,246,26,.08,'Case lid')
    with core(): block(ink,366,1534,-290,130,40,160,10,.08,'Open corner')
    for x in (-300,230):
        with core(): blade(gunnickel,[(x,1170,-240),(x,1180,-426),(x,1520,-430),(x,1576,-300)],[40,40,40,34],14,(1,0,0),'Hoop')
    for s in (-1,1):
        with core(): blade(ink,[(s*140,1360,-180),(s*146,1700,-150),(s*136,1786,-20),(s*126,1690,110),(s*110,1560,140)],[40,42,46,42,34],18,(1,0,0),'Harness')
    ember(teal,[(-496,1262,-181),(-496,1392,-181),(-490,1452,-181)],((0,.5),(.66,.82)),10)
    # The case in front: a pressure vessel with rounded ends, held level.
    with core(): lathe(chalk,(-230,1330,300),(1,0,0),[(0,50),(26,104),(50,120),(410,120),(434,104),(460,50)],12,'Sealed case')
    for x in (-150,120):
        with fine(): lathe(gunnickel,(x,1330,300),(1,0,0),[(0,127),(32,127)],12,'Case hoop')
    with core(): block(graphite,0,1330,424,130,90,26,8,0,'Lock')
    helm(graphite,graphite,1.04,1.02,-10)
    # A flat grid instead of a face, bent in on one side.
    with core(): hull(graphite,[(1796,70,50,0,80),(1836,100,62,0,84),(1970,106,64,0,78),(2010,94,50,0,72)],8,.7,'Face frame')
    for i in range(4):
        with core() if i in (0,2) else fine(): block(gunnickel,-6 if i==2 else 0,1850+i*38,134,142 if i==2 else 166,15,26,3,.05 if i==2 else 0,'Grid bar')
    arm(1,(196,1300,330),(1,-.6,-.6))
    arm(-1,(196,1300,330),(1,-.6,-.6))
    suit_arm(1,1.02,porcelain,graphite)
    suit_arm(-1,1.02,graphite,porcelain,chalk)

def runner(key):
    """Off shift: the lightest suit, one shoulder bare of its shell, a breathing bag that hangs on one hip."""
    person(key)
    for side in (1,-1): suit_leg(side,.9,ink if side>0 else graphite,graphite)
    suit_body(.9,0,graphite,40)
    on('hips')
    # The bag of ribs is half empty and leans outwards.
    with core(): loft(ink,[(760,60,70,-250,-40),(790,96,112,-248,-40),(836,74,90,-244,-40),(880,102,118,-240,-40),(926,78,94,-234,-40),(970,104,120,-228,-40),(1016,78,94,-222,-40),(1060,96,110,-216,-40),(1096,56,64,-210,-40)],11,name='Breathing bag')
    with core(): lathe(porcelain,(-210,1090,-40),(0,1,0),[(0,72),(18,80),(46,72),(60,30)],10,'Bag valve')
    with core(): blade(gunnickel,[(-120,1140,90),(-250,1120,60),(-268,1112,-60),(-130,1140,-120)],[26,26,26,26],12,(0,1,0),'Bag strap')
    on('chest')
    # Its hose passes behind the arm and up to the mask.
    with core(): cable(ink,[(-190,1180,-90),(-270,1340,-190),(-240,1640,-210),(-150,1810,-90),(-110,1846,60),(-40,1842,120)],22,6,3)
    torn_cable(ink,[(60,1700,-120),(80,1560,-190),(110,1400,-190)],12)
    helm(ink,graphite,.92,.94,-6)
    with core(): shell(visor,[(1900,100,122,0,10,-1.2,1.2),(1960,106,130,0,10,-1.26,1.26),(1996,102,124,0,8,-1.1,1.1)],0,0,8,12,name='Visor')
    with core(): hull(porcelain,[(1798,48,46,0,86),(1836,72,58,0,88),(1886,76,58,0,82),(1910,70,46,0,82)],9,.84,'Mouthpiece')
    # The visor is patched where it broke.
    with core(): blade(chalk,[(26,1990,142),(58,1950,136),(74,1900,122)],[26,34,20],10,(1,.6,0),'Patch')
    ember(teal,[(-100,1890,74),(-104,1950,76),(-92,1996,84)],((0,.55),(.7,.84)),9)
    arm(1,(232,1100,70),(.5,-.6,-1))
    arm(-1,(300,1170,130),(.9,-.4,-.8))
    suit_arm(1,.92,graphite,porcelain)
    suit_arm(-1,.92,ink,graphite,rosy)

publish_deck(dict(crew_pell=pell,crew_solis=solis,crew_kroll=kroll,crew_sump_sweeper=sump_sweeper,
    crew_crate_courier=courier,crew_offshift_runner=runner,
    op_quartermaster=lambda key: pell(key,True),op_optics_tech=lambda key: solis(key,True),
    op_telemetry_archivist=lambda key: kroll(key,True)))
