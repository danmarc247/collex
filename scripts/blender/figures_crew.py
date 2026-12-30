"""The crew that walks about in Outpost-04: the three named people in what they wear outside their station, and
three who are only passing. The outline from above tells them apart: pack frame, tube, reel, hat, sling, crate.

  blender -b -t 2 --python-exit-code 1 -P scripts/blender/figures_crew.py [-- crew_pell]
  node scripts/forge-people.mjs crew_pell ...

Legs and arms turn in one piece at hip, knee and shoulder (src/game/view/actors/hubNpcView/stride.ts), so
nothing on the body may cross them.
"""
from pathlib import Path
exec(Path(__file__).with_name('people_bench.py').read_text())

shopcoat=paint('Shop coat','5d6157',.95,0)
poncho=paint('Rain poncho','7f8b8c',.6,.02)
night=paint('Night coat','46424f',.95,0)
oilskin=paint('Oilskin','4d6266',.5,.03)
quilt=paint('Quilted jacket','6d6459',.94,0)
overall=paint('Overall','4f5963',.95,0)
crate=paint('Crate','7d776a',.86,.03)
amber=paint('Amber lamp','ffa02e',.3,0,1)
ice=paint('Cyan lamp','34d6e6',.3,0,1)
violet=paint('Violet lamp','9468ff',.3,0,1)
pale=paint('Work lamp','cfe6e2',.3,0,1)
ember=paint('Ember','ff7a34',.4,0,1)

def lantern(m,light,x,y,z,r=34):
    lathe(m,(x,y,z),(0,1,0),[(-58,r*.8),(-46,r),(-38,r)],10,'Lantern foot')
    lathe(light,(x,y,z),(0,1,0),[(-38,r*.72),(16,r*.72)],9,'Lantern light')
    lathe(m,(x,y,z),(0,1,0),[(14,r*1.04),(30,r*.9),(50,r*.3)],10,'Lantern lid')
    for a in range(3): rod(m,(x+r*.9*cos(a*2.1),y-40,z+r*.9*sin(a*2.1)),(x+r*.9*cos(a*2.1),y+18,z+r*.9*sin(a*2.1)),4,4,4)

def pell(key):
    """On the round between Outposts: a pack frame of boxes above the head, cups, a lantern."""
    skin=paint('Pell skin','a5806a',.7,0)
    shade=paint('Pell shade','6e5145',.85,0)
    grey=paint('Grey hair','77766f',.95,0)
    person(key)
    for side in (1,-1):
        trousers(twill,side,88,64)
        boots(hide,rubber,side,48)
    torso(shopcoat,1.34,84)
    shoulders(shopcoat,1.08)
    skirt(shopcoat,900,30,.5,1.4,14,waist=184,name='Short coat')
    belt(hide,1142,1.36,88)
    on('chest')
    shell(linen,[(1716,112,98,0,-8),(1790,96,92,0,-4),(1838,92,90,0,0)],-pi,pi,12,16,True,'Scarf')
    ribbon(linen,[(38,1770,88),(56,1660,126),(50,1540,148),(64,1440,164)],[46,56,54,60],14,(1,0,0),'Scarf end')
    # The frame: two rails, three boxes, a roll on top.
    for x in (-120,120):
        rod(nickel,(x,1180,-176),(x,2206,-196),9,9,6)
        ribbon(hide,[(x*.86,1330,-150),(x*.8,1780,-70),(x*.84,1782,20),(x*.92,1600,146),(x*1.2,1380,140)],34,11,(1,0,0),'Strap')
    block(crate,0,1330,-292,330,250,200,12,.02,'Lower box')
    block(canvas,18,1590,-286,296,232,186,26,-.04,'Bag')
    block(graphite,-14,1812,-280,268,176,170,10,.03,'Case')
    lathe(linen,(-150,2150,-266),(1,.03,0),[(-130,54),(-118,72),(410,72),(422,54)],11,'Roll')
    for y,w in ((1330,338),(1812,276)): block(hide,0,y,-292,w,24,206,3,0,'Belt')
    with fine():
        for i in range(3): block((paper,copper,paper)[i],-90+i*84,1360-i*18,-394,52,40,6,2,(i-1)*.07,'Label')
    for k,(x,z) in enumerate(((178,-250),(184,-330))):
        lathe(enamel,(x,1424-k*26,z),(.2,1,0),[(-44,30),(-38,35),(40,38)],9,'Cup')
    rod(nickel,(-120,1900,-210),(-340,2080,-180),7,6,5)
    lantern(graphite,amber,-340,2000,-180)
    head(skin,shade,1.1,1.28,1.06)
    shell(grey,[(1960,98,112,0,-12,1.45,2*pi-1.45),(2040,102,116,0,-14,1.35,2*pi-1.35)],0,1,11,10,True,'Hair')
    ribbon(grey,[(-44,1950,106),(0,1962,120),(44,1950,106)],[14,26,14],16,(0,1,0),'Moustache')
    with core(): loft(felt,[(2082,104,128,0,-6),(2106,122,146,0,-2),(2150,124,146,0,-14),(2192,88,108,0,-26),(2204,30,40,0,-28)],14,3,5,name='Cap')
    shell(felt,[(2074,112,184,0,4),(2092,108,172,0,0)],-.92,.92,8,14,True,'Peak')
    arm(1,(262,1100,96),(.6,-.6,-1))
    arm(-1,(262,1100,96),(.6,-.6,-1))
    for side in (1,-1):
        sleeves(shopcoat,side,68,quilt)
        hands(hide,side,True)

