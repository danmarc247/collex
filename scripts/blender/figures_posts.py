"""Marguerite Okonkwo-Bell and Philippa Marrow at their stations in Outposts II to V, in the deck suit (people_suit.py).
LORE.md section 4 says who they are. Neither walks, so a stiff skirt may cross the hip.

  blender -b -t 4 --python-exit-code 1 -P scripts/blender/figures_posts.py [-- op_lamp_rigger]
  blender -b -t 4 --python-exit-code 1 -P scripts/blender/figure_bake.py -- op_lamp_rigger
  node scripts/forge-people.mjs op_lamp_rigger
"""
from pathlib import Path
exec(Path(__file__).with_name('people_bench.py').read_text())
exec(Path(__file__).with_name('people_suit.py').read_text())

def lamp_rigger(key):
    """Thirty years of hanging lamps: a huge coil of cable from one shoulder to the other hip, legs in braces."""
    person(key)
    for side in (1,-1):
        suit_leg(side,1.04,sector,shine(smooth) if side>0 else graphite)
        # The knees carry steel outside the suit.
        on('lowerleg',side)
        with core(): rod(nickel,(92,40,6),(86,-420,-8),13,13,6)
        with core(): lathe(gunnickel,(74,0,6),(1,0,0),[(0,46),(10,54),(34,54),(42,40)],10,'Knee joint')
        on('upperleg',side)
        with core(): rod(nickel,(112,-150,8),(96,-462,10),13,13,6)
    suit_body(1.06,14,sector)
    on('chest')
    # The coil: three turns as thick as an arm, one of them pale. Nobody else has a ring around the body.
    with core():
        for i,(m,r) in enumerate(((ink,330),(chalk,312),(ink,326))): ring(m,(20-i*14,1500+i*12,-20+i*78-74),(.62-.04*i,.76,.06),r,48,20,6)
    with core(): block(gunnickel,216,1700,24,104,70,216,12,-.7,'Coil clamp')
    # A mast on the back with one square floodlight, dead, its glass split.
    with core(): block(graphite,0,1590,-176,230,250,80,16,0,'Pack')
    with core(): blade(gunnickel,[(-90,1640,-200),(-120,2060,-250),(-124,2300,-230)],[50,44,36],32,(1,0,0),'Lamp mast')
    with core(): block(gunnickel,-124,2330,-214,380,190,110,16,.10,'Floodlight')
    with core(): block(visor,-216,2322,-156,150,136,14,6,.10,'Dead glass')
    with core(): block(chalk,-34,2341,-156,150,136,14,6,.10,'Cracked glass')
    # A flat hard brow over a dark face.
    helm(graphite,shine(smooth_shell),1.0,1.0,-4)
    with core(): shell(visor,[(1880,102,122,0,8,-1.1,1.1),(1960,112,134,0,8,-1.2,1.2),(1994,110,130,0,8,-1.1,1.1)],0,0,8,12,name='Visor')
    with core(): shell(porcelain,[(1990,126,150,0,4,-1.3,1.3),(2030,132,176,0,6,-1.2,1.2),(2056,118,142,0,0,-1.1,1.1)],0,0,8,26,name='Brow')
    with core(): hull(graphite,[(1796,58,50,0,82),(1840,82,62,0,84),(1890,86,60,0,80)],9,.8,'Mask')
    ember(coldlight,[(-96,1900,84),(-50,1902,122),(10,1903,133),(60,1902,118)],((0,.5),(.64,.8)),11)
    arm(1,(130,1356,330),(.8,-1,-.3))
    arm(-1,(196,1390,270),(.9,-.8,-.4))
    suit_arm(1,1.04,porcelain,graphite,rosy)
    suit_arm(-1,1.04,graphite,shine(smooth_shell))
    # A lamp head under repair and the driver that opens it.
    hold(1,(120,1404,392),.55,-.24)
    with core(): lathe(graphite,(0,0,-50),(0,0,1),[(0,30),(14,70),(76,98),(92,98)],12,'Open lamp head')
    with core(): lathe(visor,(0,0,34),(0,0,1),[(0,88),(6,84)],11,'Lamp glass')
    with fine():
        for a in range(3): block(nickel,74*cos(a*2.1+.6),74*sin(a*2.1+.6),46,24,24,16,3,a*2.1+.6,'Clamp')
    hold(-1,(-190,1410,316),1.3,.26)
    with core(): rod(ink,(0,-66,0),(0,50,0),20,17,7)
    with core(): rod(nickel,(0,50,0),(0,196,0),10,6,5)
    # The free end of the coil and a hand lamp hang from the belt.
    gear((-214,1150,-30),'hips')
    torn_cable(ink,[(-214,1150,-30),(-270,1010,-60),(-262,760,-50),(-280,620,-40)],19)
    with core(): lathe(graphite,(-206,1040,40),(0,-1,0),[(0,26),(16,50),(96,58),(110,44)],9,'Hand lamp')

