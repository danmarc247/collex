"""The operators at the stations of the Outposts. LORE.md section 4 says who they are; the clothes follow from it.

  blender -b -t 2 --python-exit-code 1 -P scripts/blender/figures_people.py [-- op_quartermaster]
  node scripts/forge-people.mjs op_quartermaster ...

People at work, not soldiers: coats, aprons, headsets, cable, hand lamps. One small lamp each.
"""
from pathlib import Path
exec(Path(__file__).with_name('people_bench.py').read_text())

# The garment of the house takes the colour of the Sector.
shopcoat=dye('Shop coat','5d6157')
labcoat=dye('Lab coat','8f9896')
archive=dye('Archive coat','46424f')
boiler=dye('Boiler suit','5f5a4e')
clerk=dye('Clerk coat','4c5260')
# Lamps. In Outposts II to V they take the lamp colour of the Sector.
amber=paint('Amber lamp','ffa02e',.3,0,1)
ice=paint('Cyan lamp','34d6e6',.3,0,1)
violet=paint('Violet lamp','9468ff',.3,0,1)
stamp_red=paint('Stamp ink','7d2a2c',.8,0)

def pad(m,w=168,h=226,lines=5,lit=None,clip=nickel):
    """A board with a sheet, in the frame of hold()."""
    block(m,0,0,0,w,h,16,6,0,'Board')
    block(paper,0,-8,11,w*.84,h*.82,7,0,.02,'Sheet')
    block(clip,0,h*.45,14,w*.42,24,16,4,0,'Clip')
    with fine():
        for j in range(min(lines,5)): block(felt,-w*.08+(j%3)*7,h*.24-j*h*.12,16,w*(.56-.07*(j%3)),7,4,0,.02,'Line')
    if lit: block(lit,w*.3,-h*.36,15,w*.14,14,8,0,0,'Lamp')

