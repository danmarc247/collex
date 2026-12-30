"""Sector I: the trooper and the drone of the corroded blocks. The three soldiers are in figures_noir.py.
Run blender -b -t 2 -P scripts/blender/figures_sector1.py, then node scripts/forge-figures.mjs noir_standin noir_drone.
One body only: add -- noir_drone to the first command. README.md explains the bench and the rules for new bodies.

Scrap that learned to hunt: cold steel, rust and wet cloth, mostly matte. Torn plates keep a bright edge.
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())
exec(Path(__file__).with_name('figures_limbs.py').read_text())
exec(Path(__file__).with_name('figures_edge.py').read_text())

# Every colour is a value of the Zone palettes of Sector I (zonePalettes.ts), or the same hue lighter or darker. One seam per body.
graphite=paint('Graphite','2b3036',.6,.45)
soot=paint('Rubber','1b1e22',.84,.02)
nickel=paint('Scratched steel','8b9096',.44,.8)
ash=paint('Ash enamel','70767c',.62,.14)
linen=paint('Dirty linen','57564e',.95,0)
serge=paint('Coat cloth','34383c',.95,0)
oxide=paint('Dark steel','3b4046',.78,.3)
copper=paint('Coil wire','5a6066',.5,.66)
crimson=paint('Crimson seam','a84656',.3,0,1)

def standin(key):
    """The stand-in: a rain cape in shreds over one arm, scrap on the other shoulder, rebar where the fingers were."""
    figure(key)
    carcass(soot,graphite,oxide,1,1,5,skip=((1,-1),))
    on('hips')
    with fine(): shell(oxide,[(1096,120,96,0,-4),(1150,106,86,0,-6)],-3.1,3.1,9,12,name='Belt')
    rags(serge,[(1.4,380,150,None),(2.2,640,180,None),(3.1,560,190,None),(4.0,680,180,None)],10)
    with fine(): rags(linen,[(.1,430,110,None),(-.6,260,90,serge),(4.9,330,120,None)],9)
    on('chest')
    shard(graphite,[(10,1744,64),(150,1770,20),(204,1680,16),(120,1560,82),(16,1500,102)],18,'Breastplate')
    shard(oxide,[(-12,1700,82),(-30,1560,104),(-130,1520,74),(-190,1640,26),(-140,1750,26)],16,'Breastplate')
    # The left shoulder is stacked street scrap, the lowest leaf torn into two points.
    with core(): pauldron(1,(ash,graphite),130,1890,250,180,180,(40,84),-20,nickel)
    with core():
        for x,z,l in ((330,70,190),(390,-60,240)): blade(graphite,[(x-40,1700,z),(x,1640,z*1.1),(x+34,1700-l,z*1.2)],[120,96,4],16,(.1,0,1),'Torn leaf')
    # The cape lies over the right arm only: strips with gaps, longest behind.
    with core():
        for a,l,w in ((-1.95,420,170),(-2.45,690,170),(-2.95,860,180),(2.95,600,170)):
            s,c=sin(a),cos(a)
            blade(linen,[(120*s-20,1840,80*c-40),(290*s-20,1740,170*c-46),(320*s-20,1760-l*.6,206*c-60),(300*s-20,1790-l,214*c-90)],[w*.9,w*1.1,w*.8,5],11,(c,0,-s),'Rain cape')
    with core(): pauldron(-1,(linen,),110,1850,220,190,170)
    # The load on the back: a split case and bent bars.
    with core(): prow(graphite,[(1420,70,-100,-230),(1480,130,-90,-290),(1690,130,-100,-300),(1760,80,-110,-240)],'Pack')
    shard(oxide,[(-90,1690,-304),(70,1710,-304),(100,1540,-300),(-40,1470,-296)],14,'Pack plate')
    with core():
        for x,l,b in ((-90,520,-.3),(20,420,.1),(100,600,.34)): horn(nickel if b==.1 else oxide,[(x,1640,-230),(x+l*b*.4,1700+l*.4,-270),(x+l*b*1.2,1700+l*.72,-330)],[13,13,9],4,'Rebar')
    # A torn collar, open in front.
    with core():
        for s,h in ((1,1960),(-1,1930)): shard(serge,[(s*44,1790,104),(s*130,1800,40),(s*158,h-20,-30),(s*120,h,-90),(s*96,1890,70)],14,'Collar')
    cable(soot,[(80,1700,-200),(190,1850,-150),(120,1930,-90)],14,5)
    on('head')
    sink(50,34)
    with core(): prow(soot,[(1800,40,110,-40),(1870,80,146,-76),(1950,88,152,-92),(2050,74,120,-92),(2096,34,50,-70)],'Skull')
    # Three slices of plate that no longer line up.
    with core():
        shard(ash,[(-66,1806,96),(4,1800,146),(74,1850,112),(84,1912,96),(10,1906,176),(-78,1886,112)],15,'Jaw slice')
        shard(graphite,[(-14,1916,176),(-90,1922,84),(-92,2004,64),(-30,2000,146)],15,'Eye slice')
        shard(ash,[(4,1926,178),(88,1930,86),(82,2040,54),(30,2094,64),(-54,2070,64),(-70,2016,84),(2,2008,150)],15,'Brow slice')
    with core(): blade(crimson,[(-22,1944,170),(-40,1962,146),(-60,1976,114)],[4,20,3],22,(0,1,0),'Torn slit')
    limb_arm(1,soot,graphite,oxide,46)
    shell(graphite,[(-280,44,54,0,0,.6,2.6),(-130,64,76,0,0,.1,3.0),(30,68,82,0,0,.7,2.4)],0,1,5,15,True,'Vambrace')
    talons(graphite,soot,length=230)
    limb_arm(-1,soot,oxide,linen,46)
    # Bent rebar for a hand, no two bars of one length.
    with core():
        for z,l,b,m in ((-54,470,-20,nickel),(0,600,50,oxide),(52,420,110,nickel)): horn(m,[(0,-220,z*.6),(16,-300-l*.3,z*1.3),(4,-300-l*.7,z*1.5+b*.4),(-30,-300-l,z*1.4+b)],[15,16,14,2],4,'Rebar claw')
    block(soot,0,-300,0,64,90,120,14,0,'Clamp')
    for side in (1,-1):
        limb_leg(side,serge,soot,graphite,74,47,2)
        with fine(): cuisse(graphite if side>0 else oxide,74)
        on('lowerleg',side)
        greave(ash if side<0 else graphite,nickel,46,100)
        on('foot',side)
        sabaton(graphite,nickel,45)

def drone(key):
    """The drone: a cracked shell over ribs, five long sickles for legs. Millimetres of the world, the floor at 0."""
    figure(key,True)
    on_node('body',(0,1400,0))
    def cut_(z,w,top,low): return [(0,top,z),(w*.6,top*.66,z),(w,0,z),(w*.55,low*.8,z),(0,low,z),(-w*.55,low*.8,z),(-w,0,z),(-w*.6,top*.66,z)]
    with core(): hull(soot,[cut_(-290,70,60,-40),cut_(-160,190,150,-120),cut_(40,220,170,-150),cut_(200,150,110,-110),cut_(290,30,20,-40)],'Core')
    # The shell has split along the back. The halves lift apart and are chipped.
    with core():
        shard(graphite,[(24,196,60),(40,90,250),(130,30,290),(270,10,150),(320,20,-60),(240,60,-270),(90,130,-330),(36,206,-140)],22,'Shell half')
        shard(ash,[(-30,214,30),(-60,230,-160),(-120,150,-350),(-290,70,-250),(-350,16,-40),(-280,4,140),(-120,30,280),(-44,96,236)],22,'Shell half')
    with fine():
        for a,b in (((24,204,60),(40,98,256)),((36,214,-140),(24,204,60)),((-30,222,30),(-44,104,242)),((-60,238,-160),(-30,222,30))): blade(nickel,[a,tuple((Vector(a)+Vector(b))/2),b],[3,12,3],10,(1,0,0),'Chipped edge')
        for i in range(4):
            for s in (-1,1): horn(ash,[(s*20,-150+i*6,120-i*90),(s*130,-130+i*6,130-i*94),(s*210,-30,120-i*90)],[9,14,12],4,'Rib')
        cable(copper,[(-120,-60,120),(-90,-210,60),(20,-220,-40),(70,-120,-150)],14,4)
        cable(soot,[(110,-70,110),(80,-230,0),(-40,-190,-120)],17,4)
    with core():
        for x,z,l in ((-40,-180,280),(60,-140,220),(-150,-200,190),(10,-260,340)): blade(graphite if l>200 else oxide,[(x,130,z),(x*1.4,130+l*.5,z-l*.34),(x*1.7,130+l*.8,z-l*.86)],[80,56,3],20,(0,.6,1),'Back spine')
    with core(): blade(crimson,[(30,40,296),(24,-14,304),(8,-80,262)],[6,26,4],26,(1,0,0),'Slit')
    with fine():
        for s in (-1,1): horn(nickel,[(s*90,-40,240),(s*80,-130,300),(s*24,-190,320)],[22,17,2],4,'Mandible')
    for j,(a,l,m) in enumerate(((.55,700,graphite),(1.75,590,graphite),(2.7,760,oxide),(3.85,610,graphite),(5.35,730,ash))):
        on_node(f'leg{j+1}',(150*sin(a),1340,150*cos(a)),a,dict(type='swing',axis=[1,0,0],speed=round(1.3+.17*j,2),amplitude=.13))
        with core():
            horn(m,[(0,0,0),(0,110,130),(0,60,210)],[34,28,24],5,'Upper leg')
            blade(m,[(0,90,190),(0,-l*.3,276),(0,-l*.66,240),(0,-l,90)],[50,66,46,3],24,(0,.2,1),'Sickle')
        with fine(): blade(nickel,[(0,60,220),(0,-l*.3,310),(0,-l*.68,266),(0,-l,94)],[4,12,12,2],14,(0,.2,1),'Ground edge')
        pin(nickel,0,80,200,24,58,'x',7,'Knee')

publish(dict(noir_standin=standin,noir_drone=drone))
