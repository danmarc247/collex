"""Outpost 04. Ticket press with a counterweighted display and a service spine."""
def ticket_press():
    begin('terminal_casing')
    block(grip,0,49,0,1880,98,930,35,name='Vibration bed')
    block(iron,0,138,0,1920,134,960,56,name='Cast shoe')
    block(ink,0,217,-25,1760,62,774,28)
    block(iron,0,660,-172,1330,850,338,62,name='Motor case')
    block(grip,0,674,-359,1150,706,60,24)
    for i in range(12):
        block(iron,0,384+i*50,-398,1020,23,58,8,name='Exhaust louvre')
    for s in (-1,1):
        x=s*761
        block(ink,x,795,-69,235,1180,532,56)
        block(bronze,x,675,195,150,830,70,25)
        block(bone if s<0 else iron,x,655,228,124,602,48,20)
        block(tin,s*890,735,-142,38,952,114,12)
        for y in (392,907):
            pin(grip,x,y,254,26,12,'z',8)
            pin(tin,x,y,262,12,10,'z',6)
        for z in (-393,393):
            pin(ink,x,202,z,48,26)
            pin(tin,x,219,z,27,18,'y',6)
        for i in range(3):
            block(grip,s*(444+i*66),661,12,52,760,87,16)
        pin(iron,0,653+s*210,36,151,72,'z',14)
        pin(grip,0,653+s*210,75,121,32,'z',14)
        pin(brass,0,653+s*210,95,71,20,'z',10)
    block(ink,-133,674,141,617,788,166,35,name='Feed magazine')
    block(iron,-133,672,225,554,710,53,24)
    for i in range(8):
        block(grip,-133,399+i*28,254,418,13,13,4)
    block(grip,-125,885,268,431,68,64,16)
    block(bone,-139,806,302,299,151,7,2,name='Uncollected receipt')
    for i in range(9):
        block(ink,-181,761+i*6,306,136+(i*29)%65,3,2)
    block(red,248,790,72,97,420,75,12)
    # Tilt in the same frame as the live 1520 x 1140 mm display.
    c,t=cos(-.34),sin(-.34)
    def face(m,x,y,z,w,h,d,b=5):
        a,r=w/2,h/2
        ring=[(-a+b,-r),(a-b,-r),(a,-r+b),(a,r-b),(a-b,r),(-a+b,r),(-a,r-b),(-a,-r+b)]
        verts=[(u,v*c-k*t,v*t+k*c) for k in (-d/2,d/2) for u,v in ring]
        part('Switchboard',m,(x,1720+y*c-z*t,80+y*t+z*c),verts,skin(8,2))
    face(ink,0,0,-153,1798,1330,273,85)
    face(grip,0,0,-14,1600,1220,20,20)
    face(iron,0,0,-306,1350,1040,65,68)
    face(ink,0,0,-347,580,980,42,38)
    for i in range(13):
        face(iron,0,i*60-360,-379,495,22,44)
    for s in (-1,1):
        face(iron,s*825,0,0,108,1164,62,13)
        face(bone if s>0 else iron,s*895,81,-74,74,984,272,26)
        face(iron,0,s*626,3,1630,87,72,20)
        for i in range(10):
            face(grip,s*827,i*31+173,33,73,14,9,3)
        face(red,s*827,-470,33,61,125,14,6)
        for i in range(3):
            face(tin,s*827,-512+i*41,42,42,10,8,2)
        face(bronze,s*515,0,-351,77,895,36,24)
        for i in range(6):
            face(ink,s*515,i*148-370,-374,118,36,26)
    face(grip,0,626,43,1230,55,18,8)
    face(ink,0,-635,73,1210,97,118,26)
    for i in range(17):
        face(tin if i==0 else red if i==16 else iron,i*65-520,-638,143,54,49,34,8)
    begin('terminal_beacon')
    for i in range(9):
        face(lens,i*130-520,626,55,115,13,9,4)
ticket_press()
