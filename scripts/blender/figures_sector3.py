"""Sector III: what guards the gallery. Run blender -b -t 2 -P scripts/blender/figures_sector3.py, then
node scripts/forge-figures.mjs optic_stalker monolith_warden refractive_sentinel.
One body only: add -- optic_stalker to the first command. README.md explains the bench.
The usher is built in figures_panes.py.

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

publish(dict(optic_stalker=stalker,monolith_warden=warden,refractive_sentinel=sentinel))
