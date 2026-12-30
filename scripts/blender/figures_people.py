"""Marguerite Okonkwo-Bell and Philippa Marrow at their stations. LORE.md section 4 says who they are; the clothes follow
from it. Pell, Solis and Kroll wear the deck suit: figures_deck.py.

  blender -b -t 2 --python-exit-code 1 -P scripts/blender/figures_people.py [-- op_lamp_rigger]
  node scripts/forge-people.mjs op_lamp_rigger ...

People at work, not soldiers: coats, aprons, headsets, cable, hand lamps. One small lamp each.
"""
from pathlib import Path
exec(Path(__file__).with_name('people_bench.py').read_text())

# The garment of the house takes the colour of the Sector.
boiler=dye('Boiler suit','5f5a4e')
clerk=dye('Clerk coat','4c5260')
# Lamps. In Outposts II to V they take the lamp colour of the Sector.
amber=paint('Amber lamp','ffa02e',.3,0,1)
ice=paint('Cyan lamp','34d6e6',.3,0,1)
stamp_red=paint('Stamp ink','7d2a2c',.8,0)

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
    publish_people(dict(op_lamp_rigger=lamp_rigger,op_records_clerk=records_clerk))
