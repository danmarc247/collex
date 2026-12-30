"""Sector II: what the sodium foundry has made of its crew. Run blender -b -t 2 -P scripts/blender/figures_sector2.py, then
node scripts/forge-figures.mjs foundry_hand. The arc drone is in figures_drones.py.
The smelter, the brute and the hound are in figures_slag.py. README.md explains the bench.

Burnt iron and slag, nearly black. Heat shows as scale on the metal and as one narrow seam in the head.
The floors are brown and amber: the upper sides are cold ash steel, so that a figure stands out from above.
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())
exec(Path(__file__).with_name('figures_limbs.py').read_text())
exec(Path(__file__).with_name('figures_edge.py').read_text())

# Every colour is a value of the Zone palettes of Sector II (zonePalettes.ts), or the same hue lighter or darker: the iron is the metal
# of the forge, dark. One seam per body.
iron=paint('Burnt iron','2c2e31',.58,.5)
soot=paint('Rubber','1d1a18',.86,.02)
ash=paint('Ash steel','4f5357',.6,.4)
steel=paint('Bare edge','9aa2aa',.36,.85)
slag=paint('Slag crust','3a322b',.95,.05)
scale=paint('Heat scale','5e3c2b',.72,.35)
hide=paint('Burnt hide','30271d',.9,.0)
char=paint('Charred cloth','332c2a',.97,0)
sodium=paint('Sodium seam','d69a50',.3,0,1)

def hand(key):
    """The cutter: a welded cowl, a wedge for a face with one seam, and a hooked torch where the right hand was."""
    figure(key)
    carcass(soot,iron,hide,1,1,4)
    on('hips')
    with fine(): shell(iron,[(1090,122,96,0,-4),(1158,104,84,0,-6)],-3.1,3.1,9,14,name='Belt')
    rags(char,[(1.35,420,120,None),(2.3,560,150,hide),(3.2,640,170,None),(4.4,520,140,None)])
    with fine(): rags(char,[(.5,300,96,hide),(5.0,350,110,hide),(5.8,240,80,None)])
    on('chest')
    # Two broken halves of a breastplate, bolted over the ribs.
    shard(ash,[(6,1742,66),(150,1764,24),(196,1650,30),(120,1520,84),(20,1470,98)],18,'Breastplate')
    shard(iron,[(-10,1700,84),(-34,1560,104),(-120,1500,80),(-190,1610,34),(-140,1740,34)],18,'Breastplate')
    blade(steel,[(20,1478,112),(8,1600,100),(4,1736,80)],[8,18,6],10)
    # The heavy left shoulder, three roofs deep. The right one is a torn stump of plate.
    with core():
        for i,(m,up,l,w) in enumerate(((ash,.34,430,260),(iron,-.12,440,280),(iron,-.62,400,250))): fragment(m,(70+i*26,1850-i*36,-10),(1,up,-.12),l,w,30,(-up,1,.75-i*.1),i,steel)
    with core(): pauldron(-1,(iron,),120,1846,170,150,140,edge=steel)
    for x,y,z,l in ((210,1900,-90,190),(300,1860,-110,150)): horn(steel if l>200 else iron,[(x,y-30,z),(x+l*.2,y+l*.5,z-l*.3),(x+l*.5,y+l,z-l*.7)],[24,17,2],4,'Barb')
    # The cowl: folded plate, open in front, drawn out to a point behind.
    with core():
        shell(iron,[(1770,206,150,0,-40,1.0,5.28),(1886,146,158,0,2,.78,5.5),(2010,120,164,0,4,.66,5.62),(2096,74,140,0,-16,.55,5.73),(2140,10,60,0,-70,.5,5.78)],0,1,8,18,True,'Cowl')
        blade(ash,[(0,2060,118),(0,2128,20),(0,2130,-160),(0,2060,-340)],[4,22,34,3],34,(1,0,0),'Cowl ridge')
    # Gas on the back: two angular flasks, hoses that feed the torch.
    for x,h,m in ((-84,250,slag),(40,320,iron)): prow(m,[(1430,40,-110,-230),(1470,66,-100,-262),(1430+h,66,-120,-270),(1490+h,30,-150,-230)],'Flask')
    horn(iron,[(110,1560,-190),(190,1790,-300),(210,2040,-420)],[26,24,8],5,'Flue')
    horn(iron,[(130,1500,-180),(260,1660,-280),(330,1840,-400)],[22,20,5],5,'Flue')
    with fine(): cable(hide,[(-90,1500,-240),(-250,1560,-190),(-300,1700,-70),(-230,1740,10)],17,5)
    with fine(): cable(scale,[(-60,1470,-230),(-210,1440,-190),(-250,1600,-60)],12,4)
    on('head')
    with core(): prow(soot,[(1812,40,96,-50),(1880,76,140,-80),(1944,86,160,-90),(2030,78,140,-90),(2080,40,80,-70)],'Skull')
    with core():
        shard(ash,[(8,1826,128),(66,1870,112),(88,1950,88),(74,2040,84),(10,2056,154),(12,1940,186)],16,'Weld mask')
        shard(iron,[(-8,1800,130),(-10,1940,190),(-8,2050,158),(-72,2030,90),(-88,1940,92),(-60,1850,112)],16,'Weld mask')
    seam(sodium,[(-4,1880,176),(-2,1950,204),(0,2010,190),(2,2056,164)],30,20)
    with fine():
        for y in (1850,1872): block(soot,40,y,132,40,8,14,0,-.4,'Vent')
    limb_arm(1,soot,iron,hide,46)
    shell(iron,[(-280,46,56,0,0,.5,2.6),(-140,66,78,0,0,.1,3.0),(24,70,84,0,0,.6,2.4)],0,1,5,16,True,'Vambrace')
    blade(steel,[(74,-250,-20),(88,-90,-40),(84,80,-84),(60,190,-130)],[10,44,50,3],14,(0,.3,1),'Elbow blade')
    talons(iron,soot,length=240)
    limb_arm(-1,soot,iron,hide,46)
    # The torch: a lance of two pipes in place of the hand, with a claw to hold what it cuts.
    with core():
        hull(iron,[[(-44,-120,-60),(52,-120,-60),(52,-120,64),(-44,-120,64)],[(-58,-240,-78),(66,-240,-78),(66,-240,84),(-58,-240,84)],[(-52,-470,-60),(56,-470,-60),(56,-470,76),(-52,-470,76)]],'Torch head')
        horn(ash,[(6,-450,10),(10,-600,10),(4,-780,14)],[44,32,24],6,'Lance')
        blade(ash,[(44,-260,60),(58,-460,170),(40,-700,230),(10,-880,150),(0,-930,-10)],[70,104,96,60,3],24,(0,.4,1),'Hook')
    horn(scale,[(5,-730,13),(2,-810,14)],[32,18],6,'Burnt nozzle')
    with fine(): blade(steel,[(58,-440,226),(40,-700,276),(10,-892,176),(0,-934,-8)],[6,14,14,2],14,(0,.4,1),'Ground edge')
    horn(iron,[(20,-300,-70),(16,-470,-104),(6,-640,-30)],[24,24,16],5,'Gas pipe')
    with fine(): horn(iron,[(-20,60,-80),(-34,-140,-104),(-10,-380,-60)],[20,24,14],5,'Pipe')
    with fine(): cable(hide,[(10,150,-90),(60,20,-130),(50,-160,-96)],14,4)
    for side in (1,-1):
        limb_leg(side,char,soot,iron,76,48,2)
        with fine(): cuisse(iron if side>0 else ash,76)
        on('lowerleg',side)
        greave(iron,steel if side>0 else scale,47)
        on('foot',side)
        sabaton(iron,steel,46)

publish(dict(foundry_hand=hand))
