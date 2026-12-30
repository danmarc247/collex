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