def quartermaster(key):
    """Pell Hargreave: warm, stout, round in the shoulders. Shop coat, apron, a ring of gaskets, two tin cups."""
    skin=paint('Pell skin','a5806a',.7,0)
    shade=paint('Pell shade','6e5145',.85,0)
    stubble=paint('Grey hair','77766f',.95,0)
    wool=paint('Wool jumper','665349',.97,0)
    person(key)
    for side in (1,-1):
        trousers(twill,side,86,60)
        boots(hide,rubber,side,46)
    torso(wool,1.34,92)
    shoulders(shopcoat,1.08)
    # An open shop coat over the jumper, longer behind.
    skirt(shopcoat,612,50,.7,1.5,15,waist=186,name='Coat tails')
    on('spine')
    shell(shopcoat,[(1140,192,176,0,14),(1300,198,180,0,16),(1450,204,164,0,8)],.62,2*pi-.62,14,13,True,'Coat')
    on('chest')
    shell(shopcoat,[(1430,204,164,0,8,.62,2*pi-.62),(1560,224,150,0,-4,.55,2*pi-.55),(1670,230,134,0,-16,.46,2*pi-.46),(1742,170,102,0,-22,.4,2*pi-.4),(1780,104,84,0,-16,.5,2*pi-.5)],0,1,15,13,True,'Yoke')
    for s in (-1,1): ribbon(shopcoat,[(s*62,1772,60),(s*92,1690,112),(s*92,1560,146),(s*104,1430,164)],[42,74,66,36],12,(1,0,0),'Lapel')
    shell(wool,[(1716,98,86,0,-8),(1790,84,80,0,-4),(1816,76,74,0,-2)],-pi,pi,12,14,True,'Roll neck')
    # Canvas apron with full pockets.
    on('spine')
    shell(canvas,[(1130,172,190,0,30),(1300,168,192,0,30),(1430,142,166,0,16)],-.72,.72,7,10,name='Apron bib')
    ribbon(hide,[(-74,1430,150),(-60,1590,146),(-40,1720,88),(-64,1782,14)],22,8,(1,0,0),'Apron strap')
    ribbon(hide,[(74,1430,150),(60,1590,146),(40,1720,88),(64,1782,14)],22,8,(1,0,0),'Apron strap')
    on('hips')
    shell(canvas,[(700,184,200,0,30),(900,186,196,0,32),(1140,176,190,0,30)],-.86,.86,8,10,name='Apron')
    belt(hide,1142,1.34,96)
    pocket(canvas,-70,968,222,92,104,34,-.3)
    pocket(canvas,68,974,222,92,96,34,.3)
    with fine():
        for i,x in enumerate((-92,-72,-52)): rod((nickel,brass,graphite)[i],(x,1000,232),(x-4,1066+i*12,234),7,7,6)
    # Spare seals and gaskets on a wire, two cups for shifts that never come back.
    for i,(r,m) in enumerate(((62,rubber),(50,copper),(66,rubber),(44,brass),(56,rubber))): ring(m,(208+i*7,1010-r,40+i*13-26),(1,.1,.24*(i-2)),r,9)
    ring(nickel,(204,1062,36),(.2,0,1),34,5,10)
    for k,(x,z,y) in enumerate(((-196,-96,1040),(-150,-162,1018))):
        lathe(enamel,(x,y-40,z),(.1*(1-k*2),1,.12),[(0,34),(6,38),(88,41)],9,'Cup')
        lathe(socket,(x+(8-16*k),y+42,z+10),(.1*(1-k*2),1,.12),[(0,36),(3,36)],10,'Cup inside')
        ring(enamel,(x-38,y+2,z-10),(.3,0,1),22,5,8)
        cable(hide,[(x-34,y+24,z-8),(x+4,1098,z*.9),(x*.86,1146,z*.8)],6,4,1)
    # Rolled dry socks and blankets in a sling across the back.
    on('chest')
    lathe(linen,(-150,1462,-186),(1,.12,0),[(0,46),(12,66),(300,66),(312,46)],11,'Bedroll')
    lathe(canvas,(-96,1586,-178),(1,.05,0),[(0,40),(10,56),(224,56),(234,40)],10,'Dry socks')
    for x in (-86,86): ribbon(hide,[(x,1392,-216),(x,1470,-262),(x,1600,-244),(x*1.1,1716,-120),(x*1.24,1700,60),(x*1.1,1560,146)],24,9,(1,0,0),'Sling')
    head(skin,shade,1.1,1.28,1.06)
    shell(stubble,[(1960,98,112,0,-12,1.45,2*pi-1.45),(2040,102,116,0,-14,1.35,2*pi-1.35),(2090,100,120,0,-14,1.3,2*pi-1.3)],0,1,12,10,True,'Hair')
    ribbon(stubble,[(-44,1950,106),(0,1962,120),(44,1950,106)],[14,26,14],16,(0,1,0),'Moustache')
    # Flat cap, pushed back, pencil behind the ear.
    with core(): loft(felt,[(2082,104,128,0,-6),(2106,122,146,0,-2),(2150,124,146,0,-14),(2192,88,108,0,-26),(2204,30,40,0,-28)],14,3,5,name='Cap')
    shell(felt,[(2074,112,184,0,4),(2092,108,172,0,0)],-.92,.92,8,14,True,'Peak')
    rod(ochre_pencil,(106,2064,-60),(112,2044,96),7,7,6)
    glasses(brass,24,2024,120)
    arm(1,(176,1376,330))
    arm(-1,(170,1290,322))
    for side in (1,-1):
        sleeves(shopcoat,side,70,wool)
        hands(skin,side)
    hold(1,(150,1428,392),.95,-.16,.06)
    pad(hide,176,236,6)
    hold(-1,(-150,1342,392),.95,.2,-.05)
    pad(graphite,172,206,4,amber)