def solis(key):
    """Out of the lab and into the rain: a long poncho and a lens tube as long as an arm across the back."""
    skin=paint('Solis skin','b08f7c',.68,0)
    shade=paint('Solis shade','6d5248',.85,0)
    hair=paint('Solis hair','8d8c88',.92,0)
    person(key)
    for side in (1,-1):
        trousers(felt,side,70,48)
        boots(rubber,rubber,side,40,158,-68,150)
    torso(felt,.94)
    skirt(poncho,560,64,.24,1.05,15,10,waist=132,name='Coat below')
    # The poncho hangs over the shoulders and ends above the hands.
    on('chest')
    with core():
        shell(poncho,[(1100,384,282,0,-20),(1350,346,242,0,-18),(1590,290,184,0,-14),(1716,212,134,0,-14),(1786,118,96,0,-12)],.16,2*pi-.16,20,14,True,'Poncho')
    shell(poncho,[(1770,122,102,0,-14),(1840,110,112,0,-24),(1884,128,130,0,-40)],.7,2*pi-.7,13,14,True,'Hood down')
    shell(labgrey,[(1744,88,80,0,-4),(1846,82,84,0,-2)],-pi,pi,10,13,True,'Collar')
    ribbon(enamel,[(-362,1230,20),(-332,1420,40),(-280,1590,46)],20,4,(0,0,1),'Reflector')
    ribbon(enamel,[(362,1230,20),(332,1420,40),(280,1590,46)],20,4,(0,0,1),'Reflector')
    # The tube, slung from low left to high right.
    a,b=Vector((330,1080,-250)),Vector((-330,2110,-232))
    with core(): lathe(graphite,tuple(a),tuple(b-a),[(0,58),(14,74),(1160,74),(1176,66)],12,'Tube')
    d=(b-a).normalized()
    for t,c in ((120,brass),(640,nickel),(1110,brass)): lathe(c,tuple(a+d*t),tuple(d),[(0,81),(40,81)],12,'Band')
    lathe(glass,tuple(a+d*1176),tuple(d),[(0,62),(10,54)],10,'Lens')
    ribbon(hide,[(190,1300,-200),(150,1560,140),(20,1700,140),(-120,1810,40),(-200,1880,-160)],30,10,(1,0,0),'Tube strap')
    lathe(graphite,(116,1650,150),(.2,.1,1),[(0,26),(18,26),(24,20)],9,'Chest lamp')
    lathe(ice,(120,1652,174),(.2,.1,1),[(0,18),(10,15)],8,'Chest light')
    head(skin,shade,.92,.92,.94,5)
    cap_of(hair,[(1975,92,98,0,-22),(2060,98,118,0,-16),(2120,92,116,0,-18),(2160,66,84,0,-22),(2184,24,34,0,-24)],1.05,2*pi-1.05,14)
    shell(hair,[(2090,100,128,0,-10),(2134,84,112,0,-16),(2170,54,74,0,-22),(2184,20,28,0,-24)],-1.1,1.1,9,10,True,'Hairline')
    lathe(hair,(0,2110,-134),(0,.35,-1),[(-20,34),(0,56),(38,58),(62,36)],11,'Knot')
    glasses(brass,33,2036,110)
    arm(1,(250,1084,84),(.5,-.6,-1))
    arm(-1,(250,1084,84),(.5,-.6,-1))
    for side in (1,-1):
        sleeves(felt,side,47,labgrey)
        hands(rubber,side,True)
