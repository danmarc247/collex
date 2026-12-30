"""Sector I, the Ochre Sovereign: a wall that walks. A tall curved slab stands behind its head, cut across into slices that
have slid sideways like a torn picture; one cut still burns. The slice that is missing is its right forearm, too heavy for
the body: the clips strike with that arm and the weight of the game hauls it. The head is a smooth mask without a face, cut
and shifted in the same way. Between the shells is only frame, cable and darkness. Loaded by principals.py.
"""
def ochre(key):
    # Black, grey and cold slate of the Zone palettes of Sector I, or the same hue lighter or darker. Colour is light only.
    soot=paint('Soot rubber','2b2f34',.84,.02)
    cloth=paint('Soot cloth','2f3338',.95,0)
    plate=paint('Midnight plate','3b4046',.5,.3)
    slate=paint('Blue slate plate','44525e',.52,.22)
    shell_=paint('Midnight shell','5c6269',.42,.1)
    ash=paint('Ash shell','8b9096',.5,.06)
    steel=paint('Worn steel','5a6066',.42,.8)
    nickel=paint('Chipped steel','9aa3ab',.34,.85)
    # The three polished parts: the mask, the great cut slice of the wall and the slab of the arm.
    mask_=paint('Polished dome','a9aeb4',.14,0)
    mirror=paint('Polished midnight','474e56',.14,0)
    bright=paint('Polished ash','9ba1a7',.14,0)
    ember=paint('Ochre seam','b88a46',.3,0,1)
    principal(key)

    # --- Trunk: a narrow frame under two calm shells that do not meet
    on('hips')
    loft(soot,[(944,60,60,0,-4),(1000,150,104,0,-6),(1076,172,112,0,-8),(1140,130,92,0,-12),(1200,96,74,0,-14)],14)
    shell(shell_,[(930,96,128,0,4,-.12,.12),(1010,166,134,0,4,-.46,.46),(1084,204,132,0,0,-1.0,1.0),(1130,196,122,0,-2,-1.2,1.2)],0,0,12,20,name='Pelvis')
    for s in (-1,1):
        lathe(steel,(s*176,1040,-10),(s,0,0),[(0,66),(26,64),(34,44),(20,26)],14,'Hip bearing')
        shell(plate if s>0 else slate,[(700,150,150,s*96,-10,*sorted((s*.55,s*1.7))),(880,176,170,s*76,-8,*sorted((s*.35,s*2.1))),(1090,170,150,s*56,-6,*sorted((s*.5,s*2.0)))],0,0,8,20,True,'Hip plate')
    hard.ribbons(cloth,[(1120,150,110,-10),(860,214,176,-30),(520,250,226,-62),(230,268,256,-92)],(2.2,2.62,3.05,3.5,4.0),(112,126,132,120,98),(.7,.98,.82,1.04,.58),None,9)

    on('spine')
    loft(soot,[(1150,86,72,0,-18),(1290,74,62,0,-22),(1450,120,84,0,-22)],12)
    for i in range(3):
        for s in (-1,1): blade(nickel if i==1 else steel,[(s*12,1272+i*62,74),(s*96,1284+i*64,44),(s*108,1330+i*64,-50)],[20,32,12],22,(0,1,0),'Hoop')
    for i,m in enumerate((plate,steel,plate,slate)):
        shell(m,[(1120+i*66,84-i,78,0,-4,-.2,.2),(1156+i*66,100-i*3,90,0,-6,-.62,.62),(1204+i*66,98-i*2,84,0,-6,-.86,.86)],0,0,6,14,name='Belly plate')
    for s in (-1,1):
        hard.piston(steel,nickel,(s*92,1150,30),(s*158,1452,40),17)
        calm.loom(soot,steel,[(s*70,1130,-60),(s*118,1290,-84),(s*104,1460,-70)],3,13,(s*12,0,-16))

    on('chest')
    loft(soot,[(1420,112,78,0,-26),(1530,176,112,0,-34),(1670,224,118,0,-44),(1780,150,96,0,-50)],14,name='Core')
    # Ribs of frame in the open middle; behind them it is dark.
    for i in range(5):
        for s in (-1,1): horn(steel if i%2 else nickel,[(s*18,1470+i*56,92+i*8),(s*92,1482+i*58,86+i*9),(s*176,1520+i*54,20+i*4)],[9,15,10],6,'Rib')
    column(steel,[(0,1450,-130),(0,1540,-158),(0,1630,-178),(0,1720,-190)],(40,46),plate,60)
    # Left shell whole, right shell broken off short.
    shell(shell_,[(1476,200,152,0,-14,.12,.86),(1560,250,178,0,-18,.10,1.3),(1680,300,184,0,-26,.09,1.5),(1770,286,158,0,-36,.14,1.42),(1826,204,120,0,-44,.34,1.3)],0,0,14,26,name='Breast')
    shell(plate,[(1610,276,182,0,-22,-1.18,-.32),(1690,300,184,0,-26,-1.5,-.15),(1770,286,158,0,-36,-1.42,-.2),(1826,204,120,0,-44,-1.3,-.4)],0,0,12,26,name='Breast')
    for j,(a,y) in enumerate(((-.5,1590),(-.78,1572),(-1.02,1604))):
        shard(nickel if j==1 else plate,[(274*sin(a-.1),y+34,176*cos(a-.1)),(274*sin(a+.1),y+30,176*cos(a+.1)),(262*sin(a),y-46-j*12,170*cos(a))],16,'Torn rim')
    shell(shell_,[(1500,214,150,0,-40,1.9,4.38),(1640,292,178,0,-50,1.75,4.53),(1770,286,160,0,-52,1.8,4.48),(1834,190,110,0,-56,2.0,4.3)],0,0,14,24,name='Back shell')
    # The neck: plates that overlap, sunk between two collar walls.
    for i in range(4):
        shell(slate if i%2 else plate,[(1716+i*30,112-i*9,104-i*8,0,6+i*13,-2.3,2.3),(1758+i*30,104-i*9,96-i*8,0,10+i*13,-2.5,2.5)],0,0,12,13,name='Neck plate')

    # --- The wall. From below: bottom, top, half width, half depth, centre z, from, to, slide
    wall=[(1230,1392,392,262,-92,2.52,3.74,.02),(1392,1520,430,290,-96,2.32,3.96,.13),(1520,1682,452,306,-98,2.16,4.14,-.10),
        (1682,1790,462,312,-100,2.10,4.20,.20),(1790,1938,462,312,-100,2.12,4.16,-.17),(1938,2030,452,304,-100,2.22,4.08,.24),(2030,2140,436,292,-98,2.40,3.92,-.05)]
    slices([plate,slate,shell_,plate,mirror,slate,ash],wall,58,14,18,'Wall slice',[(3,.10,.52,ember),(1,.62,.80,ember)])
    for s in (-1,1):
        for y in (1500,1760): hard.piston(steel,nickel,(s*120,y,-170),(s*212,y+30,-352),24)
        calm.loom(soot,steel,[(s*70,1500,-170),(s*150,1420,-330),(s*190,1560,-364)],4,15,(s*16,-6,8))
    # Rows that tore out of the wall and hang a hand's breadth beside it.
    for x,y,w,h,z,m in ((470,1868,96,40,-150,mirror),(556,1884,54,30,-140,plate),(496,1734,70,34,-120,slate),(-486,1980,84,34,-160,slate),(-560,1968,40,24,-150,ash),(-476,1592,64,30,-150,shell_)):
        shard(m,[(x-w/2,y-h/2,z),(x+w/2,y-h/2,z+20),(x+w/2-8,y+h/2,z+20),(x-w/2+10,y+h/2,z)],34,'Torn row')

    # --- The head: one smooth mask, cut twice across and shifted
    on('head')
    sink(28,66)
    def cut(m,rows,dx,name): calm.hull(m,[(y,w,d,x+dx,z,*r) for y,w,d,x,z,*r in rows],18,.96,name)
    calm.hull(soot,[(1748,54,70,0,34),(1810,70,92,0,34),(1900,86,112,0,18),(1980,80,104,0,4)],12,.95,'Skull')
    cut(mask_,[(1752,38,40,0,96),(1772,62,70,0,78),(1812,80,96,0,56),(1834,86,106,0,46)],-9,'Mask, chin')
    cut(mask_,[(1848,88,110,0,44),(1872,94,120,0,38),(1896,98,128,0,32)],19,'Mask, middle')
    cut(mask_,[(1914,101,134,0,28),(1950,105,140,0,20),(1996,99,132,0,8),(2034,78,104,0,-4),(2056,38,54,0,-12)],-6,'Mask, brow')
    # Brow and bridge: only enough form to be a face by outline.
    blade(mask_,[(-104,1936,96),(-50,1928,148),(-6,1922,166),(38,1928,152),(92,1938,96)],[14,20,16,20,14],16,(0,1,-.3),'Brow edge')
    slot(ember,(-58,1904,150),(26,1906,160),11,10)
    for s in (-1,1):
        lathe(soot,(s*84,1900,-4),(s,0,0),[(0,66),(24,66)],14,'Ear drum')
        lathe(shell_ if s>0 else plate,(s*106,1900,-4),(s,0,0),[(0,62),(18,58),(18,38),(4,32)],14,'Ear ring')
        calm.loom(soot,steel,[(s*60,1960,-92),(s*104,1900,-168),(s*100,1800,-176),(s*70,1720,-120)],3,12,(s*12,-8,10))

    # --- Shoulders and arms
    for side in (1,-1):
        yoke(side,soot,None,76,190,1650)
        shoulder_arm(side,soot,steel,80)
    # Left: one great calm cap. Right: a bare frame, its cap is gone, so the arm hangs in its struts.
    on('upperarm',1)
    calm.hull(shell_,[(-196,64,92,74,-8,0,0),(-110,132,152,46,-4,-8,-40),(10,160,166,24,-8,0,12),(98,138,130,0,-14,0,46),(142,58,54,-26,-16,0,14)],16,.86,'Shoulder')
    shell(slate,[(-300,92,104,4,0,.2,2.7),(-206,112,122,2,0,0,3.0),(-120,118,126,0,0,.2,2.9)],0,1,9,18,name='Arm plate')
    on('upperarm',-1)
    for z in (-70,64): horn(nickel if z>0 else steel,[(-40,120,z*.5),(70,128,z*1.2),(132,40,z*1.5),(112,-120,z*1.2),(64,-250,z)],[16,22,22,18,10],6,'Bare frame')
    shell(plate,[(-60,136,146,18,-6,.5,1.9),(50,150,152,12,-8,.35,2.2),(112,118,120,0,-12,.6,2.0)],0,0,8,22,True,'Torn cap')
    for x,z in ((-58,48),(-66,-10),(-44,-60)): cable(soot,[(x+20,60,z),(x-26,-110,z*1.2),(x+16,-300,z*.8)],15,7,3)
    hard.piston(steel,nickel,(86,-30,0),(70,-310,10),24)

    # Right forearm: the missing slice of the wall, cut twice, held by a fork.
    on('lowerarm',-1)
    pin(nickel,0,0,0,62,190,'x',16,'Elbow')
    horn(soot,[(0,0,0),(4,-160,4),(2,-420,0)],[64,70,52],10,'Core')
    for z in (-58,58): hard.piston(steel,nickel,(-24,30,z),(-20,-430,z*.9),26)
    slab=[(-706,-548,172,206,0,.30,2.84,-.05),(-548,-330,184,220,0,.14,3.00,.10),(-330,-60,184,220,0,.10,3.04,-.06),(-60,150,166,200,0,.34,2.70,.12)]
    slices([bright,mirror,shell_,slate],slab,44,12,20,'Slab slice',[(1,.16,.62,ember)])
    for x,y,z,w,h,m in ((206,-600,96,30,60,bright),(214,-420,-128,26,70,mirror),(220,-250,120,26,46,plate)):
        shard(m,[(x,y-h/2,z-w),(x+14,y-h/2+8,z+w),(x+14,y+h/2,z+w),(x,y+h/2-10,z-w)],26,'Torn row')
    # The lower cut is the weapon: a bare blunt edge under the slab.
    for a in (.55,1.05,1.57,2.1,2.6):
        shard(nickel,[(168*sin(a-.2),-690,202*cos(a-.2)),(168*sin(a+.2),-690,202*cos(a+.2)),(150*sin(a+.1),-752+20*abs(a-1.57),184*cos(a+.1)),(150*sin(a-.12),-740+26*abs(a-1.4),184*cos(a-.12))],30,'Broken edge')
    calm.loom(soot,steel,[(-52,90,70),(-96,-120,110),(-70,-320,90),(-30,-430,60)],3,15,(-14,0,14))

    # Left forearm: a human arm, too long, with fingers like needles.
    on('lowerarm',1)
    pin(steel,0,0,0,52,136,'x',14,'Elbow')
    horn(soot,[(0,10,0),(6,-120,6),(4,-330,4)],[54,60,38],10,'Forearm')
    shell(shell_,[(-318,48,56,4,2,-.5,2.2),(-220,74,82,6,4,-.95,2.7),(-100,90,98,6,0,-1.05,2.85),(-16,70,82,4,-6,-.7,2.5)],0,0,12,18,name='Gauntlet')
    shell(ash,[(-150,96,104,8,2,.4,1.9),(-60,102,108,8,0,.2,2.2),(20,84,92,6,-4,.5,1.9)],0,0,8,16,name='Gauntlet, upper leaf')
    calm.cord(soot,(-52,20,40),(-40,-320,34),14,(-34,0,26))
    hard.talons(nickel,soot,-332,4,330,24,96)

    # --- Legs
    for side in (1,-1):
        limb_leg(side,soot,soot,steel,112,82)
        calm.thigh_shell(shell_ if side>0 else plate,1.34)
        shell(slate,[(-330,112,130,2,6,.9,2.2),(-160,132,148,0,0,.8,2.5),(-60,128,140,0,0,1.0,2.3)],0,0,7,16,name='Outer thigh')
        on('lowerleg',side)
        shell(plate if side>0 else shell_,[(-446,66,80,3,-14,-.7,.7),(-310,92,112,2,-14,-1.25,1.45),(-150,108,130,0,-10,-1.5,1.75),(-34,84,120,0,2,-.9,.9)],0,0,12,20,name='Shin shell')
        calm.hull(mirror if side>0 else ash,[(-60,46,30,0,96),(-6,72,46,0,96),(64,62,42,0,86),(104,28,22,0,74)],12,.9,'Knee cap')
        shell(slate,[(-420,64,80,0,-26,2.3,3.98),(-240,92,112,0,-40,2.1,4.18),(-90,86,104,0,-30,2.3,3.98)],0,0,8,16,name='Calf')
        for x in (-30,30): hard.piston(steel,nickel,(x,-20,-96),(x*.8,-420,-92),14)
        on('foot',side)
        boot(soot,plate,82,216,-120,78)
        shell(shell_,[(-104,86,190,2,26,-.9,.9),(-50,78,140,2,20,-1.1,1.1),(6,70,96,0,6,-1.0,1.0)],0,0,8,18,name='Instep')
