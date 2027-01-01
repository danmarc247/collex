"""Sector III, the Chrome Dreadnought: a bunker of black mirrors on two pillars. Two long rails lie over the shoulders, one of them
sheared off. The sunken head has one slit and three strokes in the brow: it only counts. Loaded by principals.py.
"""
def dreadnought(key):
    # Values of the Zone palettes of Sector III, or the same hue darker. One plum slit.
    mirror=paint('Black mirror','36363d',.2,.5)
    slab=paint('Graphite slab','5e6069',.62,.4)
    soot=paint('Rubber','19191d',.86,.02)
    chrome=paint('Chrome','b4b6bc',.24,.95)
    grey=paint('Worn chrome','9698a0',.44,.7)
    violet_=paint('Violet slate','49445e',.64,.25)
    plum=paint('Dark slate','25212d',.7,.2)
    seam_=paint('Ruby slit','a94a5e',.3,0,1)
    principal(key)
    carcass(soot,slab,plum,1.5,1.5,3)
    on('spine')
    for i in range(5): hull(slab if i%2 else mirror,[[(x*(112+i*7),1190+i*52+h,q*(84+i*6)-6) for x,q in ((-.62,1),(.62,1),(1,.3),(1,-.5),(.5,-1),(-.5,-1),(-1,-.5),(-1,.3))] for h in (0,34)],'Belly plate')
    for s in (-1,1): hard.piston(slab,chrome,(s*150,1150,-20),(s*204,1470,-30),22)
    on('hips')
    for s,m in ((1,mirror),(-1,violet_)):
        edged(m,chrome,[(s*64,1150,150),(s*210,1140,110),(s*250,900,90),(s*160,790,140),(s*84,880,176)],34,(2,3),'Tasset')
        edged(slab,grey,[(s*214,1150,90),(s*230,1140,-110),(s*276,860,-100),(s*284,800,40)],34,(2,),'Side tasset')
    edged(slab,chrome,[(-54,1150,164),(54,1150,164),(66,960,190),(10,800,170),(-60,930,190)],34,(2,3),'Groin plate')
    shard(slab,[(-150,1150,-120),(150,1150,-120),(120,800,-170),(20,700,-170),(-140,840,-170)],34,'Rear plate')

    on('chest')
    prow(slab,[(1392,140,136,-130),(1500,262,212,-200),(1680,316,216,-240),(1810,300,160,-250),(1870,200,60,-230)],'Hull',.66)
    # Four calm shells with a wide seam between them.
    edged(mirror,chrome,[(22,1650,236),(20,1800,196),(210,1830,140),(318,1790,60),(322,1640,96),(230,1610,196)],40,(4,5),'Breastplate',20)
    edged(mirror,chrome,[(-22,1610,240),(-230,1580,196),(-326,1620,96),(-318,1790,60),(-210,1830,140),(-20,1800,196)],40,(0,),'Breastplate',20)
    edged(violet_,grey,[(26,1624,236),(228,1582,190),(300,1600,90),(262,1470,90),(130,1420,166),(30,1452,206)],32,(3,4),'Lower shell')
    shard(slab,[(-26,1580,236),(-30,1440,206),(-150,1404,160),(-280,1470,80),(-300,1580,90),(-220,1552,190)],32,'Lower shell')
    for y in (1470,1500,1530): blade(plum,[(-222,y,162),(-130,y-4,200),(-50,y-4,226)],[4,13,4],22,(0,1,0),'Vent')
    # Collar as high as the eyes, open in front.
    for s,h in ((-1,1960),(1,1990)):
        shard(mirror,[(s*70,1780,206),(s*190,1810,160),(s*232,h-40,40),(s*206,h,-110),(s*140,h-60,130)],32,'Collar wall')
    shard(slab,[(-210,1800,-160),(-206,1950,-190),(-40,1986,-206),(190,1930,-190),(210,1800,-160)],30,'Collar back')
    block(soot,0,1640,-290,340,330,110,24,0,'Pack')
    for s in (-1,1): shard(slab,[(s*30,1800,-352),(s*180,1770,-344),(s*196,1520,-344),(s*110,1440,-350),(s*40,1500,-352)],20,'Pack plate')
    # The rails. The left one is whole and points forward over the shoulder, the right one ends in a break.
    for s,front,rise in ((1,560,130),(-1,130,48)):
        x=s*286
        a,b=Vector((x,1800,-460)),Vector((x*1.03,1800+rise+60,front))
        d=(b-a).normalized()
        for o,m in ((-44,mirror),(44,grey if s<0 else mirror)):
            p,q=a+Vector((o,0,0)),b+Vector((o,0,-60 if o*s>0 else 0))
            blade(m,[tuple(p),tuple(p.lerp(q,.3)),tuple(p.lerp(q,.86)),tuple(q)],[96,112,100,26],44,(0,1,0),'Rail')
            blade(chrome,[tuple(p+Vector((0,54,20))),tuple(p.lerp(q,.5)+Vector((0,55,0))),tuple(q+Vector((0,14,0)))],[6,12,5],30,(1,0,0),'Rail edge')
        for k in (.12,.34,.56) if s>0 else (.14,.5): pin(slab,*(a.lerp(b,k)),30,150,'x',8,'Rail bolt')
        rod(soot,(s*220,1660,-250),tuple(a.lerp(b,.3)),34,26,8)
        cable(soot,[(s*110,1700,-340),(s*210,1840,-420),tuple(a+Vector((0,-20,20)))],20,6,3)
    torn_cable(soot,chrome,[(-286,1880,90),(-300,1890,190),(-330,1840,260),(-320,1770,290)],13)

    on('head')
    sink(56,70)
    helm=[(1762,40,150,-40),(1810,92,192,-80),(1880,112,196,-110),(1950,96,150,-116),(1984,60,90,-110)]
    hard.wedge(soot,helm,'Skull')
    hard.mask(mirror,helm,[(1770,.08),(1810,1.03),(1862,1.05),(1862,.08)],16,20,6)
    hard.mask(slab,helm,[(1770,-.08),(1810,-1.03),(1862,-1.05),(1862,-.08)],14,20,4)
    hard.mask(mirror,helm,[(1896,-.95),(1896,.95),(1950,.9),(1978,.7),(1978,-.7),(1950,-.9)],24,24,8)
    blade(seam_,[(-98,1884,128),(-50,1880,176),(-4,1876,216),(30,1878,190)],[4,15,17,3],20,(0,1,0),'Slit')
    # What it counts: three strokes cut into the brow, the last one longer.
    for u,h in ((.34,22),(.5,22),(.66,44)):
        q=hard.on_wedge(helm,1930,u,34)
        block(chrome,q.x,q.y,q.z,7,h,12,0,0,'Stroke')

    for side in (1,-1):
        yoke(side,soot,None,72,200,1650)
        on('shoulder',side)
        # Shoulder walls: slabs that hang outside, layered like a torn stack.
        for j,(m,o,lo,hi) in enumerate(((slab,0,1340,1840),(mirror,46,1420,1900),(violet_ if side<0 else grey,92,1500,1800))):
            x=430+o
            edged(m,chrome,[(x-40,hi-70,-150+j*22),(x+30+j*26,hi+(110,70,20)[j],-60),(x-10,hi-90,170-j*20),(x-10,lo+130,170-j*24),(x-44,lo-60,40),(x-10,lo+90,-140+j*22)],34,(3,4) if j else (3,),'Shoulder wall',18)
        shoulder_arm(side,soot,slab,74)
        shell(mirror if side>0 else slab,[(-300,84,94,0,-6,-.2,3.0),(-120,104,112,0,0,-.3,3.2),(0,100,108,0,0,0,3.0)],0,1,7,20,name='Arm plate')
        on('lowerarm',side)
        pin(chrome,0,0,0,56,170,'x',12,'Elbow')
        prow(slab,[(-340,58,74,-62),(-210,84,104,-86),(-50,102,120,-100),(56,60,80,-60)],'Forearm')
        edged(mirror,chrome,[(118,60,-90),(124,70,70),(130,-120,130),(126,-330,110),(120,-390,-10),(118,-250,-110)],26,(2,3,4),'Forearm shell')
        hard.piston(slab,chrome,(-60,20,-100),(-40,-330,-84),20)
        if side>0:
            for z,l in ((-58,430),(58,520)):
                blade(mirror,[(20,-260,z*.8),(24,-420,z*1.2),(18,-330-l*.7,z*1.3),(0,-330-l,z*.9)],[84,112,96,8],34,(0,0,1),'Cutter')
                blade(chrome,[(22,-400,z*1.2+math.copysign(50,z)),(18,-330-l*.7,z*1.3+math.copysign(44,z)),(0,-330-l,z*.9)],[5,16,3],18,(0,0,1),'Ground edge')
        else: talons(chrome,slab,-340,3,300,40,90)
        block(soot,0,-320,0,130,70,170,18,0,'Wrist')
    for side in (1,-1):
        leg(side,soot,soot,chrome,132,96,2)
        on('lowerleg',side)
        prow(slab,[(-456,72,86,-84),(-300,96,124,-112),(-110,124,154,-132),(10,96,130,-90)],'Pillar',.7)
        edged(mirror if side>0 else violet_,chrome,[(-60,60,150),(18,190,128),(74,70,150),(92,-90,176),(56,-330,146),(4,-450,112),(-66,-290,156)],30,(4,5),'Shin shell')
        for x in (-108,108): hard.piston(soot,chrome,(x,10,-60),(x*.7,-430,-50),17)
        on('upperleg',side)
        prow(slab,[(-440,96,120,-100),(-240,124,152,-130),(-40,136,150,-140),(30,110,110,-110)],'Thigh shell',.7)
        edged(violet_ if side>0 else mirror,chrome,[(-70,-40,160),(80,-60,160),(90,-260,166),(20,-380,140),(-72,-300,162)],26,(2,3),'Thigh plate')
        on('foot',side)
        sabaton(slab,chrome,100,210,-140,90)
        shard(mirror,[(-90,-30,150),(90,-30,150),(76,30,60),(-76,30,60)],22,'Foot plate')