labgrey=paint('Lab cloth','a3aaa8',.95,0)

def kroll(key):
    """Walks the lines at night: a cable reel on the back, a hand lamp low at the side, one ear on the line."""
    skin=paint('Kroll skin','a89c96',.66,0)
    shade=paint('Kroll shade','5d5255',.85,0)
    hair=paint('Kroll hair','2d2c33',.7,.05)
    person(key)
    for side in (1,-1):
        trousers(felt,side,66,46)
        boots(rubber,rubber,side,38,158)
    torso(night,.92)
    shoulders(night,.93,8)
    skirt(night,470,56,.34,.95,15,10,waist=124,name='Night coat')
    belt(hide,1146,.96,0,nickel,34)
    on('chest')
    shell(night,[(1742,108,92,0,-12,.5,2*pi-.5),(1830,98,98,0,-6,.44,2*pi-.44),(1918,120,122,0,-10,.86,2*pi-.86)],0,1,14,14,True,'High collar')
    # The reel: two wheels and the cable between them. Its axle points to the sides.
    with core():
        for x in (-124,124): lathe(graphite,(x-9,1520,-330),(1,0,0),[(0,222),(18,222)],18,'Reel wheel')
        lathe(copper,(-114,1520,-330),(1,0,0),[(0,160),(114,174),(228,160)],16,'Cable')
    lathe(nickel,(-154,1520,-330),(1,0,0),[(0,30),(308,30)],8,'Axle')
    with fine():
        for x in (-136,136):
            for a in (0,1.05,2.09): rod(nickel,(x,1520+213*cos(a),-330+213*sin(a)),(x,1520-213*cos(a),-330-213*sin(a)),9,9,4)
    for x in (-86,86):
        rod(nickel,(x*1.72,1520,-330),(x*1.3,1700,-120),9,9,5)
        ribbon(hide,[(x*1.2,1330,-120),(x*1.1,1500,-150),(x*1.1,1760,-76),(x*1.14,1772,10),(x*1.16,1600,128),(x*1.2,1360,124)],30,10,(1,0,0),'Strap')
    cable(copper,[(90,1390,-440),(230,1300,-330),(196,1130,-180),(166,1090,-60)],11,5,3)
    head(skin,shade,.9,.86,.94,7)
    cap_of(hair,[(1900,104,104,0,-22),(1990,108,118,0,-20),(2080,104,124,0,-14),(2136,88,110,0,-18),(2168,58,78,0,-22),(2184,20,28,0,-24)],.98,2*pi-.98,16)
    shell(hair,[(2078,100,130,0,-8),(2130,88,114,0,-14),(2168,56,76,0,-22),(2184,20,28,0,-24)],-1.02,1.02,9,11,True,'Fringe')
    headset(graphite,rubber,1)
    arm(1,(262,1080,60),(.4,-1,-1))
    arm(-1,(270,1090,120),(.4,-.6,-1))
    for side in (1,-1):
        sleeves(night,side,46,felt)
        hands(skin,side)
    hold(-1,(-274,1040,130),.1)
    lathe(graphite,(0,-70,-50),(0,0,1),[(0,40),(16,56),(120,60),(136,66)],12,'Hand lamp')
    lathe(violet,(0,-70,82),(0,0,1),[(0,52),(8,46)],11,'Hand light')
    ribbon(graphite,[(0,-16,-40),(0,30,-20),(0,30,50),(0,-14,70)],20,12,(1,0,0),'Grip')