def optics_tech(key):
    """Dr. Maren Solis: precise, dry, tired. A long lab coat buttoned to the chin, a loupe arm over one eye."""
    skin=paint('Solis skin','b08f7c',.68,0)
    shade=paint('Solis shade','6d5248',.85,0)
    hair=paint('Solis hair','8d8c88',.92,0)
    person(key)
    for side in (1,-1):
        trousers(felt,side,70,48)
        boots(rubber,rubber,side,38,156)
    torso(labcoat,.96)
    shoulders(labcoat,.95)
    skirt(labcoat,520,66,.16,1.,16,8,waist=128,name='Lab coat')
    on('hips')
    loft(labcoat,[(1090,136,108,0,0),(1156,124,98,0,0)],15,3,name='Waist')
    # Button line off the middle, high collar, one shoulder flap.
    on('chest')
    panel('Facing',labcoat,34,1560,112,[(-58,-140),(40,-150),(66,110),(-20,172),(-58,150)],16,4)
    with fine():
        for j in range(4): pin(nickel,-12,1450+j*66,124-j*3,10,10,'z',7)
    shell(labcoat,[(1738,102,86,0,-10),(1800,84,82,0,-4),(1862,92,92,0,-4)],.24,2*pi-.24,13,13,True,'Stand collar')
    shell(enamel,[(1610,206,132,0,-12),(1690,206,130,0,-16),(1752,148,100,0,-18)],.5,2.5,8,14,True,'Shoulder flap')
    # Probes in a chest roll, a case of lenses on the right hip, cable from the pack to the probe.
    for i in range(4):
        block(hide,-108+i*25,1530,112-abs(i-2)*3-8,21,86,24,5,0,'Loop')
        with fine(): rod((nickel,brass,nickel,copper)[i],(-108+i*25,1540,120),(-108+i*25,1612+i%2*16,122),6,6,6)
    belt(hide,1140,.99,0,brass,30)
    block(graphite,-168,1040,6,58,176,196,16,.05,'Lens case')
    with fine():
        for j in range(4): lathe(glass,(-198,1078-j%2*64,-42+j//2*78),(-1,.05,0),[(0,30),(7,30),(9,24)],10,'Lens')
    ribbon(hide,[(-150,1130,20),(-20,1420,128),(120,1690,62),(100,1752,-50),(-20,1500,-138),(-150,1130,-40)],26,8,(1,0,0),'Case strap')
    on('chest')
    block(graphite,10,1540,-148,168,250,80,14,0,'Supply')
    with fine():
        ribs(rubber,-36,1550,-190,14,180,8,4,30)
        pin(nickel,60,1690,-150,18,40,'y',8)
    cable(rubber,[(-60,1470,-170),(-226,1390,-150),(-316,1240,-20),(-290,1200,160)],12,5,3)
    head(skin,shade,.92,.92,.94,5)
    cap_of(hair,[(1975,92,98,0,-22),(2060,98,118,0,-16),(2120,92,116,0,-18),(2160,66,84,0,-22),(2184,24,34,0,-24)],1.05,2*pi-1.05,14)
    shell(hair,[(2090,100,128,0,-10),(2134,84,112,0,-16),(2170,54,74,0,-22),(2184,20,28,0,-24)],-1.1,1.1,9,10,True,'Hairline')
    lathe(hair,(0,2110,-134),(0,.35,-1),[(-20,34),(0,56),(38,58),(62,36)],11,'Knot')
    rod(nickel,(-74,2150,-160),(70,2096,-172),5,5,5)
    # The loupe: a band, an arm and three lenses that swing in front of the right eye.
    shell(hide,[(2076,108,132,0,-8),(2110,104,128,0,-10)],-pi,pi,16,11,True,'Head band')
    block(graphite,-112,2092,6,34,54,74,8,0,'Hinge')
    rod(nickel,(-118,2096,30),(-104,2076,150),8,8,6)
    rod(nickel,(-104,2076,150),(-40,2050,186),7,7,6)
    for j,(z,r,m) in enumerate(((132,34,graphite),(164,29,brass))):
        lathe(m,(-38,2042,z),(0,-.04,1),[(0,r),(20,r+4),(26,r-4)],12,'Loupe')
    lathe(ice,(-38,2041,186),(0,-.04,1),[(0,22),(9,19)],10,'Loupe lamp')
    lathe(glass,(-86,2106,176),(.5,.2,1),[(0,30),(8,30)],11,'Spare lens')
    glasses(graphite,27,2038,108)
    arm(1,(120,1372,318),(.7,-1,-.4))
    arm(-1,(186,1400,250),(.8,-.8,-.5))
    for side in (1,-1):
        sleeves(labcoat,side,47,labcoat)
        hands(rubber,side,True)
    # Left: the socket plate she measures on. Right: the probe.
    hold(1,(96,1402,366),.7,-.2)
    block(graphite,0,0,0,150,112,26,8,0,'Gauge')
    lathe(nickel,(-26,6,12),(0,0,1),[(0,40),(8,42),(12,36)],14,'Dial')
    lathe(paper,(-26,6,20),(0,0,1),[(0,34),(3,34)],12,'Dial face')
    with fine():
        block(felt,-18,16,26,5,34,4,0,-.7,'Needle')
        for j in range(3): pin(brass,46,34-j*32,17,9,14,'z',7)
    hold(-1,(-186,1420,300),1.3,.22)
    tube(rubber,(0,-70,0),(0,40,0),16)
    tube(nickel,(0,40,0),(0,150,0),9,7)
    with fine(): tube(brass,(0,28,0),(0,50,0),21)
    rod(copper,(0,150,0),(0,196,0),8,2,6)

def telemetry_archivist(key):
    """Vesper Kroll: likes quiet, works nights. A long narrow coat, a big headset, an aerial and a tape."""
    skin=paint('Kroll skin','a89c96',.66,0)
    shade=paint('Kroll shade','5d5255',.85,0)
    hair=paint('Kroll hair','2d2c33',.7,.05)
    person(key)
    for side in (1,-1):
        trousers(felt,side,66,46)
        boots(rubber,rubber,side,38,158)
    torso(archive,.92)
    shoulders(archive,.93,8)
    skirt(archive,300,72,.3,.92,16,10,waist=122,name='Night coat')
    # Quilted panels down the back, a collar that swallows the jaw.
    on('chest')
    shell(archive,[(1500,186,132,0,-10),(1640,204,128,0,-16),(1734,164,102,0,-20),(1776,110,88,0,-14)],.36,2*pi-.36,14,14,True,'Cape yoke')
    shell(archive,[(1742,108,92,0,-12,.5,2*pi-.5),(1830,98,98,0,-6,.44,2*pi-.44),(1918,120,122,0,-10,.86,2*pi-.86)],0,1,14,14,True,'High collar')
    shell(felt,[(1766,96,82,0,-8),(1842,86,86,0,-2),(1872,82,82,0,0)],-pi,pi,11,12,True,'Scarf')
    with fine():
        for j in range(5): block(nickel,-46,1690-j*76,112+min(j,2)*3,16,34,9,2,.3,'Hook')
    # Receiver on the back: a flat pack with a reel of tape and an aerial.
    block(graphite,0,1560,-164,212,330,92,16,0,'Receiver')
    lathe(enamel,(-34,1610,-210),(0,0,-1),[(0,70),(8,76),(30,76),(38,70)],16,'Reel')
    lathe(graphite,(-34,1610,-246),(0,0,-1),[(0,24),(10,24)],10,'Hub')
    with fine():
        for a in (0,2.09,4.19): block(graphite,-34+44*cos(a),1610+44*sin(a),-250,22,22,5,0,a,'Reel hole')
        ribs(rubber,40,1470,-212,10,70,8,4,14)
    rod(nickel,(92,1700,-170),(112,2330,-196),7,3,6)
    lathe(rubber,(92,1680,-170),(.03,1,-.04),[(0,14),(60,12),(70,8)],8,'Aerial foot')
    rod(nickel,(76,1700,-186),(66,2010,-214),5,3,5)
    # Punched tape runs from the reel over the shoulder and down the front.
    ribbon(paper,[(-96,1650,-224),(-140,1770,-120),(-134,1776,0),(-118,1690,108),(-126,1480,128),(-116,1300,128),(-134,1120,150),(-122,960,176)],34,5,(1,0,.1),'Tape')
    on('hips')
    belt(hide,1146,.94,0,nickel,30)
    pocket(hide,150,1080,30,76,104,48,1.35)
    # The clock in the shaft has stood since she came. She wears a watch of her own.
    lathe(nickel,(60,1096,118),(.2,0,1),[(0,30),(10,30),(14,25)],12,'Pocket watch')
    lathe(paper,(63,1096,131),(.2,0,1),[(0,23),(3,23)],10,'Watch face')
    head(skin,shade,.9,.86,.94,7)
    # A straight bob, cut at the jaw.
    cap_of(hair,[(1900,104,104,0,-22),(1990,108,118,0,-20),(2080,104,124,0,-14),(2136,88,110,0,-18),(2168,58,78,0,-22),(2184,20,28,0,-24)],.98,2*pi-.98,16)
    shell(hair,[(2078,100,130,0,-8),(2130,88,114,0,-14),(2168,56,76,0,-22),(2184,20,28,0,-24)],-1.02,1.02,9,11,True,'Fringe')
    headset(graphite,rubber,1)
    lathe(violet,(-139,2016,-16),(-1,0,0),[(0,13),(8,11)],8,'Line lamp')
    cable(rubber,[(-126,1984,-20),(-150,1880,-60),(-120,1760,-150),(-70,1700,-180)],9,4)
    arm(1,(112,1420,344),(.7,-1,-.3))
    arm(-1,(262,1080,60),(.4,-1,-1))
    for side in (1,-1):
        sleeves(archive,side,45,felt)
        hands(skin,side)
    hold(1,(96,1474,400),.95,-.2)
    block(graphite,0,0,0,190,140,20,7,0,'Tablet')
    block(glass,0,6,11,164,108,6,0,0,'Glass')
    with fine():
        for j in range(4): block(sheen,-34+j%2*8,38-j*22,15,72-j*12,6,3,0,0,'Trace')
        for j in range(5): block(enamel,30+j*11,-10,15,6,20+18*abs(sin(j*1.7)),3,0,0,'Bar')

def lamp_rigger(key):
    """Marguerite Okonkwo-Bell: thirty years of hanging lamps. Rigging harness, cable coil, steel knees, goggles up."""
    skin=paint('Marguerite skin','6a4a3a',.66,0)
    shade=paint('Marguerite shade','3d2b25',.85,0)
    wrap=paint('Head wrap','8a6a4a',.95,0)
    person(key)
    for side in (1,-1):
        trousers(boiler,side,92,62,5)
        boots(hide,rubber,side,48,176)
        # The knees are steel: braces from thigh to shin with an open joint.
        on('lowerleg',side)
        for z in (-1,1): rod(nickel,(64,40,z*10),(60,-230,z*16-16),8,8,5)
        lathe(nickel,(44,0,6),(1,0,0),[(0,44),(8,52),(30,52),(38,40)],12,'Knee joint')
        lathe(graphite,(80,0,6),(1,0,0),[(0,22),(10,18)],8,'Knee bolt')
        shell(nickel,[(-84,58,78,0,8),(-10,68,92,0,8),(52,62,84,0,6)],-1,1,6,13,name='Knee cap')
        loft(hide,[(-262,64,72,2,-14),(-222,66,74,1,-12)],10,name='Shin strap')
        on('upperleg',side)
        loft(hide,[(-330,78,88,4,7),(-286,82,93,3,6)],10,name='Thigh strap')
        rod(nickel,(82,-300,8),(66,-460,10),8,8,5)
    torso(boiler,1.3,40,5)
    shoulders(boiler,1.1)
    # Rigging harness: leg loops, waist belt, crossed straps, steel rings.
    belt(hide,1150,1.32,46,nickel,52)
    on('hips')
    for s in (-1,1):
        ribbon(hide,[(s*50,1140,142),(s*84,1000,140),(s*150,960,70),(s*176,1010,-30),(s*120,1120,-120)],34,10,(0,1,0),'Leg loop')
        for j in range(2): ring((nickel,brass)[j],(s*(172-j*7),1080-j*8,20-s*30+j*36),(s*1,.1,.5-j*.4),27,6,8)
    lathe(graphite,(-190,910,-20),(0,1,0),[(0,44),(10,52),(80,52),(96,34),(150,30),(164,14)],11,'Hand lamp')
    lathe(glass,(-190,908,-20),(0,-1,0),[(0,46),(8,40)],10,'Lamp glass')
    ring(graphite,(-190,1090,-20),(1,0,0),30,7,10)
    on('chest')
    for s in (-1,1):
        ribbon(hide,[(s*150,1330,-116),(s*116,1500,-140),(s*96,1700,-116),(s*104,1786,-30),(s*110,1700,86),(s*70,1560,134),(-s*70,1400,134)],38,11,(1,0,0),'Harness strap')
    ring(nickel,(0,1500,138),(0,.1,1),36,8,12)
    shell(boiler,[(1722,120,96,0,-10),(1790,104,92,0,-4),(1812,118,104,0,-6)],.42,2*pi-.42,12,13,True,'Collar')
    shell(linen,[(1744,98,84,0,-6),(1812,76,78,0,0)],-pi,pi,10,12,True,'Neck cloth')
    # A coil of cable over the left shoulder, across to the right hip. The outline from above is hers alone.
    with core():
        for i,(m,r) in enumerate(((rubber,236),(copper,224),(rubber,250),(graphite,214))): ring(m,(26-i*7,1500+i*5,-8+i*16-24),(.68-.03*i,.72,.05),r+26,17,17,5)
    for a in ((168,1716,60),): block(canvas,*a,70,40,86,8,-.6,'Coil tie')
    head(skin,shade,1.06,1.12,1.04)
    # A bound head wrap with a knot, goggles pushed up on it.
    with core(): loft(wrap,[(2060,104,126,0,-14),(2100,120,142,0,-20),(2170,122,140,0,-34),(2226,92,108,0,-48),(2248,40,52,0,-54)],15,5,5,name='Wrap')
    shell(wrap,[(1970,96,106,0,-20),(2070,106,126,0,-18)],1.35,2*pi-1.35,10,12,True,'Wrap nape')
    lathe(wrap,(26,2200,60),(.3,.6,1),[(-20,30),(6,46),(40,40),(58,18)],9,'Wrap knot')
    ribbon(hide,[(-126,2110,20),(-60,2126,122),(0,2130,136),(60,2126,122),(126,2110,20)],30,9,(0,1,0),'Goggle strap')
    for s in (-1,1):
        lathe(brass,(s*44,2120,118),(s*.16,.32,1),[(0,40),(28,43),(36,35)],12,'Goggle')
        lathe(glass,(s*44+s*5,2130,146),(s*.16,.32,1),[(0,36),(6,33)],10,'Goggle glass')
    arm(1,(130,1356,330),(.8,-1,-.3))
    arm(-1,(196,1390,270),(.9,-.8,-.4))
    for side in (1,-1):
        sleeves(boiler,side,72,rolled=skin,fold=5)
        hands(hide,side,True)
    # A lamp head under repair and the driver that opens it.
    hold(1,(120,1404,392),.55,-.24)
    lathe(graphite,(0,0,-50),(0,0,1),[(0,30),(14,62),(76,84),(92,84)],13,'Lamp head')
    lathe(glass,(0,0,38),(0,0,1),[(0,76),(5,74)],12,'Lamp glass')
    lathe(amber,(0,0,41),(0,0,1),[(0,24),(9,18)],9,'Filament')
    with fine():
        for a in range(4): block(nickel,64*cos(a*pi/2+.6),64*sin(a*pi/2+.6),46,20,20,14,3,a*pi/2+.6,'Clamp')
    hold(-1,(-190,1410,316),1.3,.26)
    tube(wrap,(0,-66,0),(0,46,0),19)
    tube(nickel,(0,46,0),(0,180,0),8,6)
    block(nickel,0,186,0,22,18,7,0,0,'Blade')

def records_clerk(key):
    """Philippa Marrow: formal, exact, on paper. A buttoned coat like a uniform of nobody, sleeve guards, a ledger."""
    skin=paint('Philippa skin','c0a898',.68,0)
    shade=paint('Philippa shade','75605a',.85,0)
    hair=paint('Philippa hair','5b3f34',.85,0)
    ink=paint('Ink cloth','474e5c',.9,0)
    person(key)
    for side in (1,-1):
        trousers(ink,side,66,46)
        boots(rubber,rubber,side,37,150)
    torso(clerk,.95)
    shoulders(clerk,.96,-6)
    # A straight long skirt under a short square coat.
    skirt(ink,330,40,0,.98,18,7,waist=126,name='Straight skirt')
    skirt(clerk,980,34,.12,1.08,14,3,waist=130,name='Coat skirt')
    on('chest')
    shell(clerk,[(1604,216,128,0,-12),(1690,222,126,0,-16),(1742,176,104,0,-20),(1780,104,86,0,-14)],.3,2*pi-.3,15,16,True,'Square shoulders')
    shell(paper,[(1752,90,80,0,-8),(1822,74,76,0,-2),(1836,80,82,0,-2)],.2,2*pi-.2,11,11,True,'White collar')
    block(ink,0,1762,80,40,34,18,6,0,'Bow')
    for s in (-1,1): ribbon(ink,[(0,1752,84),(s*22,1690,104),(s*30,1630,112)],[16,24,20],7,(1,0,0),'Bow end')
    with fine():
        for j in range(5):
            for s in (-1,1): pin(nickel,s*52,1190+j*88,104+min(j,3)*4,9,10,'z',7)
    belt(ink,1146,.98,0,None,34)
    # Files under a strap on the back, all tabs in order.
    on('chest')
    for i,(m,h) in enumerate(((paper,300),(hide,318),(linen,292),(enamel,310),(paper,286))): block(m,-4+i%2*10,1530+(h-300)/2,-138-i*23,232,h,18,3,(i%3-1)*.02,'File')
    for x in (-70,70): ribbon(hide,[(x,1370,-252),(x,1530,-262),(x,1700,-250),(x*1.1,1772,-90),(x*1.3,1700,86),(x*1.2,1480,122)],22,9,(1,0,0),'File strap')
    with fine():
        for i in range(4): block(stamp_red if i==1 else canvas,-74+i*44,1702,-150-i*22,34,26,12,2,0,'Tab')
    on('hips')
    pocket(hide,152,1060,26,72,96,46,1.35)
    lathe(brass,(-142,1090,44),(-.3,.2,1),[(0,28),(26,28),(34,18)],11,'Ink pot')
    head(skin,shade,.92,.94,.98,4)
    # Hair pinned up in a tall roll, a pencil through it.
    cap_of(hair,[(1985,90,98,0,-24),(2070,99,118,0,-16),(2130,94,114,0,-18),(2166,66,84,0,-22),(2184,22,32,0,-24)],1.1,2*pi-1.1,14)
    shell(hair,[(2094,102,132,0,-8),(2140,88,114,0,-16),(2170,56,76,0,-22),(2184,20,28,0,-24)],-1.14,1.14,9,11,True,'Parting')
    with core(): lathe(hair,(0,2150,-54),(0,1,-.34),[(-8,58),(18,84),(62,86),(98,56),(108,24)],13,'Roll')
    rod(ochre_pencil,(-116,2214,-40),(116,2196,-120),7,7,6)
    glasses(brass,29,2036,110)
    lathe(graphite,(96,1660,120),(.2,.1,1),[(0,20),(14,20),(18,15)],9,'Lapel lamp')
    lathe(ice,(100,1662,138),(.2,.1,1),[(0,13),(10,11)],8,'Reading lamp')
    arm(1,(104,1404,336),(.7,-1,-.3))
    arm(-1,(258,1084,70),(.4,-1,-1))
    for side in (1,-1):
        sleeves(clerk,side,46,paper)
        on_arm('lowerarm',side)
        loft(ink,[(-24,50,54,0,0),(-120,50,54,0,0),(-226,43,47,0,0),(-240,38,42,0,0)],10,2,5,name='Sleeve guard')
        hands(skin,side)
    block(stamp_red,24,-296,0,10,18,30,2,0,'Stamped wrist')
    hold(1,(84,1462,402),.95,-.16)
    # An open ledger: two halves, one ribbon.
    for s in (-1,1):
        block(hide,s*88,0,0,170,236,14,4,0,'Cover')
        block(paper,s*84,0,14+4*(s>0),156,216,20+8*(s>0),3,0,'Pages')
    with fine():
        for s in (-1,1):
            for j in range(6): block(ink,s*84-6*(j%2),76-j*28,27+8*(s>0),112-16*(j%3),6,3,0,0,'Entry')
        block(stamp_red,102,-66,36,44,32,3,0,.2,'Stamp mark')
    ribbon(stamp_red,[(0,110,24),(0,-110,24),(6,-170,2)],10,4,(1,0,0),'Page ribbon')
    hold(-1,(-262,1040,92),.35)
    lathe(brass,(0,34,0),(0,-1,0),[(-44,12),(-34,22),(-10,18),(20,12),(46,14),(56,32),(74,32)],10,'Stamp')
    lathe(stamp_red,(0,-40,0),(0,-1,0),[(0,30),(6,30)],10,'Stamp face')

ochre_pencil=paint('Pencil','a8813e',.7,0)

if not globals().get('PART'):
    publish_people(dict(op_quartermaster=quartermaster,op_optics_tech=optics_tech,op_telemetry_archivist=telemetry_archivist,
        op_lamp_rigger=lamp_rigger,op_records_clerk=records_clerk))
