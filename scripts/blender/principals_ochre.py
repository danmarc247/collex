"""Sector I, the Ochre Sovereign: scrapped last spring and still walking. The heaviest of the street crew. A hydraulic press
has replaced its left forearm; the right shoulder has lost its armour and shows the joint. Loaded by principals.py.
"""
def ochre(key):
    # Black, grey and cold slate of the Zone palettes of Sector I, or the same hue lighter or darker. Colour is light only: the ochre slit.
    graphite=paint('Graphite','3b4249',.6,.45)
    soot=paint('Rubber','1b1e22',.84,.02)
    nickel=paint('Scratched steel','8b9096',.4,.8)
    polish=paint('Polished steel','5d646b',.26,.75)
    ash=paint('Ash enamel','7d848b',.6,.14)
    slate=paint('Cold slate','3b4046',.78,.3)
    coil=paint('Coil steel','50555b',.5,.66)
    serge=paint('Coat cloth','34383c',.95,0)
    linen=paint('Dirty linen','44525e',.95,0)
    seam_=paint('Ochre seam','b88a46',.3,0,1)
    principal(key)
    carcass(soot,graphite,coil,1.42,1.3,5)
    on('spine')
    for s in (-1,1):
        hard.piston(graphite,polish,(s*96,1160,40),(s*150,1452,66),15)
        cable(soot,[(s*60,1150,70),(s*96,1260,104),(s*70,1400,96)],15,6,3)
    on('hips')
    for s,m in ((1,graphite),(-1,slate)):
        edged(m,nickel,[(s*70,1160,122),(s*224,1140,40),(s*286,930,20),(s*226,770,70),(s*132,850,140)],24,(2,3),'Tasset')
        shard(graphite,[(s*180,1150,-20),(s*262,1090,-90),(s*280,850,-120),(s*190,800,-140),(s*130,1120,-110)],20,'Rear tasset')
    blade(graphite,[(0,1168,128),(0,1010,164),(0,760,118)],[128,132,6],30,(1,0,0),'Groin plate')
    hard.ribbons(serge,[(1130,150,100,-6),(860,200,160,-24),(560,236,206,-50),(250,262,238,-80)],(1.95,2.45,2.95,3.45,3.95,4.4),(104,120,128,124,112,96),(.62,.9,1.06,.8,1.0,.54),lambda j:linen if j==3 else serge,10)

    on('chest')
    # Two calm shells over an open cage. They were cut from different plates and do not meet.
    edged(ash,nickel,[(20,1560,196),(26,1716,214),(120,1800,176),(310,1770,70),(330,1640,84),(190,1520,170)],34,(4,5),'Breastplate',18)
    edged(slate,nickel,[(-14,1700,214),(-22,1590,206),(-150,1548,176),(-296,1624,96),(-270,1740,86),(-120,1780,176)],30,(1,2),'Breastplate',18)
    shard(graphite,[(24,1548,186),(170,1506,160),(214,1452,110),(120,1420,120),(30,1450,150)],20,'Lower plate')
    prow(graphite,[(1560,170,30,-240),(1680,270,40,-300),(1800,262,20,-300),(1880,150,-40,-250)],'Back shell',.62)
    column(ash,[(0,1440,-150),(0,1530,-206),(0,1620,-262),(0,1710,-296)],(40,50),graphite,130)
    # Left shoulder: three roofs, wide as a door. The right one is gone, a bent frame is left.
    pauldron(1,(ash,graphite,graphite),190,1960,360,240,230,(34,96),-10,nickel)
    blade(slate,[(330,1842,226),(450,1730,250),(560,1560,214)],[120,130,8],20,(0,.6,1),'Torn leaf')
    on('shoulder',-1)
    horn(nickel,[(190,1790,90),(330,1840,120),(470,1770,130),(560,1640,96)],[20,20,18,4],5,'Bare frame')
    horn(graphite,[(180,1800,-120),(330,1860,-150),(520,1800,-150),(640,1690,-110)],[22,22,18,4],5,'Bare frame')
    shard(slate,[(180,1836,60),(350,1870,70),(400,1800,96),(300,1752,130),(190,1770,120)],20,'Torn leaf')
    on('chest')
    # Long plates broken out of the back, no two alike. They carry the outline from above.
    for i,(x,y,d,l,w,m) in enumerate(((150,1720,(.92,.34,-.5),640,150,graphite),(110,1800,(.66,.62,-.5),600,132,ash),(150,1620,(.96,.02,-.42),600,120,slate),
        (-150,1700,(-.94,.30,-.5),700,140,graphite),(-110,1780,(-.6,.6,-.6),520,120,slate),(-150,1600,(-.95,-.08,-.5),430,104,graphite))):
        fragment(m,(x,y,-230),d,l,w,24,(0,.5,-1),i,nickel if i in (0,1,3) else None)
    # Collar walls: the head sits between them.
    for s,h in ((-1,1950),(1,1990)): shard(graphite,[(s*60,1770,196),(s*168,1790,150),(s*206,h-50,50),(s*180,h,-90),(s*120,h-80,130)],26,'Collar wall')
    for x in (-60,64): torn_cable(soot,coil,[(x,1760,-240),(x*2.2,1880,-300),(x*3.1,1850,-370),(x*3.3,1740,-400)],13)

    on('head')
    sink(44,64)
    # A wedge like an axe head, split from the brow to the chin. The halves have slipped, so the slit is broken in two.
    helm=[(1736,16,196,30),(1800,58,222,-40),(1872,92,196,-96),(1946,80,136,-126),(2010,46,60,-130),(2050,8,-30,-130)]
    hard.wedge(soot,helm,'Skull')
    hard.mask(ash,helm,[(1746,.1),(1796,1.02),(1838,.44),(1868,.5),(1896,1.06),(1950,1.02),(2008,.86),(2040,.14)],14,18,10)
    hard.mask(graphite,helm,[(1758,-.1),(1812,-1.04),(1866,-1.06),(1872,-.16)],12,18,4)
    hard.mask(slate,helm,[(1904,-.1),(1888,-1.05),(1960,-1),(2006,-.8),(2026,-.12)],20,22,12)
    blade(seam_,[(-104,1870,108),(-60,1882,164),(-10,1892,212)],[4,19,9],24,(0,1,0),'Slit')
    for s,l in ((1,190),(-1,120)): blade(graphite if s>0 else slate,[(s*84,1880,20),(s*104,1930,-90),(s*92,1960+l*.3,-120-l)],[70,64,4],20,(0,1,.2),'Cheek blade')
    for j in range(4): horn(nickel,[(-52+j*34,1766,168-abs(j-1.5)*16),(-50+j*32,1716-j%2*20,196-abs(j-1.5)*16)],[11,2],4,'Jaw clamp')

    for side in (1,-1):
        yoke(side,soot,graphite if side>0 else None,70,190,1650)
        shoulder_arm(side,soot,graphite if side>0 else nickel,76)
        with fine():
            shell(graphite if side>0 else ash,[(-292,80,92,0,-6,.3,2.8),(-120,100,112,0,0,0,3.1),(10,96,108,0,0,.3,2.9)],0,1,6,18,name='Arm plate')
            cable(coil,[(-60,-20,60),(-84,-170,76),(-52,-320,50)],13,6,3)
        on('lowerarm',side)
        pin(polish,0,0,0,56,150,'x',12,'Elbow')
        if side<0: continue
        prow(graphite,[(-330,58,74,-70),(-180,90,108,-88),(-40,94,112,-90),(46,56,76,-60)],'Forearm')
    # The press: two long cheeks with rams between them, hung on the elbow. The lower end is cut slanting and is the weapon.
    on('lowerarm',1)
    for x,m,back in ((-74,graphite,0),(88,ash,1)):
        edged(m,nickel,[(x,150-back*30,-150),(x,230+back*60,-40),(x,60,92),(x*1.1,-300,112),(x*1.25,-560,236),(x*1.25,-690,120),(x*1.2,-560,-110),(x*1.05,-250,-96)],38,(3,4,5),'Press cheek',26)
    for z in (-50,44): hard.piston(graphite,polish,(8,60,z),(8,-520,z*1.6),30)
    prow(soot,[(-640,84,186,-60),(-560,92,214,-90),(-470,80,150,-90),(-430,60,110,-70)],'Press head')
    shard(slate,[(118,20,-70),(122,40,40),(130,-260,64),(134,-400,20),(124,-230,-70)],18,'Cover plate')
    for y,z in ((70,-60),(-210,-10),(-500,60)): pin(polish,8,y,z,24,240,'x',8,'Cross bolt')
    horn(graphite,[(10,110,-60),(20,230,-190),(24,420,-270)],[52,42,3],5,'Elbow spur')
    horn(nickel,[(96,190,-60),(120,300,-150),(122,410,-200)],[24,20,2],5,'Elbow spur')
    torn_cable(soot,coil,[(-30,70,80),(-60,-90,150),(-30,-240,170),(-10,-300,230)],14)
    # The other hand: bare bones of the arm and claws as long as the forearm.
    on('lowerarm',-1)
    horn(soot,[(8,0,2),(18,-130,8),(6,-330,2)],[46,56,40],8,'Forearm')
    horn(ash,[(-40,-10,-24),(-52,-160,-34),(-20,-320,-8)],[20,16,17],6,'Forearm bone')
    hard.piston(graphite,polish,(40,-20,52),(26,-310,50),16)
    shell(slate,[(-270,60,74,0,0,.5,2.5),(-130,82,96,0,0,.1,2.9),(30,84,96,0,0,.6,2.4)],0,1,6,16,True,'Vambrace')
    for i in range(3): horn(graphite if i else nickel,[(66,-40-i*88,-50),(130,0-i*88,-120),(150,74-i*84,-186)],[22,17,3],5,'Spur')
    talons(nickel,soot,-336,4,380,27,110)

    for side in (1,-1):
        limb_leg(side,soot,soot,polish,112,82)
        cuisse(graphite if side>0 else ash,116,.2)
        blade(nickel,[(40,-330,104),(52,-190,128),(44,-40,136)],[6,16,6],12,(1,0,0),'Bare edge')
        on('lowerleg',side)
        greave(ash if side>0 else graphite,nickel,84,120,-440)
        hard.piston(graphite,polish,(0,-40,-86),(0,-420,-96),18)
        for x in (-34,34): cable(soot,[(x,20,-80),(x*1.4,-150,-124),(x,-400,-84)],12,5,2)
        on('foot',side)
        sabaton(graphite,nickel,86,226,-116,80)