def sump_sweeper(key):
    """Keeps the drains open: a wide hat against the drip, a waders' apron, a long squeegee, a small tank."""
    skin=paint('Sweeper skin','8f6f5c',.72,0)
    shade=paint('Sweeper shade','54403a',.85,0)
    person(key)
    for side in (1,-1):
        trousers(oilskin,side,88,70)
        boots(rubber,graphite,side,54,176,-76,190)
    torso(oilskin,1.06,20)
    shoulders(oilskin,1.02)
    skirt(oilskin,760,60,0,1.1,15,6,waist=146,name='Apron')
    belt(rubber,1140,1.12,22,nickel,44)
    on('chest')
    shell(oilskin,[(1540,232,160,0,-10),(1660,226,148,0,-14),(1750,170,118,0,-14),(1800,112,96,0,-10)],.3,2*pi-.3,15,13,True,'Cape')
    shell(rubber,[(1770,104,92,0,-8),(1840,92,92,0,-2)],-pi,pi,10,13,True,'Neck')
    for x in (-60,60): ribbon(rubber,[(x,1160,132),(x*1.2,1440,138),(x*1.6,1600,150)],30,9,(1,0,0),'Brace')
    lathe(enamel,(66,1230,-226),(0,1,0),[(0,60),(16,86),(330,86),(364,54),(380,24)],13,'Tank')
    lathe(brass,(66,1610,-226),(0,1,0),[(0,22),(40,22),(46,34),(58,34)],8,'Valve')
    ribbon(rubber,[(-30,1300,-140),(66,1300,-320),(150,1300,-150)],36,9,(0,1,0),'Tank belt')
    cable(rubber,[(66,1640,-226),(-80,1620,-270),(-190,1420,-190),(-196,1180,-50)],13,6,3)
    head(skin,shade,1.02,1.1,1.05)
    # The hat covers face and shoulders from above.
    with core():
        lathe(rubber,(0,2076,-8),(0,1,.06),[(-16,238),(0,232),(34,128),(96,112),(138,84),(146,20)],18,'Hat')
    lathe(hide,(0,2110,-6),(0,1,.06),[(0,132),(22,128)],14,'Hat band')
    lathe(graphite,(0,2150,104),(0,.1,1),[(0,30),(26,30),(32,24)],9,'Head lamp')
    lathe(pale,(0,2153,134),(0,.1,1),[(0,23),(8,19)],8,'Head light')
    arm(1,(236,1100,80),(.5,-.6,-1))
    arm(-1,(250,1290,240),(.8,-.8,-.7))
    for side in (1,-1):
        sleeves(oilskin,side,58,rubber)
        hands(rubber,side,True)
    # The squeegee stands in the hand and moves with it: its foot stays off the floor.
    hold(-1,(-258,1290,262),-.08,0,.06)
    rod(hide,(0,-1130,0),(0,900,0),14,12,7)
    block(graphite,0,900,0,350,44,46,6,0,'Squeegee')
    block(rubber,0,934,0,340,40,16,3,0,'Lip')
    lathe(nickel,(0,840,0),(0,1,0),[(0,20),(50,24)],8,'Ferrule')

def offshift_runner(key):
    """Off since an hour and still in the jacket: beanie, bag over one shoulder, hands low, a cigarette."""
    skin=paint('Runner skin','9c7a68',.7,0)
    shade=paint('Runner shade','5c463e',.85,0)
    knit=paint('Knitted cap','5a6b70',.97,0)
    person(key)
    for side in (1,-1):
        trousers(twill,side,72,54,5)
        boots(enamel,rubber,side,42,164,-68,40)
    torso(quilt,1.02,14,5)
    shoulders(quilt,1.)
    on('hips')
    loft(quilt,[(1030,142,118,0,0),(1080,156,130,0,0),(1150,146,122,0,0)],13,3,name='Jacket hem')
    on('spine')
    with core():
        for i in range(4): loft(quilt,[(1150+i*74,138+i*7,112+i*2,0,0),(1187+i*74,154+i*7,126+i*2,0,0),(1222+i*74,140+i*7,113+i*2,0,0)],13,2,name='Quilt')
    on('chest')
    shell(quilt,[(1730,118,100,0,-12),(1800,112,104,0,-10),(1862,120,116,0,-14)],.44,2*pi-.44,13,20,True,'Collar')
    ribbon(nickel,[(0,1740,96),(0,1560,120),(0,1300,130),(0,1100,128)],12,8,(1,0,0),'Zip')
    # The bag hangs from the left shoulder to the right hip.
    ribbon(hide,[(150,1762,-40),(60,1650,120),(-110,1300,142),(-196,1120,70)],42,10,(1,0,0),'Bag strap')
    ribbon(hide,[(150,1762,-40),(40,1600,-140),(-110,1320,-150),(-190,1140,-90)],42,10,(1,0,0),'Bag strap')
    on('hips')
    block(canvas,-206,1010,-50,110,220,300,34,.06,'Bag')
    block(hide,-222,1060,-50,92,100,306,14,.06,'Bag flap')
    lathe(paper,(-214,1120,-150),(.1,1,.2),[(-60,26),(150,26)],9,'Roll of paper')
    lathe(enamel,(-206,1110,50),(0,1,0),[(-40,32),(90,32),(104,20),(124,20)],9,'Flask')
    head(skin,shade,.96,1,1)
    with core(): loft(knit,[(2064,100,124,0,-10),(2096,108,132,0,-12),(2150,98,120,0,-18),(2196,64,82,0,-24),(2212,20,28,0,-26)],14,3,5,name='Beanie')
    loft(knit,[(2060,108,132,0,-10),(2098,112,136,0,-10)],14,name='Beanie edge')
    rod(paper,(24,1928,104),(44,1920,160),6,6,5)
    lathe(ember,(44,1920,160),(.3,-.1,1),[(0,8),(14,7)],6,'Ember')
    arm(1,(224,1120,110),(.7,-.4,-1))
    arm(-1,(236,1160,120),(.8,-.4,-1))
    for side in (1,-1):
        sleeves(quilt,side,64,knit,fold=6)
        hands(skin,side)

