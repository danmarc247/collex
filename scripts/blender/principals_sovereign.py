"""The last arena, the Pale Sovereign: the largest of the pale court. Smooth white shells close over ribs and black cloth, one red cut
runs from the brow to the breastbone. Behind it stands a broken ring of blades. The chest is open and holds an empty hook.
Loaded by principals.py.
"""
def sovereign(key):
    # Values of the palette of the finale, as in figures_finale.py. One red cut.
    mourning=paint('Mourning cloth','33353b',.94,0)
    soot=paint('Rubber','232428',.7,.04)
    gunmetal=paint('Gunmetal','505257',.42,.6)
    grey=paint('Grey ceramic','8f939b',.5,.03)
    ceramic=paint('Court ceramic','d2d4d9',.24,.04)
    chalk=paint('Pale cloth','a9adb5',.9,0)
    steel=paint('Bright steel','a9adb5',.34,.85)
    lacquer=paint('Black lacquer','2b2c31',.3,.12)
    lamp=paint('Red cut','a84a58',.3,0,1)
    principal(key)
    on('hips')
    loft(soot,[(960,60,58,0,0),(1030,112,86,0,0),(1110,106,78,0,-4),(1200,60,50,0,-12)],12,name='Pelvis')
    for s in (-1,1): shell(ceramic,[(860,128,112,0,-4,*sorted((s*.5,s*.9))),(980,150,118,0,-4,*sorted((s*.34,s*1.7))),(1090,138,104,0,-6,*sorted((s*.3,s*2.2))),(1160,110,86,0,-8,*sorted((s*.4,s*2.4)))],0,1,8,16,name='Hip shell')
    rows=[(1150,96,78,-8),(880,170,150,-30),(580,226,222,-70),(280,262,286,-124),(70,280,330,-170)]
    a=(1.0,1.42,1.85,2.25,2.62,2.98,3.34,3.7,4.06,4.46,4.88,5.3)
    hard.ribbons(mourning,rows,a,(72,84,90,96,100,108,104,100,96,90,84,70),(.6,.86,.74,1,.84,1.04,1,.86,1,.76,.88,.56),lambda j:(mourning,chalk,mourning,mourning,soot,mourning)[j%6],10)
    on('spine')
    loft(soot,[(1180,46,42,0,-20),(1300,38,38,0,-24),(1440,64,50,0,-20)],9,name='Waist')
    for i in range(5): lathe(gunmetal if i%2 else grey,(0,1190+i*50,-20),(0,1,0),[(0,40),(8,60+i*3),(24,60+i*3),(32,42)],12,'Vertebra')
    for s in (-1,1):
        hard.piston(gunmetal,steel,(s*62,1176,-50),(s*96,1450,-56),13)
        cable(soot,[(s*66,1160,30),(s*60,1300,44),(s*100,1460,40)],12,6,3)
    on('chest')
    loft(soot,[(1400,66,52,0,-20),(1500,118,70,0,-34),(1640,150,76,0,-50),(1760,110,64,0,-50),(1850,54,48,0,-30)],12,name='Core')
    hard.cage(grey,[(1424,1462,118,92,-14),(1476,1520,138,104,-18),(1528,1578,150,110,-22)],13,.30,2.7)
    # One smooth breast, opened down the middle: the halves stand apart like doors.
    for s in (-1,1):
        q=lambda lo,hi:tuple(sorted((s*lo,s*hi)))
        shell(ceramic,[(1490,142,118,s*10,-14,*q(.52,1.0)),(1560,186,138,s*12,-16,*q(.34,1.42)),(1650,214,146,s*12,-20,*q(.27,1.66)),(1740,206,124,s*8,-24,*q(.25,1.6)),(1810,150,86,s*2,-28,*q(.3,1.4))],0,1,14,20,True,'Breast shell')
        shell(ceramic if s>0 else grey,[(1500,190,150,0,-30,*q(1.9,2.5)),(1640,216,166,0,-36,*q(1.8,2.8)),(1780,176,130,0,-40,*q(1.8,2.9))],0,1,8,18,name='Back shell')
        blade(lacquer,[(s*36,1780,96),(s*44,1650,128),(s*46,1540,124)],[4,11,3],14,(1,0,0),'Lip')
    # What is inside: a bar and an empty hook.
    rod(gunmetal,(-70,1742,66),(70,1742,66),8,8,8)
    horn(steel,[(0,1742,72),(2,1690,78),(16,1650,96),(2,1624,112),(-16,1644,118)],[7,7,7,6,3],6,'Hook')
    blade(lamp,[(0,1830,70),(0,1802,90),(0,1776,92)],[4,9,3],16,(1,0,0),'Cut')
    # The ring: blades that point away from the head like the strokes of a clock. A quarter is gone.
    ring=((-2.62,300,.7),(-2.3,430,1),(-1.98,520,.8),(-1.68,430,1.1),(-1.40,560,.9),(-1.12,400,1),(-.84,430,.8),(-.56,300,1),(-.28,330,.8),(0,290,1.1),(.28,320,.8),(1.12,520,1),(1.42,400,.8),(1.72,600,1.1),(2.02,380,.9),(2.36,480,1))
    for i,(a,l,w) in enumerate(ring):
        d=Vector((sin(a),cos(a),0)); o=Vector((0,1770,-190))
        r0=150+(i%3)*14
        # Upright blades end at the crown, so that the figure keeps its height.
        l=min(l,(2078-1770)/max(d.y,.01)-r0) if d.y>.5 else l
        blade(ceramic if i%3 else gunmetal,[tuple(o+d*r0),tuple(o+d*(r0+l*.3)+Vector((0,0,-14))),tuple(o+d*(r0+l*.75)+Vector((0,0,-30))),tuple(o+d*(r0+l)+Vector((0,0,-30)))],[12,34*w,24*w,2],16,(d.y,-d.x,.2),'Ring blade')
        if i%2==0: rod(gunmetal,tuple(Vector((0,1690,-110))+d*60),tuple(o+d*(r0+10)),7,5,5)
    for lo,hi in ((-2.7,-.1),(1.05,2.45)):
        pts=[(172*sin(lo+(hi-lo)*k/9),1770+172*cos(lo+(hi-lo)*k/9),-196) for k in range(10)]
        blade(gunmetal,pts,[6]+[20]*8+[4],16,(0,0,1),'Ring')
    hard.gorget(ceramic,soot,1880,146,1726,40)

    on('head')
    sink(-6,46)
    face=[(1690,6,196,120),(1760,40,204,30),(1850,64,192,-50),(1940,68,158,-90),(2020,48,100,-104),(2064,14,30,-96)]
    hard.wedge(soot,face,'Skull')
    # Smooth and blank. No seam but the cut; the right cheek is missing.
    hard.mask(ceramic,face,[(1702,.1),(1770,1.02),(1850,1.05),(1940,1.03),(2020,.92),(2052,.16)],12,16,2)
    hard.mask(ceramic,face,[(1830,-.1),(1862,-1.05),(1940,-1.03),(2020,-.92),(2052,-.16)],12,16,2)
    hard.mask(gunmetal,face,[(1702,-.1),(1764,-.96),(1840,-1.02),(1812,-.1)],7,14,0)
    hard.slit(lamp,face,1890,0,270,11,0,10)
    for side in (1,-1):
        yoke(side,soot,None,46,110,1650)
        on('shoulder',side)
        # Long smooth shoulder shells that end in a point.
        for j,(m,y,l) in enumerate(((ceramic,1830,430 if side>0 else 380),(grey if side<0 else ceramic,1764,360),(gunmetal,1712,300))):
            tent(m,(110,y,-20),(130+l,y-40-j*20,-60),(116,y-84,120),(110+l*.72,y-140,96),(116,y-80,-150),(110+l*.72,y-136,-130),'Shoulder shell')
        shoulder_arm(side,soot,gunmetal,44)
        shell(ceramic if side>0 else grey,[(-306,42,48,0,-4,.3,2.8),(-160,58,64,0,0,-.1,3.2),(0,64,70,0,0,-.2,3.2),(40,54,60,0,0,.2,2.8)],0,1,8,14,name='Arm shell')
        on('lowerarm',side)
        pin(gunmetal,0,0,0,32,80,'x',10,'Elbow')
        horn(soot,[(0,6,0),(8,-140,4),(2,-340,0)],[34,40,26],8,'Forearm')
        shell(ceramic,[(-300,38,46,0,0,-.2,2.9),(-150,56,64,0,0,-.6,3.2),(-20,58,66,0,0,-.4,3.2),(50,46,54,0,0,.4,2.7)],0,1,8,14,True,'Forearm shell')
        blade(lacquer,[(56,30,20),(62,-130,30),(44,-290,22)],[3,8,2],10,(0,0,1),'Seam')
        if side<0:
            # The lance: longer than the arm, laid along it.
            blade(steel,[(30,330,-150),(44,80,-90),(34,-380,0),(10,-900,60)],[6,60,70,2],22,(0,.12,1),'Lance')
            blade(ceramic,[(54,250,-130),(62,40,-84),(52,-330,-10),(34,-560,20)],[4,40,40,3],20,(0,.12,1),'Lance shell')
        for z,l in ((-32,300),(-11,410),(11,380),(32,280)) if side>0 else ((-24,180),(6,220),(30,170)):
            horn(steel,[(2,-330,z*.7),(16,-330-l*.36,z*1.2),(4,-330-l*.72,z*1.5+20),(-30,-330-l,z*1.6+60)],[10,10,7,1.4],6,'Finger')
    for side in (1,-1):
        limb_leg(side,soot,soot,gunmetal,68,46)
        on('upperleg',side)
        shell(ceramic if side>0 else grey,[(-400,50,60,4,8,-.4,.9),(-250,72,82,2,4,-.8,1.9),(-90,84,96,0,0,-1,2.4),(10,78,90,-4,0,-.6,2.4)],0,1,8,14,name='Thigh shell')
        on('lowerleg',side)
        shell(ceramic,[(-456,38,44,2,-22,-1.0,1.0),(-300,54,64,0,-14,-1.3,1.4),(-120,64,76,0,-8,-1.4,1.5),(20,56,72,0,4,-1.0,1.1),(100,30,60,0,14,-.5,.6)],0,1,8,14,name='Shin shell')
        hard.piston(gunmetal,steel,(0,-30,-60),(0,-430,-64),12)
        on('foot',side)
        sabaton(gunmetal,steel,46,210,-74,72)
