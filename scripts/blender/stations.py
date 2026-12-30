"""Public counters. A die under compression, ticket wall, seismograph and optical aligner."""
def display(x,y,z,w,h,m):
    block(ink,x,y,z,w,h,52,13)
    block(lens,x,y,z+22,w-36,h-34,26,6)
    for i in range(5):
        block(m if i in (0,3) else blue,x-w*.21,y+h*(.33-i*.119),z+37,w*(.28+sin(i)*.12),h*.026,5)
    ring(m,x+w*.194,y,z+41,h*.28,6,.22,4.76,n=9)
    block(m,x+w*.194,y,z+41,w*.34,5,4)
def keypad(x,y,z):
    for i in range(3):ribs(bone if i else ochre,x-89,y+i*38,z,29,25,24,6,36)
    pin(ink,x+148,y+31,z,43,32,'z')
    pin(alarm,x+148,y+31,z+22,23,29,'z')
def shutter(x,y,z,w,h,m):
    block(m,x,y,z,w,h,49,9)
    block(bone,x-w*.18,y+h*.17,z+27,w*.34,44,12)
    for j in range(4):block(grip,x,y-h*.33+j*22,z+28,w*.74,9,13)
    block(ink,x+w*.34,y+h*.18,z+39,36,98,39,6)
    block(amber,x+w*.34,y+h*.21,z+59,13,39,8)
for i,name in enumerate(['salvage_press','supply_locker','telemetry_rack','workbench']):
    begin('grit_station_'+name)
    plinth(1641,911)
    block(ink,0,466,0,1463,667,768,24)
    for s in [-1,1]:
        x=s*722
        block(iron,x,451,0,99,697,887,11)
        block(brass,x,254,0,109,33,889)
        shutter(x*.61,492,396,497,527,[bronze,blue,iron,cloth][i])
    block(iron,0,847,0,1683,122,986,21)
    block(ink,0,821,494,1147,61,23)
    block(amber,0,827,509,476,9,18)
    keypad(-27,461,398)
    if i==0:
        for x in [-637,637]:
            pin(iron,x,1501,0,121,1197)
            pin(tin,x,1492,0,127,771)
            for y in [1013,1893]:pin(ink,x,y,0,158,179)
            pin(ochre,x,1013,0,159,61)
        block(wine,0,2013,0,1614,384,674,49)
        pin(iron,0,1841,0,312,971,'y',16)
        pin(tin,0,1621,0,187,571)
        block(ink,0,1343,0,963,158,633,21)
        ribs(ochre,-411,1344,322,76,151,17,9,101,.43)
        block(bronze,0,974,0,819,133,586,16)
        display(312,2011,349,491,281,amber)
        tag(-377,2012,344,424)
        for j in range(3):hose(grip,[(-676+74*j,2181,0),(-571+73*j,2403,-76),(-336+71*j,2381,-141),(-147,2211,-54)],29)
        for j in range(7):block(iron if j%2 else tin,37*j-118,1094+19*j,17,217,46,374,6,sin(j)*.41)
    if i==1:
        block(ink,0,1633,-112,1501,1471,826,24)
        for a in range(3):
            for b in range(3):shutter(486*(a-1),1171+b*459,306,451,437,[iron,blue,lining][(a+b)%3])
        block(iron,0,2401,-41,1641,134,979,16)
        block(milk,0,2406,451,1194,41,9)
        block(ink,0,2397,456,37,93,9)
        for x in [-767,767]:block(bronze,x,1627,0,51,1401,717)
    if i==2:
        for x in [-511,0,511]:
            block(ink,x,1553,-131,489,1351,626,26)
            for j in range(3):
                y=1146+j*423
                if x==0:display(x,y,196,467,372,teal)
                else:
                    block(iron,x,y,196,467,378,49,7)
                    ribs(grip,x-169,y+89,231,23,149,39,6,57)
                    for k in range(4):block(amber if k%4 else alarm,x-163+k*87,y-111,224,31,16,13)
            for j in range(2):pin(iron,x-51+j*78,2311+j*88,0,21,491+j*174)
        cable(-679,1734,257,736,2)
        cable(293,1431,251,556,1)
    if i==3:
        for x in [-723,723]:block(iron,x,1453,-362,69,1171,72,8)
        block(iron,0,2072,-111,1586,111,714,19)
        block(milk,0,2007,179,1287,33,71)
        block(blue,0,1431,-319,1411,917,71)
        display(-314,1512,-243,696,546,teal)
        for j in range(5):
            x=143+110*j
            pin(iron,x,1491,-217,14,511-j*37)
            pin(ink,x,1657,-217,28,186)
            pin(tin,x,1477,-217,21,31)
        block(iron,241,1009,144,499,217,411,21)
        flange(ink,243,1033,339,121,64)
        pin(tin,239,1196,147,53,266)
        ring(brass,234,1417,119,197,23,n=14)
        ring(ice,233,1417,127,147,9,.51,4.27,n=12)
        cable(-621,1301,-139,231,3)