def crate_courier(key):
    """Carries more than the arms hold: a crate in front, a stack on the back, a strap across the brow."""
    skin=paint('Courier skin','7d5a48',.7,0)
    shade=paint('Courier shade','493630',.85,0)
    person(key)
    for side in (1,-1):
        trousers(overall,side,86,62)
        boots(hide,rubber,side,48,172)
        knee_pad(rubber,side,62)
    torso(overall,1.16,20,5)
    shoulders(overall,1.04)
    belt(hide,1140,1.2,24,nickel,64)
    on('chest')
    shell(linen,[(1744,104,90,0,-8),(1818,82,82,0,-2)],-pi,pi,10,13,True,'Neck cloth')
    for x in (-92,92): ribbon(hide,[(x,1300,-130),(x,1700,-120),(x,1786,-20),(x,1690,96),(x*1.1,1500,132),(x*1.5,1330,110)],40,11,(1,0,0),'Strap')
    # The stack: wider than the shoulders and no higher than the head, unlike the tall frame of Pell.
    with core():
        block(crate,10,1270,-316,700,220,300,9,.03,'Crate')
        block(graphite,-34,1532,-294,540,230,266,9,-.05,'Crate')
        block(canvas,60,1736,-280,360,176,224,20,.06,'Sack')
    with fine():
        for y,w,z in ((1270,708,-316),(1532,548,-294)):
            for d in (-70,70): block(hide,0,y+d,z,w,20,306 if y<1400 else 272,2,0,'Batten')
        block(paper,60,1290,-469,90,66,6,2,.05,'Label')
        block(paper,-60,1550,-430,80,56,6,2,-.08,'Label')
    block(amberglass,196,1846,-250,34,44,34,5,0,'Tail lamp')
    block(amber,196,1846,-229,22,28,12,3,0,'Tail light')
    head(skin,shade,1.06,1.14,1.04)
    with core(): loft(felt,[(2070,96,118,0,-14),(2130,92,112,0,-18),(2166,64,80,0,-22),(2180,22,30,0,-24)],13,2,name='Hair')
    # The strap from the brow to the stack takes a share of the load.
    ribbon(hide,[(-118,1806,-200),(-112,1980,-112),(-104,2076,20),(-70,2100,92),(0,2106,116),(70,2100,92),(104,2076,20),(112,1980,-112),(140,1806,-200)],[30,32,38,46,52,46,38,32,30],10,(0,1,0),'Brow strap')
    arm(1,(176,1290,350),(1,-.6,-.6))
    arm(-1,(176,1290,350),(1,-.6,-.6))
    for side in (1,-1):
        sleeves(overall,side,66,rolled=skin,fold=5)
        hands(hide,side,True)
    # Both hands keep still, so the crate hangs on the chest.
    on('chest')
    with core(): block(crate,0,1400,340,360,236,250,9,0,'Front crate')
    with fine():
        for d in (-70,70): block(hide,0,1400+d,340,368,20,258,2,0,'Batten')
        block(paper,-70,1410,470,96,70,6,2,.04,'Label')
        block(nickel,100,1400,470,60,24,10,3,0,'Latch')
amberglass=paint('Lamp body','4b535b',.6,.4)

if not globals().get('PART'):
    publish_people(dict(crew_pell=pell,crew_solis=solis,crew_kroll=kroll,crew_sump_sweeper=sump_sweeper,
        crew_offshift_runner=offshift_runner,crew_crate_courier=crate_courier))
