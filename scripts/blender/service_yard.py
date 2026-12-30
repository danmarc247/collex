"""Equipment left behind by the set crew. Two states for each assembly, in millimetres."""
cement=paint('Cement','535453',.92,0)
timber=paint('Formwork','7b5b40',.79,.05)
enamel=paint('Kiln blue','304555',.4,.31)
def wheel(x,y,z,r):
    turned('Castor',grip,x,y,z,[(-34,r-12),(-21,r),(21,r),(34,r-12)],'z')
    pin(tin,x,y,z,r*.42,79,'z',8)
def dial(x,y,z,r):
    pin(ink,x,y,z,r,45,'z',16)
    pin(bone,x,y,z+23,r*.83,4,'z',16)
    block(red,x+r*.16,y+r*.25,z+28,6,r,3,0,-.55)
    for i in range(-3,4):
        a=i*.59
        block(iron,x+r*.68*sin(a),y+r*.68*cos(a),z+27,4,r*.18,3,0,-a)
def bezel(x,y,z,r,mat):
    turned('Aperture',ink,x,y,z,[(-91,r*.78),(-37,r),(12,r),(19,r*.84)],'z',16)
    pin(tin,x,y,z+18,r*.84,9,'z',16)
    pin(lens,x,y,z+26,r*.76,12,'z',16)
    pin(mat,x,y,z+34,r*.42,7,'z',16)
