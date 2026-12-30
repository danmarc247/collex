"""Lighting sockets are in local millimetres. Lamp radiance comes from the live circuit."""
light=paint('Circuit','ffffff',.26,.04,1)
fire=paint('Fume','ff9c45',.52,.04,1.2)
pulse=paint('Lift','ffb347',.23,.1,3.8)
def hoop(m,r,y,d,off=0,length=2*pi,n=24):
    hose(m,[(r*sin(a),y,r*cos(a)) for a in [off+length*j/n for j in range(n+1)]],d,5)
begin('fixture_tube')
block(ink,0,49,0,1302,61,163,11)
for s in [-1,1]:
    pin(light,0,0,s*41,27,1181,'x',8)
    block(iron,s*611,29,0,63,137,176,11)
    pin(grip,s*564,441,0,7,716,'y',5)
    pin(brass,s*563,91,0,19,51)
begin('fixture_sign')
for s in [-1,1]:
    block(iron,s*736,1446,0,87,2892,132,12)
    block(grip,s*736,245,0,131,488,158,9)
block(iron,0,2326,0,1519,1013,284,21)
block(ink,0,2325,141,1371,887,31)
block(light,-311,2334,158,76,687,19)
for j in range(7):
    block(light,179,2621-91*j,159,621-j*54,39,23,0,.048*j)
for j in range(5):block(bronze,-509,2531-111*j,169,96,23,47)
block(ink,0,2897,91,1723,93,562,9)
hose(grip,[(-519,1857,0),(-415,941,114),(206,617,119),(601,1212,17),(521,1913,0)],22)
begin('fixture_crt')
block(iron,0,141,0,724,281,571,29)
pin(iron,0,1081,0,81,1611)
for j in range(5):pin(bronze,0,326+j*311,0,98,33)
block(ink,0,2187,-31,763,593,439,33)
block(slate,0,2211,182,689,456,71,16)
block(light,0,2211,216,596,371,39,17)
for j in range(3):block(grip,0,2116+j*91,236,599,11,7)
ribs(iron,-211,1931,193,23,52,29,12,34)
hose(ink,[(311,1922,14),(327,1184,0),(127,939,0),(0,1281,0)],21)
begin('fixture_emergency')
pin(grip,0,-59,0,139,92)
pin(iron,0,-23,0,143,41)
pin(light,0,76,0,89,167)
pin(ink,0,161,0,101,17)
for j in range(6):pin(iron,93*sin(j*pi/3),76,93*cos(j*pi/3),6,171,'y',5)
begin('fixture_barrel_fire')
pin(bronze,0,404,0,289,808,'y',14)
for y in [27,232,701,792]:pin(ink,0,y,0,301,37,'y',14)
for j in range(8):
    a=j*pi/4
    pin(iron,273*sin(a),836,273*cos(a),23,184+76*cos(3*a),'y',5)
pin(light,0,818,0,277,19,'y',14)
for j in range(3):
    x,z=264*cos(j*pi/3),264*sin(j*pi/3)
    part('Flame',fire,(0,0,0),[(-x,801,-z),(x,801,z),(x,1619,z),(-x,1619,-z)],[(0,1,2,3)])
for i,v in enumerate(['','foundry_','gallery_','bleach_','collapse_']):
    m=[iron,bronze,aubergine,porcelain,slate][i]
    begin('pole_'+(v.rstrip('_') or 'base'))
    if i==0:pin(iron,0,500,0,42,1000,'y',8)
    for s in [-1,1]:
        if i==1:
            block(m,91*s,501,0,67,998,142)
            for j in range(5):block(tin,0,109+j*197,0,221,17,112,0,s*.45)
        if i==2:
            hose(m,[(0,0,0),(s*142,249,0),(s*27,706,0),(s*103,1000,0)],32,6)
            block(tin,s*66,399,0,12,694,37)
        if i==3:block(m,42*s,500,0,41,1000,119)
        if i==4:
            block(m,72*s,493,0,67,966,62,0,s*.091)
            for j in range(3):block(iron,s*84,117+j*311,0,66,34,122)
    for y in [44,951]:block(ink,0,y,0,261,87,171,8)
    for kind in ['flood','sodium']:
        begin('fixture_'+v+kind)
        w=[783,917,801,881,799][i]
        flood=kind=='flood'
        h=381 if flood else 176
        y=-118 if flood else 17
        block(m,0,y,0,w,h,313,21)
        block(grip,0,y,153,w-69,h-47,32,8)
        block(light,0,y-3,169,w-108,h-82,21,6)
        block(light,0,y-h*.5,31,w-139,29,217)
        ribs(iron,-w*.407,y,-152,22,h*.88,97,9,w*.1)
        if i==1:
            for j in range(4):block(ink,0,y-h*.46+j*h*.304,194,w,13,46)
        if i==2:
            for s in [-1,1]:
                block(m,s*384,y,0,81,h+92,421,9,s*.27)
                pin(iron,s*413,y,0,64,76,'x')
            block(ink,0,y,191,81,h,29,0,.44)
        if i==3:
            block(tin,0,y+h*.54,43,w+91,37,473,9)
            block(ink,-211,y,188,11,h,23)
        if i in (0,4):
            ribs(ink,-w*.39,y,191,16,h,18,8,w*.11,.14 if i else 0)
            for s in [-1,1]:pin(brass,s*w*.5,y,0,51,61,'x')
            if i==4:
                for s in [-1,1]:block(iron,0,y+s*h*.24,211,w,18,33,0,s*.09)

begin('station_gate')
for s in [-1,1]:
    x=2073*s
    block(ink,x,1678,0,293,3356,481,26)
    block(iron,x,1712,226,194,3096,132,15)
    for j in range(6):block(bronze,x,271+j*536,199,314,83,268)
    pin(tin,1856*s,1641,112,61,3219)
    pin(ink,1856*s,511,113,84,947)
block(ink,0,3277,0,4461,422,567,42)
for j in range(15):
    y=126+j*201
    block(iron if j%2 else slate,0,y,0,3942,207,166,19)
    block(grip,0,y+77,91,3884,28,69)
block(ink,0,261,123,3781,267,83,18)
ribs(ochre,-1691,263,178,134,251,29,14,261,.48)
pin(amber,0,3546,33,161,247)
pin(iron,0,3667,33,171,41)
for s in [-1,1]:
    ribs(bronze,811*s-517,3257,294,33,212,31,11,98,-.19)
    hose(ink,[(s*1533,3224,294),(s*1619,2961,457),(s*1981,2618,446),(s*2111,2812,261)],34)
begin('station_exit')
block(ink,0,49,0,3114,98,3114,21)
for j in range(13):block(iron,0,97,221*j-1326,2839,41,201,8)
for s in [-1,1]:
    for t in [-1,1]:
        x,z=1431*s,1431*t
        block(iron,x,1601,z,139,3202,141,13)
        for y in [219,2917]:block(ink,x,y,z,221,436,221,19)
        for y in [351,2819]:block(ochre,x,y,z,229,76,229,8)
        pin(tin,x-s*93,1618,z,24,2577)
    block(iron,0,3189,s*1431,3013,182,191,12)
    block(ochre,0,3193,s*1529,1183,71,23)
hoop(pulse,1119,156,32,n=38)
for j in range(4):hoop(pulse,734,157,17,j*pi/2+.18,j*pi/2+1.39,9)
begin('station_fallback')
block(iron,0,542,0,1701,1084,801,41)
block(ink,0,771,411,1423,437,59,13)
block(amber,0,796,444,1171,27,16)
ribs(ink,-644,291,403,48,288,66,17,81)