def records_clerk(key):
    """The records: narrow and upright like a drawer. Thin plates stand out of the back in an uneven fan, higher than the head."""
    person(key)
    for side in (1,-1): suit_leg(side,.9,sector,graphite)
    suit_body(.9,0,sector,0,sector)
    on('hips')
    # A stiff long skirt of two shells, open on one side, its hem cut at a slant.
    with core(): shell(inkcloth,[(1130,148,126,0,0,-.5,3.7),(900,178,164,0,0,-.42,3.64),(560,206,194,0,-4,-.34,3.5),(330,220,210,0,-8,-.1,3.3)],0,0,13,16,True,'Skirt shell')
    with core(): shell(sector,[(1124,152,130,0,0,3.9,5.6),(900,180,168,0,0,3.84,5.62),(520,206,196,0,-4,3.7,5.5)],0,0,7,16,True,'Skirt plate')
    on('chest')
    # The files: five plates in a clamp, each turned a little more, one pulled up and one broken off.
    with core(): block(gunnickel,0,1500,-190,330,110,130,14,0,'File clamp')
    for i,(m,top,lean_) in enumerate(((porcelain,2090,.42),(chalk,2380,.20),(graphite,2230,.02),(chalk,2470,-.17),(porcelain,1890,-.40))):
        x=-sin(lean_)*(top-1470)/2
        with core(): block(m,x,(top+1470)/2,-150-i*26,196,top-1470,17,6,lean_,'File')
    with fine():
        for i in range(3): block(ink,-86+i*60,2050+i*70,-160-i*26,52,22,30,3,.2-.18*i,'File tab')
    with core(): block(rosy,86,2400,-228,150,64,24,4,-.17,'Marked file')
    # A tall collar, and instead of a face one flat pane of black glass from brow to chin, with a single upright line in it.
    with core(): shell(porcelain,[(1690,190,156,0,-12),(1770,150,132,0,-6),(1880,146,138,0,0)],.7,2*pi-.7,13,18,True,'Collar')
    on('head')
    with core(): hull(ink,[(1800,72,78,0,4),(1860,104,106,0,6),(1980,108,112,0,6)],10,.8,'Inner helmet')
    with core(): hull(shine(smooth_chalk),[(1940,112,116,0,-14),(2040,114,122,0,-14),(2150,106,112,0,-18),(2166,92,96,0,-18)],10,.68,'Helmet')
    with core(): block(graphite,0,1956,104,176,330,40,12,0,'Pane frame')
    with core(): block(visor,0,1958,122,146,296,18,6,0,'Pane')
    ember(roselight,[(24,1834,134),(24,2084,134)],((0,.40),(.50,.90)),15)
    arm(1,(104,1404,336),(.7,-1,-.3))
    arm(-1,(258,1084,70),(.4,-1,-1))
    suit_arm(1,.88,shine(smooth_chalk),graphite)
    suit_arm(-1,.88,porcelain,shine(smooth_shell),rosy)
    # The ledger: a thick plate that opens in two leaves, both full of lines.
    hold(1,(84,1462,402),.95,-.16)
    for s in (-1,1):
        with core(): block(graphite,s*88,0,0,170,236,18,5,0,'Ledger')
        with core(): block(visor,s*84,0,14,150,212,14,3,0,'Leaf')
    with fine():
        for s in (-1,1):
            for j in range(5): block(chalk,s*84-6*(j%2),72-j*32,23,112-16*(j%3),9,4,0,0,'Entry')
    hold(-1,(-262,1040,92),.35)
    with core(): lathe(gunnickel,(0,40,0),(0,-1,0),[(-44,16),(-30,26),(20,18),(50,20),(62,42),(92,42)],10,'Stamp')
    with core(): lathe(rosy,(0,-52,0),(0,-1,0),[(0,40),(12,40)],10,'Stamp face')
    # Long marker ends hang out of the clamp.
    gear((60,1450,-250))
    with core(): ribbon(chalk,[(90,1450,-250),(104,1250,-290),(92,1050,-300),(112,880,-280)],[44,48,46,30],13,(1,0,0),'Marker end')
    with core(): ribbon(rosy,[(20,1450,-250),(6,1300,-284),(20,1150,-290)],[40,44,30],13,(1,0,0),'Marker end')

publish_deck(dict(op_lamp_rigger=lamp_rigger,op_records_clerk=records_clerk))