for v in [0,1]:
    face=patina if v else slate
    for hot in [False,True]:
        begin(('barrel_red' if hot else 'barrel')+str(v))
        turned('Pressure vessel',red if hot else enamel,0,0,0,[(6,267),(41,289),(785,289),(868,256),(884,229)],'y',18)
        for h in [20,265,641,849]:
            r=295 if h<800 else 274
            turned('Swage',iron if h!=641 else (bone if hot else ochre),0,h,0,[(-18,r-12),(-11,r),(11,r),(18,r-12)],'y',18)
        pin(ink,0,881,0,221,17,'y',18)
        pin(brass,126,906,34,41,38,'y',6)
        block(bone,0,490,287,145,86,9)
        ribs(ink,-54,499,294,6,42,6,11,10)
        if hot:
            for x in [-135,135]:
                block(grip,x,438,257,31,837,27,6)
                block(tin,x,388,273,46,87,18,6)
            dial(0,747,286,62)
        if v:
            hose(grip,[(126,928,33),(113,962,82),(26,967,221),(-127,861,274),(-139,523,272),(-145,341,264)],14,7)
            pin(tin,-151,343,266,25,60)
        else:pin(iron,-85,904,-136,53,24,'y',8)
    begin('dumpster'+str(v))
    for x,z in corners(752,393):wheel(x,96,z,94)
    block(ink,0,630,0,1630,940,870,24)
    for s in [-1,1]:
        block(face,0,634,454*s,1710,932,42,9)
        for i in range(6):block(iron,-749+i*300,644,487*s,57,937,42,7)
        block(face,843*s,656,0,68,952,933,16)
        pin(iron,875*s,906,0,52,124,'x')
    block(ink,0,1124,0,1830,67,1033,12)
    if v:
        for i in range(5):block(timber,-510+215*i,1193,-158+i*62,166,247+46*i,206,6,.35*i)
    else:
        for i in range(8):block(grip,0,1177,-449+128*i,1797,61,119,8)
    block(ochre,-292,728,481,189,102,12)
    ribs(ink,-362,728,490,17,94,6,5,34,-.24)
    refit('dumpster',v)
    begin('telescreen'+str(v))
    block(iron,0,41,0,619,82,512,13)
    for x in [-146,146]:pin(ink,x,787,0,42,1543)
    screen(0,1674,0,1300,836,ice if v else tin)
    for i in range(17):block(ink,0,1674+(i-8)*42,96,1231,5,4)
    for j in range(4):hose(grip,[(j*41,1503,-79),(j*51,1062,-131),(j*29,788-j*33,-107),(-134,696,-20)],11)
    if v:
        block(iron,0,1631,126,42,822,41,5,.3)
        block(iron,-390,1561,118,39,727,46,4,-.17)
    else:bezel(0,2181,32,89,lens)
    begin('pipe'+str(v))
    turned('Manifold',bronze,0,450,0,[(-1020,135),(-795,162),(801,162),(1020,135)],'x',16)
    for x in [-980,-535,0,535,980]:
        pin(ink,x,450,0,201,57,'x',14)
        for j in range(8):pin(tin,x,450+173*sin(j*pi/4),173*cos(j*pi/4),11,81,'x',6)
        if abs(x)==535:
            block(iron,x,144,0,91,288,404,17)
            block(ink,x,26,0,171,52,527,9)
    pin(tin,0,695,0,43,196)
    if v:dial(0,788,50,128)
    else:
        for j in range(3):block(red,0,795,0,33,278,27,0,j*pi/3)
        pin(ink,0,795,0,38,72,'z')
    begin('cable_spool'+str(v))
    for z in [-308,308]:
        pin(timber if v else iron,0,550,z,550,48,'z',24)
        pin(ink,0,550,z,156,76,'z')
        pin(brass,0,550,z,81,98,'z')
        for j in range(8):
            a=pi*j/4
            block(ink,327*cos(a),550+327*sin(a),z,350,37,62,0,a)
    for j in range(13):pin(grip if j!=10 or v else bronze,0,550,-264+j*44,396+6*sin(j*3),40,'z',16)
    hose(ink,[(244,266,122),(417,133,91),(604,31,117),(771,31,226),(825,31,379)],28,8)
    if v:pin(tin,827,44,432,47,114,'z')
    begin('plywood_flat'+str(v))
    for x in [-800,0,800]:
        block(timber,x,1200,0,798,2400,47)
        block(cement,x,1196,27,791,2392,13)
        block(bronze,x,1195,-53,48,2390,64)
        hose(iron,[(x,1712,-48),(x,58,-798),(x,47,-46)],33,6)
        block(ink,x,55,-716,226,109,312,17)
    for y in [76,1081,2322]:block(iron,0,y,-96,2400,45,46)
    for i in range(4+v):
        block(grip,106*i-449,1575-i*228,37,11,292,5,0,(-.65 if i%2 else .26))
    if v:ribs(ink,481,482,45,34,820,18,11,54)
    begin('scaffold'+str(v))
    for x,z in corners(1000,500):
        pin(iron,x,1097,z,32,2194,'y',7)
        for h in [76,877,1881]:pin(brass,x,h,z,51,92,'y',8)
        block(ink,x,13,z,148,26,148)
    for y in [909,1903]:
        for i in range(6):block(timber,0,y,i*164-411,2020,53,157,6)
    for s in [-1,1]:
        block(iron,0,964,s*545,2630,48,51,0,s*.71)
    if v:module(497,1934,-41,588,327,424,slate)
    else:
        for j in range(8):pin(tin,-974,146+238*j,0,21,943,'z',7)
    begin('floodlight_stand'+str(v))
    for j in range(3):
        a=j*2*pi/3+.1
        hose(iron,[(0,1148,0),(488*cos(a),21,488*sin(a))],26,7)
        pin(grip,488*cos(a),23,488*sin(a),55,46)
    pin(ink,0,1490,0,37,1360)
    for y in [987,1160,1744,2010]:pin(ochre,0,y,0,51,52)
    block(iron,0,2134,0,728,103,84,12)
    for j in range(2+v):
        x=(j-(1+v)*.5)*(362-141*v)
        bezel(x,2144,89,158-54*v,amber if v else bone)
        block(ink,x,2314-52*v,134,321-105*v,25,218)
    hose(grip,[(283,2135,-40),(364,1834,-55),(295,1521,-57),(34,1261,0)],13)
    begin('camera_post'+str(v))
    block(ink,0,41,0,441,82,434,16)
    pin(iron,0,1123,0,52,2241)
    module(0,126,34,224,385,141,slate)
    for j in range(1+v):
        y=2341-319*j
        pin(ink,0,y,133,49,278,'z')
        block(bone,0,y,329,264,213,335,19)
        block(slate,0,y+115,395,302,22,491)
        bezel(0,y,511,84,lens)
        pin(amber,105,y+69,502,9,13,'z',6)
        hose(grip,[(0,y-57,303),(0,y-167,263),(0,y-191,119),(0,y-101,24)],13)
    begin('rubble'+str(v))
    for i in range(13+v*3):
        a=i*2.39+v
        x,z=129*i**.5*cos(a),129*i**.5*sin(a)
        h=287-14*i
        panel('Fracture',cement if i%4 else iron,x,h*.43,z,[(-108,-h*.35),(-76,-h*.43),(117,-h*.35),(74,h*.49),(-51,h*.76)],127,6,.23*sin(a))
    for x in [-98,0,98]:hose(bronze,[(x,58,-81),(x+179,383,101),(x+133,433+53*v,154)],10)
    begin('ac_unit'+str(v))
    block(iron,0,406,0,965,782,574,22)
    block(bone if v else slate,0,414,295,982,763,44,9)
    pin(grip,-143,410,327,306,26,'z',24)
    for i in range(7):
        a=2*pi*i/7
        block(tin,-143+148*cos(a),410+148*sin(a),354,236,77,21,6,a+.29)
    pin(iron,-143,410,369,75,64,'z')
    for i in range(13):block(ink,-143,410+(i-6)*49,407,637,12,16)
    ribs(ink,222,411,327,13,645,23,9,26)
    if v:
        for i in range(3):hose(bronze,[(427,600-i*98,95),(552,607-i*103,142),(561,151-i*34,114),(402,91,45)],19)
    begin('booth'+str(v))
    for x,z in corners(780,780):
        block(iron,x,1110,z,85,2220,87,11)
        block(tin,x,1420,z,93,61,98)
    for y in [71,2223]:block(ink,0,y,0,1700,142,1700,22)
    for x in [-784,784]:
        block(face,x,527,0,63,832,1510)
        block(lens,x,1527,0,33,1163,1510)
        block(iron,x,949,0,112,71,1573)
    block(ink,0,1166,-767,1513,2131,83)
    block(bone,0,923,-394,1512,55,601,12)
    screen(0,1420,-588,974,502,tin)
    console(0,985,-286,624)
    block(iron,0,2058,771,1524,208,109,11)
    block(ice,0,2011,833,1286,12,17)
    if v:
        for i in range(9):block(slate,0,1911-i*81,776,1494,75,47,7,-.02*i)
    else:ribs(tin,-642,2105,831,12,54,9,22,16)
