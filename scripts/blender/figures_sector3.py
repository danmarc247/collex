"""Sector III: what guards the gallery. Run blender -b -t 2 -P scripts/blender/figures_sector3.py, then
node scripts/forge-figures.mjs gallery_usher optic_stalker monolith_warden refractive_sentinel prism_caster.
One body only: add -- optic_stalker to the first command. README.md explains the bench.

Black glass, broken. Lacquer and smoked glass carry the figure; ground glass is pale only along its cutting edge. The floors
are nearly black: upper sides are violet slate, and every blade has a bright edge, so that the outline stays readable.
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())
exec(Path(__file__).with_name('figures_limbs.py').read_text())
exec(Path(__file__).with_name('figures_edge.py').read_text())

# Every colour is a value of the Zone palettes of Sector III (zonePalettes.ts), or the same hue lighter or darker. One seam per body.
lacquer=paint('Black lacquer','25212d',.2,.35)
rubber=paint('Rubber','1a1820',.84,.02)
pitch=paint('Torn cloth','363248',.96,0)
slate=paint('Violet slate','7b768d',.55,.25)
basalt=paint('Basalt','4b4c52',.85,.03)
nickel=paint('Bare nickel','9c95ab',.34,.85)
sinew=paint('Sinew','54303a',.8,.05)
smoked=paint('Smoked glass','2b283a',.08,.4)
ground=paint('Ground glass','b4b6bc',.42,.1)
violet=paint('Violet seam','7f62ab',.3,0,1)
azure=paint('Azure seam','5a7ac4',.3,0,1)

def usher(key):
    """The usher: no face, only black glass with one crack of light. Half a mantle in shreds. One forearm is a blade."""
    figure(key)
    carcass(rubber,lacquer,sinew,.94,.95,5)
    on('hips')
    with fine(): shell(lacquer,[(1096,114,92,0,-4),(1150,100,82,0,-6)],-3.1,3.1,9,13,name='Belt')
    rags(pitch,[(2.2,760,170,None),(3.0,900,190,None),(3.8,820,180,None),(4.6,560,150,None)],9)
    with fine(): rags(pitch,[(1.5,430,120,None),(5.4,330,110,None),(.3,260,80,sinew)],9)
    on('chest')
    # The breast is one pane that has been hit: five pieces around the hole.
    shard(lacquer,[(12,1750,58),(150,1776,14),(206,1690,8),(60,1636,88)],16,'Breast pane')
    shard(smoked,[(206,1680,10),(176,1560,40),(40,1540,104),(56,1626,92)],16,'Breast pane')
    shard(slate,[(-10,1754,60),(-20,1650,94),(-120,1600,72),(-206,1700,6),(-140,1782,14)],16,'Breast pane')
    shard(lacquer,[(-30,1640,98),(-20,1500,108),(-104,1450,84),(-180,1570,38),(-124,1592,72)],16,'Breast pane')
    with core(): pauldron(-1,(slate,lacquer),120,1866,260,190,160,(-10,84),120,nickel)
    with core(): pauldron(1,(lacquer,),110,1850,196,190,150,edge=nickel)
    # Three panes stand out of the heavy shoulder.
    with core():
        for x,z,l,a in ((-210,-60,330,-.5),(-280,-20,240,-.85),(-150,-110,300,-.2)): fragment(smoked,(x,1780,z),(sin(a),cos(a),-.42),l,110,22,(0,.35,1),int(l/10),ground)
    # The mantle hangs from the other side only and is torn to the hip.
    with core():
        for a,l,w in ((1.0,430,110),(1.6,820,120),(2.25,560,110),(2.75,1040,130),(3.35,660,110)):
            s,c=sin(a),cos(a)
            blade(pitch,[(150*s+30,1800,96*c-50),(256*s+20,1690,150*c-60),(284*s+10,1800-l*.56,190*c-90),(300*s+10,1800-l,214*c-130)],[w*1.25,w*1.1,w*.62,4],10,(c,0,-s),'Mantle')
    for s,h in ((1,1950),(-1,1920)): shard(lacquer,[(s*40,1800,96),(s*120,1800,40),(s*150,h,-10),(s*112,1880,66)],14,'Collar pane')
    column(slate,[(0,1500,-128),(0,1600,-138),(0,1700,-140)],(30,34),nickel,120)
    on('head')
    sink(56,36)
    with core(): prow(rubber,[(1800,30,96,-20),(1880,66,126,-70),(1960,80,120,-96),(2060,62,80,-104),(2100,24,20,-80)],'Skull')
    # Two plates of black glass meet in a keel; the crack runs from brow to chin.
    with core():
        shard(lacquer,[(16,1764,164),(66,1866,128),(90,1960,66),(70,2064,44),(16,2098,60),(-2,1990,166),(14,1890,190)],15,'Visor half')
        shard(smoked,[(4,1790,166),(0,1890,190),(-18,1990,164),(-10,2110,52),(-66,2070,44),(-88,1970,66),(-60,1870,126)],15,'Visor half')
    seam(violet,[(12,1790,172),(8,1886,200),(-8,1980,178),(-12,2070,96)],22,18)
    with fine():
        blade(nickel,[(8,1900,170),(44,1930,136),(80,1920,80)],[2,7,3],10,(0,1,0),'Crack')
        blade(nickel,[(-6,1970,152),(-48,1984,112),(-80,2010,40)],[2,7,3],10,(0,1,0),'Crack')
    limb_arm(1,rubber,lacquer,sinew,44)
    shell(lacquer,[(-290,40,50,0,0,.6,2.5),(-130,60,72,0,0,.1,3.0),(40,62,78,0,0,.7,2.3)],0,1,5,15,True,'Vambrace')
    talons(slate,rubber,length=270,w=19)
    limb_arm(-1,rubber,slate,sinew,46)
    # The blade grows out of the elbow, takes the place of the hand and ends above the floor.
    with core():
        blade(smoked,[(0,150,-150),(0,-40,-60),(0,-330,30),(0,-660,70),(0,-930,20)],[8,120,170,120,3],30,(0,.12,1),'Forearm blade',-.35)
        blade(ground,[(0,-60,16),(0,-330,116),(0,-660,132),(0,-936,24)],[8,26,22,3],20,(0,.12,1),'Ground edge')
    blade(nickel,[(-26,30,30),(-34,-140,40),(-26,-330,50)],[30,46,14],16,(0,.1,1),'Blade clamp')
    blade(nickel,[(28,30,30),(36,-120,40),(26,-280,50)],[30,42,12],16,(0,.1,1),'Blade clamp')
    fragment(smoked,(-30,-20,-70),(-.2,.62,-.76),260,80,16,(1,0,0),1)
    for side in (1,-1):
        limb_leg(side,pitch,rubber,nickel,70,45,1)
        with fine(): cuisse(lacquer,71)
        on('lowerleg',side)
        greave(lacquer,nickel if side<0 else slate,44,130)
        on('foot',side)
        sabaton(lacquer,nickel,43)

def stalker(key):
    """The stalker: thin and bent, a beak without a face, quills down the back, one mantis blade longer than its leg."""
    figure(key)
    carcass(rubber,slate,sinew,.86,.92,6)
    on('hips')
    for s in (-1,1): shard(lacquer if s<0 else slate,[(s*70,1130,40),(s*150,1100,-10),(s*196,900,-40),(s*130,820,20),(s*96,960,76)],15,'Hip blade')
    with core():
        for x,l,z in ((-52,520,-330),(34,700,-420)): blade(pitch,[(x,1130,-60),(x*1.2,1130-l*.4,z*.5),(x*1.5,1130-l*.8,z*.86),(x*1.3,1130-l,z)],[90,104,66,4],10,(1,0,0),'Tail')
    on('chest')
    # Chitin closes from one side only.
    for i,m in enumerate((lacquer,slate,lacquer)):
        y=1440+i*92
        shard(m,[(14,y-10,112-i*10),(-90,y+4,94-i*8),(-176-i*14,y+60,10),(-150-i*12,y+120,20),(-30,y+92,100-i*12)],14,'Breast scale')
    # Quills: raked back, each shorter than the last, none in line.
    with core():
        for i,(x,y,l,w) in enumerate(((-30,1790,560,70),(40,1720,480,62),(-60,1640,430,62),(30,1560,340,54),(-20,1480,250,46))[:3 if crowd else 5]):
            m=smoked if i%2 else lacquer
            blade(m,[(x,y-40,-90),(x*1.6,y+l*.2,-110-l*.38),(x*2,y+l*.36,-110-l*.72),(x*2.2,y+l*.42,-110-l)],[w*.8,w,w*.6,3],20,(.2,1,.4),'Quill')
    with fine():
        for x,y,l in ((-30,1790,560),(-60,1640,430)): blade(ground,[(x,y+10,-100),(x*1.6,y+l*.2+34,-110-l*.38),(x*2.2,y+l*.42+3,-110-l)],[8,12,2],20,(.2,1,.4),'Ground edge')
    # The heavy side: a claw of plates over the blade arm. The other shoulder is a spike.
    with core():
        for i,m in enumerate((slate,lacquer,lacquer)): blade(m,[(-90,1830-i*30,10),(-230-i*20,1860-i*62,-10),(-350-i*22,1800-i*84,-50),(-430-i*4,1670-i*92,-120)],[150,176,120,4],26,(.1,.15,1),'Shoulder claw')
        blade(lacquer,[(80,1820,10),(200,1840,-10),(300,1800,-40),(350,1880,-130)],[150,150,80,3],26,(-.1,.1,1),'Shoulder spike')
    on('head')
    sink(30,20)
    # A beak: long, low, closed. The horns lie flat along the skull.
    with core():
        hull(lacquer,[[(0,1838,40),(70,1876,-20),(80,1930,-60),(0,2050,-70),(-80,1930,-60),(-70,1876,-20)],[(0,1822,110),(58,1866,90),(62,1950,70),(0,2024,60),(-62,1950,70),(-58,1866,90)],[(0,1794,210),(26,1820,200),(24,1868,190),(0,1900,184),(-24,1868,190),(-26,1820,200)],[(0,1748,276),(5,1756,274),(5,1766,272),(0,1772,270),(-5,1766,272),(-5,1756,274)]],'Beak')
    with core(): blade(slate,[(0,1786,280),(0,1916,196),(0,2044,66),(0,2076,-90),(0,2060,-240)],[6,24,40,36,3],22,(1,0,0),'Skull ridge')
    for s,l in ((-1,330),(1,250)): horn(nickel if s<0 else lacquer,[(s*44,1970,-40),(s*50,2006,-140),(s*46,2024,-40-l*.7),(s*36,2076,-40-l)],[24,22,15,2],4,'Swept horn')
    for x,y,z,w in ((-54,1930,112,17),(-40,1896,146,13),(-58,1968,82,11)): 
        with core(): blade(azure,[(x-4,y-w,z),(x,y,z+4),(x+2,y+w,z-8)],[3,w,3],14,(1,0,-.5),'Light point')
    limb_arm(1,rubber,slate,sinew,38)
    blade(lacquer,[(46,60,-70),(62,-60,-50),(52,-200,-30),(36,-300,-10)],[8,86,70,20],16,(0,.1,1),'Arm fin')
    talons(nickel,rubber,length=310,w=17,curl=90)
    limb_arm(-1,rubber,lacquer,sinew,42)
    with core():
        p=[(20,190,-190),(30,-40,-210),(30,-280,-170),(24,-520,-70),(14,-720,80),(8,-800,230)]
        blade(smoked,p,[8,120,150,126,80,3],26,(0,.45,1),'Mantis blade',-.3)
        blade(ground,[(x,y-k*.5,z+k*.55) for (x,y,z),k in zip(p[1:],(96,120,100,64,0))],[10,22,22,18,2],18,(0,.45,1),'Ground edge')
    for a,b in (((10,-20,-20),(26,-80,-170)),((10,-240,-10),(26,-300,-130))): horn(slate,[a,b],[24,17],5,'Blade strut')
    talons(slate,rubber,length=150,w=17,count=2,thumb=False)
    for side in (1,-1):
        limb_leg(side,rubber,rubber,nickel,62,40)
        with fine(): cuisse(lacquer if side<0 else slate,64)
        on('lowerleg',side)
        greave(slate if side>0 else lacquer,nickel,39,170)
        blade(lacquer,[(0,-60,-40),(0,-200,-116),(0,-300,-150),(0,-330,-230)],[40,70,44,3],14,(0,1,.3),'Calf fin')
        on('foot',side)
        sabaton(lacquer,nickel,40,190,-60)
        horn(nickel,[(0,-20,-40),(0,-70,-110),(0,-126,-150)],[20,16,2],4,'Heel spur')

def warden(key):
    """The warden: a slab with a head sunk in the crack. Broken slabs behind it, a wall with a saw edge for an arm."""
    figure(key)
    carcass(rubber,lacquer,sinew,1.4,1.4,3)
    on('hips')
    with fine(): shell(lacquer,[(1080,184,140,0,0),(1176,158,122,0,0)],-3.1,3.1,9,18,name='Belt')
    shard(basalt,[(-70,1140,150),(66,1130,156),(96,960,190),(24,690,196),(-40,800,190),(-92,940,180)],26,'Apron slab')
    for s in (-1,1): shard(basalt if s<0 else lacquer,[(s*120,1150,110),(s*246,1120,10),(s*270,900,-10),(s*210,740,40),(s*130,900,150)],24,'Tasset')
    rags(pitch,[(2.7,700,200,None),(3.5,820,210,None)],12)
    on('chest')
    with core(): prow(lacquer,[(1376,150,116,-120),(1500,240,180,-180),(1660,312,196,-236),(1800,296,140,-250),(1890,190,40,-230)],'Core',.62)
    # The breast split when it was struck. The halves do not meet and do not match.
    with core():
        shard(basalt,[(20,1430,190),(36,1580,232),(18,1770,186),(170,1800,130),(300,1730,90),(276,1560,116),(170,1440,130)],54,'Breast half')
        shard(slate,[(-24,1470,204),(-150,1430,150),(-280,1580,110),(-310,1730,86),(-150,1830,132),(-10,1760,190),(-34,1620,230)],54,'Breast half')
    with fine():
        for y,l in ((1510,46),(1600,60),(1690,40)): blade(nickel,[(-l*.6,y,214),(0,y+8,222),(l*.7,y-6,214)],[4,14,4],12,(0,1,0),'Clamp')
        blade(ground,[(20,1440,222),(38,1580,262),(18,1766,216)],[3,9,3],10,(1,0,0),'Fresh break')
    # The slabs on the back: broken to points, leaning apart.
    with core():
        for x,y0,h,w,z,a,m in ((-250,1240,600,230,-220,-.42,basalt),(70,1260,1090,300,-290,.1,lacquer),(290,1380,500,230,-230,.5,slate)):
            u,v=Vector((cos(a),-sin(a),0)),Vector((sin(a),cos(a),-.1))
            o=Vector((x,y0,z))
            k=1 if x<100 else -1
            shard(m,[tuple(o+u*p*w*.5*k+v*q*h) for p,q in ((-.5,0),(.6,.06),(1,.34),(.94,.74),(.3,.8),(.16,.92),(-.86,1),(-1,.34))],74,'Back slab')
    with fine():
        for x,y,l in ((100,1800,380),): blade(ground,[(x-30,y-l*.5,-330),(x+20,y,-342),(x-16,y+l*.5,-370)],[2,9,2],12,(1,0,0),'Fracture')
    with core(): pauldron(1,(basalt,lacquer),180,1950,300,220,220,(26,96),0,nickel)
    with core(): pauldron(-1,(slate,basalt),180,1930,250,230,220,(26,90),0,nickel)
    for x,l in ((330,210),(410,150)): blade(basalt,[(x-40,1850,-40),(x,1850+l*.5,-60),(x+40,1850+l,-110)],[100,84,4],46,(.2,0,1),'Shoulder splinter')
    with core():
        for s,h in ((-1,2010),(1,1960)): shard(lacquer,[(s*50,1800,190),(s*170,1820,140),(s*200,h,40),(s*190,h+40,-120),(s*130,h-60,120)],26,'Collar wall')
    on('head')
    with core(): prow(lacquer,[(1776,54,140,-30),(1850,92,186,-70),(1930,100,190,-80),(2010,84,140,-84),(2056,36,70,-64)],'Sunken helm')
    shard(basalt,[(18,2030,130),(16,1910,206),(84,1900,140),(80,1990,112)],22,'Brow slab')
    seam(violet,[(-28,1830,170),(-30,1900,188),(-26,1970,172),(-18,2030,116)],32,24)
    with core():
        shoulder_arm(1,rubber,lacquer,78)
        shoulder_arm(-1,rubber,lacquer,78)
    for side in (1,-1):
        on('upperarm',side)
        with fine(): shell(slate if side<0 else lacquer,[(-280,80,92,0,-6,.4,2.8),(-120,100,114,0,0,0,3.1),(20,96,108,0,0,.2,3.0)],0,1,5,20,name='Arm plate')
        on('lowerarm',side)
        pin(lacquer,0,0,0,58,146,'x',8,'Elbow')
        with core(): prow(basalt if side<0 else lacquer,[(-330,50,66,-60),(-180,88,108,-84),(-40,94,112,-86),(50,56,76,-56)],'Vambrace')
    on('lowerarm',1)
    # The shield is a broken wall: straight behind, teeth in front, a point below.
    with core():
        shard(basalt,[(120,420,-70),(134,300,110),(130,150,200),(136,60,170),(136,-60,262),(136,-160,210),(134,-290,276),(132,-400,200),(120,-640,60),(118,-480,-90),(122,-100,-170),(124,240,-150)],54,'Shield')
    shard(slate,[(162,250,-50),(168,110,110),(168,-60,170),(166,-300,170),(158,-480,60),(158,-120,-90)],18,'Shield face')
    with fine():
        for a,b in (((134,300,114),(130,150,206)),((136,60,176),(136,-60,270)),((136,-160,216),(134,-290,284)),((132,-400,208),(120,-640,66))): blade(nickel,[a,tuple((Vector(a)+Vector(b))/2),b],[10,16,4],22,(0,-.4,1),'Saw edge')
        for y in (-40,-200): horn(nickel,[(30,y,0),(124,y,10)],[24,24],6,'Bracket')
    on('lowerarm',-1)
    for i in range(3): horn(slate if i else nickel,[(70,-50-i*86,-50),(146,-10-i*86,-110),(180,70-i*80,-180)],[24,20,3],4,'Spur')
    talons(nickel,rubber,-320,3,240,30,90)
    for side in (1,-1):
        limb_leg(side,pitch,rubber,lacquer,112,76,2)
        with fine(): cuisse(basalt if side<0 else lacquer,110,.2)
        on('lowerleg',side)
        greave(basalt,slate,78,110,-430)
        on('foot',side)
        sabaton(lacquer,nickel,80,200,-102,74)

def sentinel(key):
    """The sentinel: something broke through it from inside. Long shards stand out of its back in all directions, no two alike."""
    figure(key)
    carcass(rubber,slate,sinew,.86,.92,6,skip=((2,1),))
    on('hips')
    with fine(): shell(nickel,[(1100,106,86,0,-4),(1130,100,82,0,-6)],-3.1,3.1,9,10,name='Belt')
    # The robe is black panes on wires, long and pointed.
    with core():
        for a,l,w,m in ((.12,640,120,smoked),(1.15,760,150,pitch),(2.2,900,170,lacquer),(3.14,940,180,pitch),(4.1,900,170,lacquer),(5.2,800,150,pitch)): rags(m,[(a,l,w,None)],14)
    with fine():
        for a,l in ((.7,560),(2.7,860),(5.7,600)): rags(lacquer,[(a,l,84,None)],12)
        for a,l in ((2.2,800),(4.1,780)): rags(ground,[(a+.24,l,12,None)],18)
    on('chest')
    shard(lacquer,[(12,1760,50),(140,1786,6),(210,1690,2),(150,1600,60),(26,1560,98)],15,'Breast pane')
    shard(slate,[(-12,1760,50),(-30,1600,98),(-130,1540,64),(-206,1690,2),(-140,1786,6)],15,'Breast pane')
    # The wound: a ring of teeth around the root of the shards.
    hub=(0,1640,-130)
    with fine():
        for j in range(8):
            a=j*.785+.3
            horn(nickel,[(70*sin(a),1640+70*cos(a),-110),(104*sin(a),1640+104*cos(a),-170),(76*sin(a),1640+76*cos(a),-230)],[20,18,2],4,'Wound tooth')
    with core():
        # Angle from the vertical, length, width, lean to the back. The heavy side is the right one (-x).
        shards=((-.95,960,170,-.3,smoked),(-.42,760,150,-.55,slate),(-1.5,620,150,-.2,slate),(.34,860,140,-.4,slate),(2.05,700,150,-.35,smoked),
            (-1.2,480,120,-.8,lacquer),(.02,430,120,-.75,slate),(1.12,400,120,-.5,lacquer),(-2.3,380,110,-.5,slate),(-.7,520,110,.05,slate))
        for i,(a,l,w,back,m) in enumerate(shards[:5 if crowd else 10]):
            fragment(m,(60*sin(a),1640+60*cos(a),-130),(sin(a),cos(a),back),l,w,26,(back*sin(a)+.3*cos(a)*(i%3-1),back*cos(a),-1),i,ground if i<6 else None)
    with core(): pauldron(1,(slate,),100,1846,180,190,140,edge=nickel)
    with core(): pauldron(-1,(slate,slate),110,1866,220,200,150,(26,70),50,nickel)
    for s,h in ((-1,1960),(1,1920)): shard(slate,[(s*34,1796,92),(s*116,1800,30),(s*136,h,-30),(s*100,1880,60)],13,'Collar pane')
    on('head')
    sink(50,34)
    # A needle: the mask runs down to a point on the breast. Nothing on it but two scratches of light.
    with core(): prow(lacquer,[(1690,4,170,150),(1810,38,172,40),(1920,70,150,-60),(2010,64,116,-90),(2090,34,50,-90),(2130,8,-20,-70)],'Needle mask',.5)
    with core(): blade(slate,[(0,1700,176),(0,1812,184),(0,1920,162),(0,2014,128),(0,2136,-30)],[3,9,14,12,3],14,(1,0,0),'Keel')
    with core():
        blade(azure,[(-40,1880,124),(-34,1936,128),(-32,2000,98)],[2,15,2],16,(1,0,-.4),'Slit')
        blade(azure,[(-54,1916,104),(-50,1948,104),(-48,1976,86)],[2,9,2],16,(1,0,-.4),'Slit')
    with fine(): shard(smoked,[(20,2090,70),(26,1990,112),(66,1930,60),(60,2030,30)],10,'Brow pane')
    for side in (1,-1):
        limb_arm(side,rubber,slate if side>0 else nickel,sinew,38)
        if side<0:
            with core(): fragment(smoked,(30,80,-60),(.16,-1,-.12),520,120,18,(1,0,0),2,ground)
        else: shell(lacquer,[(-290,36,46,0,0,.7,2.4),(-130,54,66,0,0,.2,2.9),(60,54,70,0,0,.8,2.2)],0,1,5,14,True,'Vambrace')
        talons(ground if side<0 else nickel,rubber,length=330 if side<0 else 260,w=17,curl=80)
    for side in (1,-1):
        limb_leg(side,rubber,rubber,nickel,58,40)
        on('lowerleg',side)
        greave(lacquer,slate,39,110)
        on('foot',side)
        sabaton(lacquer,nickel,39,180)

def prism(key):
    """The prism: a pane that burst and never fell. Shards point away from one black heart; three hooks hang below it."""
    figure(key,True)
    c=1350
    on_node('body',(0,c,0))
    # The heart, wedge forward, with one vertical slit.
    with core(): prow(lacquer,[(-230,20,130,-40),(-110,120,220,-130),(40,150,250,-170),(170,100,170,-150),(270,16,40,-90)],'Heart',.5)
    seam(violet,[(0,-190,168),(6,-70,236),(-4,60,256),(4,180,180)],34,24)
    with fine():
        for s in (-1,1):
            blade(nickel,[(s*24,-160,170),(s*46,0,228),(s*24,170,166)],[4,16,4],14,(1,0,-s*.5),'Torn rim')
            for j in range(3): horn(nickel,[(s*44,-90+j*80,214),(s*22,-84+j*84,258)],[11,1.5],4,'Rim tooth')
    # The burst: long behind and above, short in front, heavier on one side.
    burst=((-.9,.7,-.5,640,170,smoked),(-.3,1,-.4,520,150,lacquer),(-1,.05,-.55,560,150,smoked),(.35,.9,-.7,480,130,smoked),(.9,-.4,-.6,440,140,lacquer),(.05,.3,-1,640,150,slate),
        (-.7,-.6,-.5,330,120,slate),(1,.35,-.3,300,110,slate),(-.8,.5,.25,300,100,slate),(.1,-.4,-1,420,120,lacquer))
    with core():
        for i,(x,y,z,l,w,m) in enumerate(burst[:6 if crowd else 10]):
            d=Vector((x,y,z)).normalized()
            fragment(m,tuple(d*70),tuple(d),l,w,30,tuple(Vector((z,.3,-x))),i,ground if i<6 else None)
    cable(sinew,[(60,-140,60),(90,-240,-20),(20,-280,-100)],15,5)
    cable(sinew,[(-70,-120,80),(-110,-250,0),(-30,-260,-120)],12,4)
    for j,(x,z,a,l,m) in enumerate(((110,60,.6,520,lacquer),(-120,50,-.75,450,slate),(0,-120,3.0,400,lacquer))):
        on_node(f'hook{j+1}',(x,c-130,z),a,dict(type='swing',axis=[1,0,0],speed=round(1.2+.27*j,2),amplitude=.18))
        with core():
            horn(m,[(0,30,-20),(0,-l*.2,90),(0,-l*.46,110)],[32,28,20],5,'Upper hook')
            blade(smoked,[(0,-l*.4,112),(0,-l*.7,80),(0,-l*.9,0),(0,-l,-130)],[66,64,44,3],24,(0,.3,1),'Hook')
        with fine(): blade(ground,[(0,-l*.42,144),(0,-l*.72,112),(0,-l*.92,20),(0,-l,-126)],[8,16,14,2],16,(0,.3,1),'Ground edge')
        pin(nickel,0,0,0,28,80,'x',7,'Hinge')
    # Splinters that still circle the heart. No two of one size.
    on_node('splinters',(0,c,0),0,dict(type='spin',axis=[0,1,0],speed=-1.1,amplitude=0))
    with core():
        for a,r,y,h,w in ((.2,430,60,220,52),(2.2,400,-90,150,40),(3.9,450,150,290,60),(5.1,380,-160,110,34)):
            s,k=sin(a),cos(a)
            blade(ground if h<160 else smoked,[(r*s-30*k,y-h*.5,r*k),(r*s,y,r*k+10),(r*s+40*k,y+h*.6,r*k-10)],[2,w,2],18,(k,.3,-s),'Loose splinter')

publish(dict(gallery_usher=usher,optic_stalker=stalker,monolith_warden=warden,refractive_sentinel=sentinel,prism_caster=prism))
