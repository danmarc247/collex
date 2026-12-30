"""Sector I: the street crew of the corroded blocks. Run blender -b -t 4 -P scripts/blender/figures_sector1.py,
then node scripts/forge-figures.mjs noir_standin noir_runner noir_enforcer noir_heretic noir_drone.
One body only: add -- noir_runner to the first command. README.md explains the bench and the rules for new bodies.
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())

# Cold, used and mostly matte: steel, slate, olive grey, soot. The lamps are the only warm, bright spots.
graphite=paint('Graphite','474f57',.6,.45)
soot=paint('Rubber','2a2e33',.84,.02)
nickel=paint('Scratched steel','8d9496',.44,.8)
ceramic=paint('Street ceramic','a3a398',.6,.04)
skullbone=paint('Bare plate','b5b2a5',.64,.02)
linen=paint('Dirty linen','7b7a6f',.95,0)
serge=paint('Coat cloth','454c4f',.95,0)
umber=paint('Waxed cloth','4f534b',.86,.02)
oxide=paint('Iron oxide','6f4535',.74,.3)
copper=paint('Coil copper','87583f',.5,.66)
smoked=paint('Smoked glass','1d3436',.12,.35)
sheen=paint('Glass sheen','4b6263',.16,.3)
olive=paint('Bell mirror','53544a',.26,.74)
ash=paint('Ash enamel','868a84',.62,.14)
# One lamp per body, in the hues of the Zone: ember, crimson, amber.
ember=paint('Ember lamp','ff4a0c',.3,0,1)
crimson=paint('Crimson lamp','ff1626',.3,0,1)
amber=paint('Amber lamp','ff8a12',.3,0,1)

def boot(m,sole,w=44,toe=172,heel=-72,high=62):
    """Origin at the ankle, 135 above the floor."""
    loft(m,[(-122,w,(toe-heel)/2,2,(toe+heel)/2),(-86,w*.98,(toe-heel)/2*.95,2,(toe+heel)/2-5),(-52,w*.86,(toe-heel)/2*.66,1,(toe+heel)/2-34),(-8,w*.74,w*.98,0,-4),(high,w*.72,w*.86,0,0)],10,0,7,.8,'Boot')
    loft(sole,[(-135,w*1.06,(toe-heel)/2*1.03,2,(toe+heel)/2),(-116,w*1.08,(toe-heel)/2*1.05,2,(toe+heel)/2)],10,0,7,.8,'Sole')

def leg(side,cloth,plate,thigh=78,shin=50,knee=None):
    on('upperleg',side)
    loft(cloth,[(52,thigh*.8,thigh*.95,-14,0),(-20,thigh,thigh*1.14,-4,0),(-190,thigh*.88,thigh,2,2),(-380,thigh*.66,thigh*.76,5,8),(-452,thigh*.62,thigh*.7,7,10)],10,2,name='Thigh')
    on('lowerleg',side)
    lathe(graphite,(-shin*.95,0,0),(1,0,0),[(0,shin*.62),(8,shin*.8),(shin*1.9-8,shin*.8),(shin*1.9,shin*.62)],10,'Knee joint')
    loft(cloth if plate is None else soot,[(-22,shin*.86,shin*.94,0,0),(-120,shin*1.02,shin*1.22,0,-12),(-260,shin*.82,shin*.92,1,-12),(-410,shin*.6,shin*.68,2,-20),(-458,shin*.62,shin*.7,3,-26)],9,name='Shin')
    if knee:
        shell(knee,[(-70,shin*.9,shin*1.12,0,8),(-14,shin*1.12,shin*1.42,0,8),(38,shin*1.02,shin*1.3,0,6),(66,shin*.6,shin*.9,0,2)],-1.1,1.1,6,12,name='Knee cap')

def standin(key):
    figure(key)
    # Pelvis and the strips of a coat that has lost its skirt.
    on('hips')
    loft(serge,[(965,74,66,0,0),(1020,122,92,0,0),(1100,128,92,0,-2),(1172,98,72,0,-2),(1205,80,60,0,-2)],12,3)
    shell(oxide,[(1118,134,98,0,-2),(1160,122,90,0,-2)],-3.1,3.1,14,10,name='Belt')
    for x,y,w in ((-104,1112,52),(96,1106,64)): block(umber,x,y,58,w,74,44,8,0,'Pouch')
    ribbon(linen,[(26,1150,96),(30,1000,128),(20,820,134),(36,650,112)],[96,112,104,70],8)
    ribbon(serge,[(-52,1140,92),(-62,960,118),(-74,800,104)],[84,92,58],8)
    ribbon(serge,[(-20,1150,-92),(-34,940,-128),(-26,720,-150),(-60,560,-168)],[170,196,168,90],9)
    ribbon(umber,[(78,1140,-84),(100,930,-118),(116,770,-134)],[88,96,52],8)
    # A bare column holds up the ribs.
    on('spine')
    if crowd:
        with core(): loft(nickel,[(1180,40,44,0,-18),(1440,42,46,0,-18)],8)
    for i in range(5):
        lathe(nickel if i%2 else graphite,(0,1196+i*48,-18),(0,1,0),[(0,36),(8,47),(30,47),(38,36)],9,'Vertebra')
    cable(soot,[(62,1190,20),(86,1290,34),(64,1430,30)],13)
    cable(oxide,[(-58,1186,30),(-88,1280,30),(-70,1440,36)],11)
    with fine(): cable(nickel,[(-40,1190,48),(-52,1300,62),(-34,1440,52)],7,4)
    on('chest')
    loft(soot,[(1392,84,58,0,-10),(1470,116,80,0,-12),(1580,138,92,0,-16),(1680,138,88,0,-22),(1738,92,62,0,-24)],12)
    for i in range(4):
        y=1424+i*62
        g=8*i-6*max(0,i-2)
        for s in (-1,1):
            lo,hi=sorted((s*.3,s*(1.9-.1*i)))
            if s<0 and i==2: hi=-.75
            shell(nickel,[(y,110+g*2,82+g,0,-10-i*3),(y+18,118+g*2,90+g,0,-10-i*3),(y+34,114+g*2,86+g,0,-10-i*3)],lo,hi,6,10,name='Rib')
    panel('Breastbone',graphite,0,1560,76,[(-20,-140),(20,-140),(34,90),(18,128),(-18,128),(-34,90)],24,6)
    # Left shoulder: a cracked plate. Right: a cloth over the joint.
    shell(ceramic,[(1640,196,112,20,-14,.62,2.5),(1716,190,116,20,-14,.5,2.62),(1764,142,92,20,-14,.4,2.74)],0,1,8,14,name='Shoulder plate')
    shell(ceramic,[(1560,184,106,20,-14,.95,1.85),(1628,196,112,20,-14,.8,2.1)],0,1,5,12,name='Broken plate')
    loft(linen,[(1688,176,112,-22,-14),(1738,152,110,-14,-10),(1786,104,92,-4,-2),(1822,80,78,0,6),(1808,62,62,0,8)],14,7,5,name='Cowl')
    shell(umber,[(1742,124,100,0,-10,1.0,5.3),(1820,112,98,0,-10,.95,5.35),(1884,122,108,0,-14,1.15,5.1)],0,1,10,12,True,'High collar')
    ribbon(umber,[(118,1716,58),(56,1600,112),(-40,1476,112),(-112,1404,56)],[36,40,40,34],10,(.7,.7,0),'Strap')
    block(umber,-2,1520,128,62,78,34,8,.7,'Strap pouch')
    # What is left of a rain cape: it covers the back and the bare arm, and makes the outline wide on one side.
    with core(): shell(linen,[(1300,292,196,-34,-40,2.75,4.85),(1420,276,184,-26,-32,2.6,5.05),(1580,236,152,-16,-20,2.5,5.2),(1700,176,118,-8,-12,2.4,5.3),(1756,118,92,-2,-8,2.4,5.4)],0,1,9,12,True,'Rain cape')
    for a,l,w in ((2.9,210,120),(3.5,130,150),(4.1,250,130),(4.7,110,110)):
        s,c=sin(a),cos(a)
        ribbon(serge if l<200 else linen,[(-34+284*s,1330,-40+190*c),(-36+298*s,1310-l*.5,-44+202*c),(-38+300*s,1300-l,-50+206*c)],[w,w*.85,w*.3],9,(c,0,-s),'Tatter')
    ribbon(linen,[(-118,1752,72),(-134,1640,112),(-116,1500,116),(-136,1370,100)],[84,82,72,40],8)
    block(oxide,64,1600,-124,112,168,54,12,0,'Battery')
    with fine():
        ribs(soot,34,1600,-154,12,118,8,4,20)
        for x in (36,90): pin(nickel,x,1692,-124,11,26,'y',7)
    cable(soot,[(64,1690,-124),(70,1800,-150),(30,1870,-104)],10)
    # Neck: more cable than column.
    on('head')
    with core(): pin(graphite,0,1816,-6,30,110,'y',9)
    for i,(a,m,r) in enumerate(((-1.0,oxide,9),(-.3,soot,12),(.6,nickel,8))):
        s,c=sin(a),cos(a)
        cable(m,[(62*s,1772,54*c+4),(48*s,1826,44*c+8),(60*s,1886,58*c+2)],r,5)
    loft(soot,[(1866,46,56,0,12),(1920,78,96,0,4),(2020,93,112,0,-4),(2106,86,104,0,-10),(2152,52,66,0,-14)],10,name='Skull')
    # The face is one mask in three slices that no longer line up.
    shell(ceramic,[(1862,42,112,-10,16),(1886,62,126,-10,12),(1940,86,130,-10,6),(1996,97,130,-10,0)],-1.25,1.25,8,14,name='Jaw slice')
    shell(ceramic,[(2012,104,134,26,0,-1.25,.02),(2064,104,132,26,0,-1.3,-.02)],0,1,5,14,name='Eye slice')
    shell(ceramic,[(2080,100,132,-22,-4),(2128,88,118,-22,-8),(2167,56,82,-22,-14)],-1.3,1.3,8,14,name='Brow slice')
    lathe(nickel,(56,2038,92),(.3,.02,1),[(0,42),(26,42),(34,36)],12,'Lens rim')
    lathe(smoked,(56,2038,92),(.3,.02,1),[(20,33),(31,30),(38,17)],10,'Lens')
    block(graphite,-42,2040,118,72,38,62,6,0,'Eye housing')
    block(ember,-42,2041,146,54,22,24,0,0,'Eye')
    with fine():
        for i in range(5): block(skullbone,-34+i*14,1902,121-abs(i-2)*4,11,22,12,2,0,'Tooth')
        for x,y in ((-70,1970),(64,1962)): pin(nickel,x,y,96,7,10,'z',6)
    lathe(graphite,(84,2010,-24),(1,.1,-.15),[(0,34),(14,52),(20,48)],12,'Ear dish')
    cable(oxide,[(20,2150,-20),(40,2166,-92),(24,2060,-140),(20,1880,-88)],8,4)
    with fine(): cable(nickel,[(-26,2150,-20),(-54,2130,-104),(-40,2000,-124),(-30,1880,-80)],6,4)
    # Left arm wrapped, right arm bare machine.
    for side in (1,-1):
        on('upperarm',side)
        lathe(graphite,(-46,0,0),(1,0,0),[(0,34),(12,48),(62,48),(76,34)],10,'Shoulder joint')
        if side>0:
            loft(serge,[(28,46,50,2,0),(-60,52,56,0,0),(-190,43,47,0,-4),(-262,48,52,0,-6),(-268,34,38,0,-6)],9,4,5,name='Sleeve')
            pin(nickel,0,-296,-8,24,74,'y',8)
        else:
            rod(nickel,(0,0,0),(0,-318,-10),26,22,8)
            loft(oxide,[(-52,36,40,0,0),(-72,42,46,0,0),(-206,38,42,0,-4),(-226,30,34,0,-5)],8,name='Cylinder')
            cable(soot,[(30,-30,-34),(48,-170,-46),(20,-310,-38)],9,4)
        on('lowerarm',side)
        pin(graphite,0,0,0,33,74,'x',10)
        if side>0:
            loft(umber,[(-16,34,36,0,0),(-90,42,45,0,0),(-210,33,35,0,0),(-296,26,30,0,0)],9)
            for i in range(5):
                y=-44-i*50
                k=43-i*2.6
                loft(linen,[(y-24,k,k+3,2*(-1)**i,0),(y+20,k+3,k+6,-2*(-1)**i,0)],8,1.5,3,name='Wrap')
            ribbon(linen,[(30,-250,-14),(46,-330,-30),(30,-420,-44)],[34,30,14],6,(0,0,1))
        else:
            rod(nickel,(12,0,8),(8,-290,6),17,15,6)
            rod(graphite,(-16,-10,-12),(-10,-290,-6),21,16,7)
            shell(ceramic,[(-232,44,46,2,0),(-120,54,54,2,0),(-44,48,50,2,0)],.4,2.7,6,11,name='Forearm plate')
        pin(graphite,0,-300,0,27,26,'y',8)
        block(soot,-2,-342,0,30,72,76,8,0,'Palm')
        fingers(graphite,-374)
    for side in (1,-1):
        leg(side,serge,None if side>0 else 1,70,46,ceramic if side<0 else None)
        if side>0:
            for i in range(4):
                y=-112-i*72
                k=52-i*5
                loft(linen,[(y-30,k,k+7,0,-12-i*2),(y+26,k+2,k+9,0,-11-i*2)],8,1.5,3,name='Wrap')
        else:
            rod(nickel,(30,-60,-40),(20,-420,-52),9,9,6)
            shell(oxide,[(-392,40,48,0,-14),(-240,54,62,0,-6),(-110,56,66,0,-4)],-1,1,5,11,name='Greave')
        on('foot',side)
        boot(umber if side>0 else soot,soot,41)

def runner(key):
    figure(key)
    on('hips')
    loft(soot,[(975,62,58,0,0),(1030,106,78,0,0),(1096,108,76,0,-4),(1190,74,56,0,-6)],11)
    for s in (-1,1):
        panel('Hip fin',graphite,s*112,1064,-10,[(-10,-104),(16,-84),(26,40),(4,86),(-18,40)],112,10,s*.12)
    shell(nickel,[(1120,112,82,0,-4),(1146,104,78,0,-4)],-1.1,1.1,7,8,name='Belt')
    # Two torn tails trail behind and make the outline long.
    ribbon(linen,[(-44,1140,-78),(-64,1060,-250),(-92,930,-430),(-84,840,-640)],[104,124,104,22],9)
    ribbon(serge,[(48,1130,-76),(74,1010,-210),(96,860,-350),(128,770,-500)],[80,92,72,18],9)
    on('spine')
    loft(soot,[(1180,66,52,0,-6),(1290,62,50,0,-4),(1440,88,64,0,-8)],10)
    for i in range(4):
        shell(graphite,[(1204+i*54,76+i*4,62+i*3,0,-6),(1244+i*54,80+i*4,66+i*3,0,-6)],-1.35,1.35,7,9,name='Lamella')
        panel('Spine scale',nickel,0,1226+i*54,-66,[(-15,-24),(15,-24),(9,26),(-9,26)],30,5)
    on('chest')
    loft(soot,[(1400,84,62,0,-8),(1520,122,86,0,-10),(1650,132,84,0,-22),(1734,82,58,0,-26)],12)
    # A keel in front, like a bird.
    for s in (-1,1):
        v=[(0,1430,86),(0,1560,128),(0,1676,92),(s*118,1690,38),(s*132,1580,44),(s*86,1450,46)]
        inner=[(x*.94,y,z-22) for x,y,z in v]
        n=len(v)
        part('Keel',graphite,(0,0,0),v+inner,[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(j,j+n,(j+1)%n+n,(j+1)%n) for j in range(n)])
    panel('Keel line',nickel,0,1560,126,[(-7,-110),(7,-110),(10,40),(0,104),(-10,40)],16,3)
    # Claws of armour close over the left half of the chest and run up to the shoulder.
    for i,m in enumerate((nickel,graphite,ash)):
        y=1474+i*66
        ribbon(m,[(-22-i*6,y-34,118+i*4),(48,y-6,122),(116+i*7,y+34,72),(168+i*18,y+86,-8)],[14,44,62,16],13,(0,1,.12),'Chest claw')
    ribbon(oxide,[(-118,1700,40),(-60,1600,104),(-34,1470,112),(-30,1410,92)],[26,34,28,14],8,(1,0,0),'Strap')
    # Back: two long blades of a cooler, laid down by the wind.
    for i,(x,l) in enumerate(((-52,270),(0,330),(52,230))):
        ribbon(nickel if i==1 else graphite,[(x,1700,-84),(x*1.2,1680,-84-l*.5),(x*1.35,1610,-84-l)],[66,58,16],16,(0,1,0),'Fin')
    # One shoulder only: three feathers of armour, swept out and back.
    for i in range(3):
        k=i*34
        ribbon((ash,graphite,nickel)[i],[(206,1752-k,10),(296+k*.7,1786-k*1.3,-84),(372+k*.5,1784-k*1.9,-232),(392+k*.4,1770-k*2.3,-330+k)],[86,92,62,8],13,(0,.8,.6),'Feather')
    shell(oxide,[(1640,212,104,14,-16),(1716,214,108,14,-18),(1768,158,84,14,-18)],.45,2.6,8,14,True,'Shoulder plate')
    loft(linen,[(1712,112,86,0,-18),(1766,90,78,0,-8),(1802,66,62,0,2),(1786,48,48,0,4)],12,5,5,name='Collar')
    ribbon(linen,[(-52,1770,-70),(-84,1752,-210),(-124,1690,-390),(-104,1650,-560)],[84,104,84,14],9,(1,.3,0))
    on('head')
    with core(): pin(soot,0,1812,-4,34,110,'y',9)
    with fine():
        for s in (-1,1): cable(nickel,[(s*36,1770,-40),(s*50,1830,-52),(s*40,1890,-66)],8,4)
    # A helmet like a seed: visor in front, everything else streams back.
    loft(soot,[(1858,40,60,0,18),(1920,72,104,0,2),(2020,86,122,0,-10),(2104,74,112,0,-24),(2150,40,72,0,-36)],11,name='Skull')
    shell(ash,[(2058,94,140,0,-10),(2110,84,130,0,-20),(2152,54,94,0,-34),(2172,18,48,0,-52)],-1.9,1.9,12,14,name='Crown')
    shell(graphite,[(1856,38,88,0,18),(1892,60,106,0,14),(1956,82,122,0,4)],-1.5,1.5,9,12,name='Jaw')
    shell(smoked,[(1950,84,128,0,2),(2004,92,134,0,-4),(2062,88,130,0,-10)],-1.55,1.55,11,10,name='Visor')
    shell(crimson,[(2004,112,156,0,-4),(2026,110,154,0,-5)],-.6,1,8,28,True,'Slit')
    for s,m in ((-1,ash),(1,oxide)):
        ribbon(m,[(s*88,2050,30),(s*100,2078,-110),(s*80,2112,-250),(s*46,2130,-392 if s>0 else -300)],[60,70,50,8],13,(0,1,.25),'Swept blade')
    shell(sheen,[(2010,95,137,0,-4),(2046,92,134,0,-8)],.35,1.2,4,8,name='Visor sheen')
    # A torn crest on the left temple only, seen from the front as three prongs.
    for i,(y,out,m) in enumerate(((1968,152,graphite),(2030,176,ash),(2088,158,graphite))):
        ribbon(m,[(74,y,62),(104,y+14,20),(out,y+48+i*10,-66)],[40,42,7],11,(0,1,.2),'Prong')
    for side in (1,-1):
        on('upperarm',side)
        lathe(graphite,(-40,0,0),(1,0,0),[(0,30),(10,42),(52,42),(64,30)],10,'Shoulder joint')
        loft(soot,[(14,40,44,0,0),(-90,42,48,0,0),(-220,32,37,0,-6),(-312,30,33,0,-10)],9)
        if side<0: shell(graphite,[(-190,42,48,0,-4),(-60,54,60,0,0),(30,52,56,0,0),(58,28,34,0,0)],-.4,2.7,7,11,name='Upper arm plate')
        else: ribbon(linen,[(38,-150,-20),(40,-190,20),(38,-226,-18)],[30,30,26],6,(0,1,0))
        on('lowerarm',side)
        pin(nickel,0,0,0,27,70,'x',9)
        loft(soot,[(-12,31,34,0,0),(-100,37,42,0,0),(-296,23,26,0,0)],8)
        shell(graphite,[(-276,33,36,0,0),(-120,48,52,0,0),(-30,42,46,0,0)],.2,2.9,6,10,name='Cuff')
        if side<0:
            # The right arm carries a folded blade past the elbow.
            ribbon(nickel,[(52,-316,-8),(62,-120,-30),(60,70,-78),(40,230,-150)],[26,58,64,8],11,(0,.25,1),'Folded blade')
            ribbon(oxide,[(46,-260,-6),(54,-110,-24),(52,20,-56)],[34,46,40],18,(0,.25,1),'Blade bed')
        block(soot,-2,-338,0,26,68,68,8,0,'Palm')
        fingers(graphite,-368,length=118,w=18)
    for side in (1,-1):
        on('upperleg',side)
        loft(soot,[(44,58,66,-12,0),(-30,70,84,-4,-2),(-220,58,70,2,2),(-400,40,48,5,8),(-462,38,44,7,10)],10,name='Thigh')
        shell(graphite,[(-330,50,62,4,6),(-190,66,82,3,2),(-60,78,94,0,0),(10,70,84,-2,0)],-.7,1.9,7,11,name='Thigh plate')
        if side>0: shell(ash,[(-236,68,84,3,4),(-130,82,98,1,2),(-34,88,104,-2,0),(24,72,86,-4,0)],.05,1.7,6,12,name='Second plate')
        else: ribbon(linen,[(46,-150,56),(74,-176,0),(44,-204,-56)],[34,34,30],7,(0,1,0))
        on('lowerleg',side)
        lathe(nickel,(-40,0,0),(1,0,0),[(0,24),(8,34),(72,34),(80,24)],10,'Knee joint')
        ribbon(graphite,[(0,-40,54),(0,26,66),(0,84,40)],[52,60,18],14,(1,0,0),'Knee spur')
        # The calf is a strut and a blade: the shin looks a third longer.
        rod(soot,(0,-10,6),(3,-452,-26),25,18,8)
        shell(ash,[(-420,30,40,2,-16),(-240,46,58,0,-2),(-70,48,62,0,4),(-20,38,48,0,6)],-1.25,1.25,7,11,name='Shin plate')
        ribbon(nickel if side>0 else oxide,[(0,-60,-40),(1,-180,-96),(2,-330,-92),(3,-440,-52)],[34,42,30,14],12,(0,.3,1),'Calf blade')
        with fine(): rod(nickel,(0,-90,-24),(2,-420,-40),8,8,6)
        on('foot',side)
        # A sprung blade foot: toe on the floor, heel spur in the air.
        ribbon(graphite,[(0,24,-24),(1,-40,14),(2,-104,84),(2,-122,176)],[52,58,62,36],24,(1,0,0),'Foot blade')
        ribbon(soot,[(1,-60,30),(2,-124,86),(2,-129,178)],[46,66,40],12,(1,0,0),'Pad')
        ribbon(nickel,[(0,10,-30),(0,-60,-84),(0,-126,-104)],[36,30,16],14,(1,0,0),'Heel spur')
        pin(nickel,0,0,-6,22,66,'x',8)

def enforcer(key):
    figure(key)
    on('hips')
    loft(umber,[(955,92,88,0,0),(1020,156,122,0,0),(1110,166,126,0,0),(1210,140,104,0,0)],13,4)
    shell(oxide,[(1116,176,134,0,0),(1176,166,126,0,0)],-3.1,3.1,15,14,name='Belt')
    with fine():
        block(nickel,0,1146,136,76,58,22,7,0,'Buckle')
    for s in (-1,1):
        shell(graphite,[(890,190,128,0,-4,s*1.57-.62,s*1.57+.62),(1010,196,136,0,-4,s*1.57-.7,s*1.57+.7),(1100,182,136,0,-4,s*1.57-.7,s*1.57+.7)],0,1,5,15,name='Tasset')
    block(umber,-120,1050,130,88,104,62,12,.05,'Satchel')
    panel('Apron',graphite,14,1010,140,[(-62,-120),(52,-138),(74,96),(-76,96)],16,5)
    on('spine')
    loft(umber,[(1190,136,102,0,0),(1300,144,110,0,2),(1440,166,122,0,0)],13,4)
    with fine():
        for i in range(3): shell(graphite,[(1214+i*66,146+i*9,114+i*6,0,2),(1262+i*66,150+i*9,118+i*6,0,2)],-1.2,1.2,8,12,name='Belly plate')
    on('chest')
    loft(umber,[(1400,160,118,0,-2),(1520,200,138,0,-6),(1660,210,138,0,-16),(1752,150,104,0,-22)],14,3)
    shell(graphite,[(1450,176,140,0,4),(1540,206,162,0,4),(1660,212,158,0,-4),(1716,176,132,0,-10)],-1,.42,8,18,name='Breastplate')
    shell(oxide,[(1462,176,138,0,4),(1550,206,158,0,4),(1650,208,154,0,-4)],.5,1.15,4,16,name='Side plate')
    with fine():
        for y in (1500,1560,1620): block(soot,-84,y,162,86,9,8,0,.02,'Vent')
        for x,y in ((-150,1660),(-30,1682),(30,1500)): pin(nickel,x,y,148,8,16,'z',6)
    # The pack: a frame, a ball tank, a flat tank and a stack of filters.
    block(graphite,0,1590,-192,400,430,120,22,0,'Pack frame')
    lathe(linen,(-190,1352,-226),(1,0,0),[(0,40),(10,58),(370,58),(380,40)],10,'Bedroll')
    with fine():
        lathe(umber,(-120,1352,-226),(1,0,0),[(0,62),(26,62)],10,'Roll strap')
    with fine():
        block(soot,-92,1530,-272,170,250,80,14,0,'Filter box')
    with fine(): ribs(nickel,-146,1530,-314,14,190,10,6,22)
    lathe(oxide,(112,1450,-292),(0,1,0),[(-10,34),(12,76),(40,86),(360,86),(392,74),(416,30)],14,'Tank')
    with fine():
        lathe(nickel,(112,1620,-292),(0,1,0),[(0,92),(24,92)],14,'Strap')
    lathe(umber,(-104,1812,-252),(-.35,.85,-.3),[(-128,40),(-102,92),(-42,136),(24,138),(80,110),(118,56)],10,'Ball tank')
    with fine():
        lathe(nickel,(-104,1812,-252),(-.35,.85,-.3),[(-18,144),(10,144)],10,'Ball strap')
    with fine():
        lathe(graphite,(-104,1812,-252),(-.35,.85,-.3),[(104,60),(140,56),(148,36)],8,'Valve')
    cable(soot,[(-60,1800,-300),(20,1960,-290),(100,1930,-292),(112,1850,-292)],17)
    cable(soot,[(150,1700,-250),(226,1640,-160),(206,1500,60),(130,1430,130)],16)
    with fine():
        rod(graphite,(150,1720,-230),(170,2020,-250),6,3,5)
    # One pauldron, three leaves.
    for i in range(3):
        k=i*62
        shell((ceramic,graphite,graphite)[i],[(1650-k,322-i*10,176-i*6,34,-10,.45,2.68),(1764-k,316-i*8,190-i*6,34,-10,.36,2.78),(1852-k*1.05,232+i*14,152,34,-10,.36,2.78)],0,1,9,18,True,'Pauldron')
    shell(oxide,[(1848,238,158,34,-10,.45,2.65),(1884,176,122,34,-10,.45,2.65)],0,1,8,14,name='Pauldron rim')
    loft(graphite,[(1730,150,118,0,-10),(1786,136,124,0,0),(1826,118,116,0,6),(1816,96,96,0,8)],14,name='Collar ring')
    shell(graphite,[(1760,166,140,0,-6,.2,6.0),(1856,148,142,0,4,.24,5.96),(1940,156,150,0,2,.62,5.66)],0,1,12,18,True,'High collar')
    with fine():
        shell(oxide,[(1926,164,152,0,0,1.9,3.4),(1950,164,152,0,0,1.95,3.35)],0,1,5,14,name='Collar edge')
    with fine():
        ribbon(umber,[(-150,1716,96),(-96,1640,158),(-60,1520,172),(-52,1420,148)],[44,46,46,40],10,(1,0,0),'Webbing')
    with fine():
        for y in (1580,1486): block(umber,-66,y,180,74,72,36,8,.04,'Webbing pouch')
    on('head')
    # No face: a short tank of smoked glass under a cap.
    with core(): loft(soot,[(1800,74,74,0,4),(1862,84,84,0,4)],12)
    lathe(smoked,(0,1862,6),(0,1,0),[(0,88),(10,96),(196,96),(210,88)],12,'Glass')
    with fine():
        for a in (-.85,-.55,.95): shell(sheen,[(1880,98,98,0,6),(2056,98,98,0,6)],a-.07,a+.07,2,6,name='Sheen')
    with fine():
        lathe(nickel,(0,1856,6),(0,1,0),[(0,96),(6,104),(24,104),(28,98)],16,'Lower ring')
    lathe(graphite,(0,2056,6),(0,1,0),[(0,100),(8,110),(44,110),(66,96),(100,82),(112,40)],14,'Cap')
    for a in (-1.7,.35,2.3): rod(nickel,(101*sin(a),1880,6+101*cos(a)),(101*sin(a),2064,6+101*cos(a)),8,8,6)
    block(graphite,-126,1980,10,44,82,56,8,0,'Side box')
    with fine():
        block(nickel,-128,1984,41,18,44,8,0,0,'Gauge')
    shell(amber,[(1960,122,122,0,6),(1984,120,120,0,6)],-.66,.54,6,26,True,'Slit')
    with fine():
        for a in range(6): pin(nickel,98*cos(a*pi/3),2094,6+98*sin(a*pi/3),9,18,'y',6)
    for side in (1,-1):
        on('upperarm',side)
        lathe(graphite,(-60,0,0),(1,0,0),[(0,50),(14,70),(84,70),(98,50)],11,'Shoulder joint')
        loft(umber,[(40,76,80,0,0),(-60,84,90,0,0),(-210,68,74,0,-4),(-300,62,68,0,-6)],11,4,5,name='Sleeve')
        if side<0:
            shell(oxide,[(-120,92,98,0,0),(10,102,108,0,0),(66,76,82,0,0)],.1,2.9,7,14,name='Small shoulder')
        on('lowerarm',side)
        pin(graphite,0,0,0,52,112,'x',10)
        loft(soot,[(-10,54,58,0,0),(-110,66,70,0,0),(-300,46,50,0,0)],10)
        if side>0:
            # The left arm is the shield arm: a slab along the forearm.
            shell(graphite,[(-296,76,92,8,0),(-140,90,112,8,0),(30,82,104,8,0)],.35,2.8,7,16,True,'Slab')
            shell(oxide,[(-110,96,118,10,0),(-30,94,112,10,0)],.75,2.4,5,14,name='Slab band')
        else:
            loft(graphite,[(-296,64,66,0,0),(-280,72,74,0,0),(-170,76,78,0,0),(-150,66,70,0,0)],10,name='Gauntlet')
        block(soot,-2,-348,0,48,88,98,12,0,'Palm')
        fingers(graphite,-386,length=96,w=27)
    for side in (1,-1):
        leg(side,umber,1,102,68,graphite)
        on('upperleg',side)
        shell(oxide if side<0 else graphite,[(-330,82,92,4,6),(-180,100,114,2,4),(-60,110,124,0,2)],-.7,1.7,6,14,name='Thigh plate')
        on('lowerleg',side)
        shell(graphite,[(-420,70,82,2,-12),(-250,84,98,0,-6),(-100,82,96,0,0)],-1.6,1.6,9,15,name='Greave')
        shell(graphite if side>0 else oxide,[(-360,74,94,1,-6),(-220,86,110,0,-2),(-120,82,104,0,0)],-.55,.55,4,14,name='Greave face')
        on('foot',side)
        boot(soot,graphite,66,186,-92,70)
        shell(nickel,[(-122,70,142,2,46),(-92,68,136,2,42),(-66,56,104,2,34)],-.8,.8,6,12,name='Toe cap')

def heretic(key):
    figure(key)
    # A long split coat of waxed cloth: the only broad base among the slim ones.
    on('hips')
    loft(serge,[(960,78,72,0,0),(1030,118,94,0,0),(1110,120,92,0,-2),(1200,86,66,0,-4)],12,3)
    shell(copper,[(1130,122,96,0,-2),(1156,116,92,0,-2)],-3.1,3.1,14,9,name='Belt')
    for j,(a,l,w,m) in enumerate(((.55,560,120,serge),(1.15,640,150,serge),(1.8,600,160,umber),(2.5,700,170,serge),(3.2,760,180,serge),(3.9,690,170,umber),(4.55,610,150,serge),(5.15,430,120,serge))):
        s,c=sin(a),cos(a)
        ribbon(m,[(104*s,1130,82*c),(150*s,1130-l*.35,128*c-6),(196*s,1130-l*.72,176*c-14),(224*s,1130-l,212*c-22)],[w*.62,w*.9,w,w*.72],9,(c,0,-s),'Coat')
    on('spine')
    loft(soot,[(1186,76,58,0,-6),(1300,70,54,0,-4),(1440,92,66,0,-8)],10)
    for i in range(4): lathe(nickel,(0,1206+i*56,-64),(0,.98,-.1),[(0,22),(8,30),(26,30),(34,22)],8,'Vertebra')
    for x in (-40,0,40): cable(copper if x else soot,[(x,1190,54),(x*1.5,1300,64),(x*1.2,1430,66)],9,4)
    on('chest')
    loft(skullbone,[(1404,90,66,0,-8),(1500,128,88,0,-10),(1610,150,94,0,-18),(1700,140,82,0,-26),(1750,84,56,0,-26)],13,name='Bare chest')
    # Seams and sockets in the bare plate.
    panel('Seam',soot,0,1580,78,[(-5,-150),(5,-150),(8,120),(-8,120)],14,0)
    with fine():
        for x,y in ((-74,1640),(70,1652),(-88,1540),(84,1530),(-40,1470),(44,1480)): pin(nickel,x,y,68-abs(x)*.12,9,20,'z',7)
    shell(umber,[(1440,132,92,0,-10,1.2,5.05),(1600,164,106,0,-16,1.1,5.2),(1716,160,100,0,-24,.9,5.4),(1772,108,78,0,-20,.8,5.5)],0,1,12,14,True,'Coat back')
    shell(umber,[(1752,116,88,0,-20,1.0,5.3),(1840,118,96,0,-22,1.05,5.25),(1904,136,112,0,-28,1.3,5.0)],0,1,10,12,True,'High collar')
    for s in (-1,1): cable(soot,[(s*40,1880,112),(s*104,1800,122),(s*138,1690,64),(s*120,1600,-96)],15 if s<0 else 12)
    # Three insulators grow from the shoulder blades, no two alike.
    for x,y,ax,length,r in ((-104,1690,(-.62,.72,-.42),330,62),(84,1720,(.4,.86,-.46),410,70),(150,1600,(.86,.32,-.44),230,50)):
        d=Vector(ax).normalized()
        o=Vector((x,y,-92))
        lathe(graphite,o-d*40,d,[(0,r*.8),(52,r*.92),(64,r*.7)],10,'Socket')
        count=int(length/62)
        profile=[(16,r*.5)]
        for i in range(count):
            h=30+i*54
            k=1-.06*i
            profile+=[(h,r*.52*k),(h+14,r*k),(h+27,r*k)]
        lathe(ceramic if r>55 else oxide,o,d,profile,10,'Insulator')
        top=o+d*(30+count*54)
        lathe(copper,top-d*6,d,[(0,r*.36),(30,r*.36),(38,r*.6),(66,r*.6),(80,r*.24)],9,'Terminal')
        cable(copper if r<65 else soot,[tuple(top+d*40),tuple(top+d*20+Vector((-x*.35,60,30))),(x*.25,1900,-120),(x*.2,1920,-70)],10)
    on('head')
    with core(): pin(soot,0,1812,-6,32,112,'y',9)
    for a,m in ((-.5,copper),(.5,soot)):
        cable(m,[(66*sin(a),1764,54*cos(a)),(52*sin(a),1826,46*cos(a)+6),(60*sin(a),1890,60*cos(a))],10)
    # Bare plate, no mask: cranium, cheekbones, a dark jaw.
    loft(skullbone,[(1960,62,84,0,8),(1992,84,112,0,0),(2060,95,124,0,-8),(2126,84,110,0,-16),(2166,46,66,0,-22)],13,name='Cranium')
    loft(soot,[(1862,40,58,0,34),(1900,60,88,0,20),(1972,70,96,0,8)],10,name='Jaw')
    for s in (-1,1):
        shell(skullbone,[(1930,72,112,0,6,s*.62-.22,s*.62+.26),(1966,86,122,0,2,s*.72-.34,s*.72+.4),(1996,90,124,0,0,s*.8-.2,s*.8+.4)],0,1,4,14,name='Cheek')
        if s<0: lathe(soot,(-38,2016,92),(-.18,0,1),[(0,28),(28,28),(30,20)],9,'Orbit')
        else: lathe(graphite,(38,2017,70),(.08,0,1),[(0,36),(62,33),(70,24)],9,'Eye housing')
    shell(skullbone,[(1864,40,96,0,18),(1890,52,106,0,14)],-.9,.9,6,14,name='Chin')
    with fine():
        for i in range(6): block(skullbone,-30+i*12,1912,112-abs(i-2.5)*4,9,24,12,2,0,'Tooth')
    pin(ember,43,2018,141,23,22,'z',9)
    panel('Nose',soot,0,1974,116,[(-13,-14),(13,-14),(0,22)],14,0)
    shell(graphite,[(2060,101,130,0,-8,.9,2.3),(2112,94,122,0,-14,.8,2.4)],0,1,5,9,name='Skull band')
    with fine():
        for x,y,z in ((-40,2130,60),(30,2146,40),(-70,2080,50)): pin(nickel,x,y,z,9,14,'y',6)
    for side in (1,-1):
        on('upperarm',side)
        lathe(graphite,(-42,0,0),(1,0,0),[(0,30),(10,44),(56,44),(68,30)],10,'Shoulder joint')
        if side>0: loft(umber,[(34,54,60,0,0),(-80,52,58,0,0),(-240,50,56,0,-4),(-318,58,64,0,-8),(-322,42,48,0,-8)],10,4,5,name='Sleeve')
        else:
            loft(skullbone,[(10,40,44,0,0),(-70,46,50,0,0),(-210,36,40,0,-6),(-300,28,32,0,-10)],10)
            cable(copper,[(34,20,-30),(56,-120,-34),(36,-280,-34)],9)
        on('lowerarm',side)
        pin(graphite,0,0,0,29,68,'x',9)
        if side>0: loft(umber,[(14,46,50,0,0),(-120,56,66,0,-6),(-250,72,92,0,-16),(-256,56,76,0,-16)],10,5,5,name='Wide sleeve')
        else:
            loft(skullbone,[(-14,30,33,0,0),(-90,37,41,0,0),(-296,22,25,0,0)],9)
            for i in range(4): loft(copper,[(-120-i*34,40-i*3,43-i*3,0,0),(-104-i*34,41-i*3,44-i*3,0,0)],9,name='Winding')
        loft(soot,[(-220,28,31,0,0),(-306,24,27,0,0)],7)
        block(soot,-2,-338,0,24,70,68,7,0,'Palm')
        fingers(skullbone if side<0 else graphite,-368,length=138,w=16)
    for side in (1,-1):
        leg(side,soot,1,64,44,None)
        on('lowerleg',side)
        for i in range(2): loft(linen,[(-150-i*150,50-i*6,56-i*6,0,-12),(-100-i*150,52-i*6,58-i*6,0,-12)],8,2,3,name='Wrap')
        on('foot',side)
        boot(soot,umber,40,160,-66,50)

def drone(key):
    """A mirrored bell on the hover. Millimetres of the world, the floor at 0."""
    figure(key,True)
    lathe(smoked,(0,1330,0),(0,1,0),[(-60,238),(-30,292),(40,326),(130,334),(172,326)],20,'Glass')
    lathe(olive,(0,1330,0),(0,1,0),[(166,332),(178,336),(240,300),(312,236),(368,142),(392,52)],20,'Bell')
    lathe(nickel,(0,1330,0),(0,1,0),[(160,332),(168,342),(180,340),(186,330)],20,'Upper hoop')
    lathe(graphite,(0,1330,0),(0,1,0),[(-96,180),(-78,262),(-50,300),(-26,306),(-10,298)],20,'Skirt')
    lathe(nickel,(0,1330,0),(0,1,0),[(-6,326),(4,342),(20,344),(30,334)],20,'Hoop')
    lathe(copper,(0,1330,0),(0,1,0),[(372,64),(384,78),(404,74),(424,34),(470,14)],10,'Finial')
    for j,a in enumerate((.3,1.35,2.6,3.7,5.2)):
        s,c=sin(a),cos(a)
        ribbon(nickel,[(338*s,1420,338*c),(312*s,1550,312*c),(244*s,1644,244*c),(142*s,1704,142*c)],[20,18,15,10],14,(c,0,-s),'Rib')
    for a in (-.75,-.5,1.9,3.1): shell(sheen,[(1380,334,334,0,0),(1494,338,338,0,0)],a-.05,a+.05,2,5,name='Sheen')
    shell(oxide,[(1522,322,322,0,0),(1592,276,276,0,0),(1660,204,204,0,0)],1.4,2.55,6,8,name='Weathered petal')
    # What hangs inside: a nozzle with one eye, off the axis.
    lathe(soot,(0,1240,0),(0,-1,0),[(0,168),(40,150),(92,96),(150,84),(176,60)],12,'Core')
    lathe(nickel,(34,1150,66),(.12,-.35,1),[(0,62),(34,68),(48,58)],12,'Eye ring')
    lathe(soot,(34,1150,66),(.12,-.35,1),[(34,52),(50,50)],10,'Eye well')
    lathe(crimson,(34,1150,66),(.12,-.35,1),[(44,38),(62,27)],10,'Eye')
    cable(copper,[(-120,1238,60),(-150,1130,90),(-70,1080,40),(-40,1130,0)],11)
    cable(soot,[(110,1240,-80),(150,1120,-90),(60,1060,-30),(20,1110,0)],14)
    with fine():
        for j in range(10): pin(nickel,306*sin(j*.628+.2),1292,306*cos(j*.628+.2),9,14,'y',6)
    for j,(a,l,m) in enumerate(((.5,740,graphite),(1.7,620,graphite),(2.75,800,oxide),(3.95,640,graphite),(5.2,760,graphite))):
        on_node(f'leg{j+1}',(214*sin(a),1246,214*cos(a)),a,dict(type='swing',axis=[1,0,0],speed=round(1.3+.17*j,2),amplitude=.13))
        lathe(nickel,(-26,0,0),(1,0,0),[(0,22),(6,30),(46,30),(52,22)],9,'Hinge')
        ribbon(m,[(0,0,0),(0,-l*.3,72),(0,-l*.5,84)],[50,40,30],20,(1,0,0),'Upper leg')
        pin(nickel,0,-l*.5,84,17,44,'x',8)
        ribbon(m,[(0,-l*.5,84),(0,-l*.78,58),(0,-l,16)],[32,30,5],15,(1,0,0),'Lower leg')
        with fine(): cable(copper if j%2 else soot,[(16,-10,18),(18,-l*.28,100),(12,-l*.5,104)],7,4)

publish(dict(noir_standin=standin,noir_runner=runner,noir_enforcer=enforcer,noir_heretic=heretic,noir_drone=drone))
