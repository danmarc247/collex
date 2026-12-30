"""Sector I, the Ochre Sovereign: a wall that walks. A tall curved slab stands behind its head, cut across into slices that
have slid sideways like a torn picture; one cut still burns. The slice that is missing is its right forearm, too heavy for
the body: the clips strike with that arm and the weight of the game hauls it. The head is a smooth mask without a face, cut
and shifted in the same way. Between the shells is only frame, cable and darkness. Loaded by principals.py.
"""
def ochre(key):
    global frame
    # Black, grey and cold slate of the Zone palettes of Sector I, or the same hue lighter or darker. Colour is light only.
    soot=paint('Soot rubber','202428',.84,.02)
    cloth=paint('Soot cloth','23272b',.95,0)
    plate=paint('Midnight plate','2a2f34',.5,.3)
    slate=paint('Blue slate plate','313c46',.52,.22)
    shell_=paint('Midnight shell','3b4046',.42,.1)
    ash=paint('Ash shell','6a7077',.5,.06)
    steel=paint('Worn steel','4a5056',.42,.8)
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
    shell(shell_,[(930,96,128,0,4,-.12,.12),(1010,166,134,0,4,-.46,.46),(1084,204,132,0,0,-1.0,1.0),(1130,196,122,0,-2,-1.2,1.2)],0,0,8,20,name='Pelvis')
    for s in (-1,1):
        lathe(steel,(s*176,1040,-10),(s,0,0),[(0,66),(26,64),(34,40)],10,'Hip bearing')
        shell(plate if s>0 else slate,[(700,150,150,s*96,-10,*sorted((s*.55,s*1.7))),(880,176,170,s*76,-8,*sorted((s*.35,s*2.1))),(1090,170,150,s*56,-6,*sorted((s*.5,s*2.0)))],0,0,8,20,True,'Hip plate')
    hard.ribbons(cloth,[(1120,150,110,-10),(860,214,176,-30),(520,250,226,-62),(230,268,256,-92)],(2.2,2.62,3.05,3.5,4.0),(112,126,132,120,98),(.7,.98,.82,1.04,.58),None,9)

    on('spine')
    loft(soot,[(1150,86,72,0,-18),(1290,74,62,0,-22),(1450,120,84,0,-22)],12)
    for i,m in enumerate((plate,steel,plate,slate)):
        shell(m,[(1120+i*66,84-i,78,0,-4,-.2,.2),(1156+i*66,100-i*3,90,0,-6,-.62,.62),(1204+i*66,98-i*2,84,0,-6,-.86,.86)],0,0,6,14,name='Belly plate')
    for s in (-1,1):
        hard.piston(steel,nickel,(s*92,1150,30),(s*158,1452,40),17)
        calm.loom(soot,steel,[(s*70,1130,-60),(s*118,1290,-84),(s*104,1460,-70)],2,18,(s*12,0,-16))

    on('chest')
    loft(soot,[(1420,112,78,0,-26),(1530,176,112,0,-34),(1670,224,118,0,-44),(1780,150,96,0,-50)],14,name='Core')
    # Where the right shell is gone: three flat slats at one slant, like rows of a picture that stayed. Behind them it is dark.
    for i,(a,b,m) in enumerate(((-196,-22,plate),(-168,14,slate),(-206,-40,plate))):
        y=1476+i*50
        shard(m,[(a,y-6,64+i*12),(b,y-24,112+i*12),(b,y+10,116+i*12),(a,y+26,68+i*12)],26,'Slat')
    # Left shell whole, right shell broken off short.
    shell(shell_,[(1476,200,152,0,-14,.12,.86),(1560,250,178,0,-18,.10,1.3),(1680,300,184,0,-26,.09,1.5),(1770,286,158,0,-36,.14,1.42),(1826,204,120,0,-44,.34,1.3)],0,0,10,26,name='Breast')
    shell(plate,[(1610,276,182,0,-22,-1.18,-.32),(1690,300,184,0,-26,-1.5,-.15),(1770,286,158,0,-36,-1.42,-.2),(1826,204,120,0,-44,-1.3,-.4)],0,0,7,26,name='Breast')
    for j,(a,y) in enumerate(((-.5,1590),(-.78,1572),(-1.02,1604))):
        shard(nickel if j==1 else plate,[(274*sin(a-.1),y+34,176*cos(a-.1)),(274*sin(a+.1),y+30,176*cos(a+.1)),(262*sin(a),y-46-j*12,170*cos(a))],16,'Torn rim')
    shell(shell_,[(1500,214,150,0,-40,1.9,4.38),(1640,292,178,0,-50,1.75,4.53),(1770,286,160,0,-52,1.8,4.48),(1834,190,110,0,-56,2.0,4.3)],0,0,8,24,name='Back shell')
    # The neck: plates that overlap, sunk between two collar walls.
    for i in range(3):
        shell(slate if i%2 else plate,[(1716+i*40,112-i*12,104-i*10,0,6+i*17,-2.2,2.2),(1766+i*40,104-i*12,96-i*10,0,10+i*17,-2.4,2.4)],0,0,8,13,name='Neck plate')

    # --- The wall. From below: bottom, top, from, to, slide, slant. One slice is missing: it is the right forearm.
    # It leans back and its ends come round the body, so that its face shows from above and from the side as well.
    wall=[(820,990,2.58,3.70,.07,24,30),(990,1206,2.22,3.98,-.09,-18,-34),(1206,1400,2.14,4.04,.11,30,40),(1400,1560,2.12,4.10,-.06,-10,-24),
        (1640,1800,2.08,4.12,.15,20,34),(1800,1990,2.10,4.16,-.10,-26,-30),(1990,2236,2.24,3.96,.12,0,26)]
    whole=frame
    tilt(.46,1080,-430)
    slices([plate,mirror,slate,plate,mirror,shell_,mirror],wall,690,350,-130,56,7,12,[(4,.08,.50,ember),(1,.60,.92,ember)],'Wall slice')
    # Rows that tore out of the wall and hang a hand's breadth beside it.
    for x,y,w,h,z,m in ((566,1880,96,44,-236,shell_),(650,1900,52,30,-220,mirror),(574,1700,60,36,-240,mirror),(-572,1720,90,36,-236,plate),(-650,1706,44,24,-220,shell_),(-560,1330,66,34,-230,slate)):
        shard(m,[(x-w/2,y-h/2,z),(x+w/2,y-h/2,z+20),(x+w/2-8,y+h/2,z+20),(x-w/2+10,y+h/2,z)],34,'Torn row')
    frame=whole
    for s in (-1,1):
        for y in (1440,1700): hard.piston(steel,nickel,(s*120,y,-170),(s*230,y+(y-1400)*.1,-560-(y-1400)*.45),24)
        # Bare rails run through the gap where the slice is gone.
        horn(steel,[(s*250,1490,-600),(s*262,1590,-660),(s*250,1690,-700)],[17,17,17],6,'Rail')
        cable(soot,[(s*70,1500,-170),(s*150,1400,-400),(s*170,1620,-620)],20,6,3)
    # --- The head: a smooth mask, cut twice across and shifted. The slice with the eyes is gone; one line burns in the dark.
    on('head')
    sink(20,70)
    def cut(rows,dx,name): calm.hull(mask_,[(y,w,d,x+dx,z,*r) for y,w,d,x,z,*r in rows],18,.98,name)
    calm.hull(soot,[(1740,56,66,0,34),(1800,64,82,0,36),(1900,70,92,0,26),(1990,72,96,0,10)],12,.95,'Dark')
    cut([(1736,24,26,0,112),(1752,46,56,0,92),(1788,64,84,0,68),(1828,76,100,0,54)],-13,'Mask, chin')
    cut([(1840,80,105,0,51),(1866,84,112,0,46)],24,'Mask, mouth')
    cut([(1922,90,124,0,34,-8,0),(1950,94,130,0,28),(1998,92,126,0,16),(2040,78,106,0,2),(2068,52,72,0,-10),(2080,22,32,0,-16)],-8,'Mask, brow')
    # What is left of the missing slice: a splinter at one temple.
    shard(mask_,[(74,1884,86),(96,1884,30),(92,1914,28),(84,1908,72)],14,'Splinter')
    calm.slot(ember,(-52,1890,126),(34,1896,132),10,14)
    blade(steel,[(0,1868,150),(0,1896,120),(0,1924,146)],[8,6,8],10,(1,0,0),'Bridge')
    for s in (-1,1): calm.loom(soot,steel,[(s*44,1930,-84),(s*78,1860,-150),(s*84,1780,-168),(s*66,1710,-120)],2,15,(s*12,-8,10))

    # --- Shoulders and arms
    for side in (1,-1):
        yoke(side,soot,None,76,190,1650)
        shoulder_arm(side,soot,steel,80)
    # Left: one great calm cap. Right: a bare frame, its cap is gone, so the arm hangs in its struts.
    on('upperarm',1)
    calm.hull(shell_,[(-116,84,112,58,-6,0,-16),(-30,116,138,36,-4,-10,-10),(60,122,142,14,-8,0,26),(112,92,104,-12,-14,0,40),(136,34,40,-30,-16,0,12)],16,.8,'Shoulder')
    shell(plate,[(-206,100,120,34,0,.1,2.9),(-130,118,138,44,0,-.2,3.2)],0,1,10,18,name='Shoulder, lower leaf')
    shell(slate,[(-310,84,96,8,0,.2,2.7),(-196,100,112,8,0,0,3.0)],0,1,8,18,name='Arm plate')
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
    # Nearly flat, and every slice of another width: a bent slab with bands would be a drum.
    slab=[(-720,-560,1.20,1.86,-.07,56),(-560,-300,1.10,2.06,.09,-34),(-300,-90,1.16,1.94,-.10,26),(-90,200,1.22,2.02,.08,0)]
    slices([bright,mirror,shell_,mirror],slab,600,640,0,64,4,16,[(1,.12,.62,ember)],'Slab slice',-400)
    for z in (-120,120): horn(steel,[(60,40,z*.4),(118,-10,z),(120,-260,z),(60,-330,z*.4)],[20,18,18,20],6,'Fork')
    for x,y,z,w,h,m in ((150,-606,330,46,34,bright),(120,-586,400,24,20,shell_),(160,-210,-340,50,32,shell_)):
        shard(m,[(x,y-h/2,z-w),(x+14,y-h/2+8,z+w),(x+14,y+h/2,z+w),(x,y+h/2-10,z-w)],26,'Torn row')
    # The lower cut is the weapon: a bare broken edge under the slab.
    for z,h in ((190,54),(108,92),(20,60),(-66,104),(-146,46)):
        shard(nickel,[(160,-716,z-44),(160,-704,z+44),(152,-712-h,z+16)],30,'Broken edge')
    calm.loom(soot,steel,[(-52,90,70),(-96,-120,110),(-70,-320,90),(-30,-430,60)],2,18,(-14,0,14))

    # Left forearm: a human arm, too long, with fingers like needles.
    on('lowerarm',1)
    pin(steel,0,0,0,52,136,'x',14,'Elbow')
    horn(soot,[(0,10,0),(6,-120,6),(4,-330,4)],[54,60,38],10,'Forearm')
    shell(shell_,[(-318,48,56,4,2,-.5,2.2),(-220,74,82,6,4,-.95,2.7),(-100,90,98,6,0,-1.05,2.85),(-16,70,82,4,-6,-.7,2.5)],0,0,12,18,name='Gauntlet')
    shell(ash,[(-150,96,104,8,2,.4,1.9),(-60,102,108,8,0,.2,2.2),(20,84,92,6,-4,.5,1.9)],0,0,8,16,name='Gauntlet, upper leaf')
    calm.cord(soot,(-52,20,40),(-40,-320,34),14,(-34,0,26))
    talons(nickel,soot,-332,4,330,24,96)

    # --- Legs
    for side in (1,-1):
        limb_leg(side,soot,soot,steel,112,82)
        calm.thigh_shell(shell_ if side>0 else plate,1.34)
        shell(slate,[(-330,112,130,2,6,.9,2.2),(-160,132,148,0,0,.8,2.5),(-60,128,140,0,0,1.0,2.3)],0,0,7,16,name='Outer thigh')
        on('lowerleg',side)
        shell(plate if side>0 else shell_,[(-446,66,80,3,-14,-.7,.7),(-310,92,112,2,-14,-1.25,1.45),(-150,108,130,0,-10,-1.5,1.75),(-34,84,120,0,2,-.9,.9)],0,0,8,20,name='Shin shell')
        calm.hull(mirror if side>0 else ash,[(-60,46,30,0,96),(-6,72,46,0,96),(64,62,42,0,86),(104,28,22,0,74)],12,.9,'Knee cap')
        shell(slate,[(-420,64,80,0,-26,2.3,3.98),(-240,92,112,0,-40,2.1,4.18),(-90,86,104,0,-30,2.3,3.98)],0,0,8,16,name='Calf')
        for x in (-30,30): hard.piston(steel,nickel,(x,-20,-96),(x*.8,-420,-92),14)
        on('foot',side)
        boot(soot,plate,66,226,-112,78)
        shell(shell_,[(-112,66,196,2,32,-.7,.7),(-66,66,140,2,22,-1.0,1.0),(4,62,88,0,6,-1.0,1.0)],0,0,8,18,name='Instep')
