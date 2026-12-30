"""Instrumented crash targets and the calibration rack in the proving bay."""
for i,preset in enumerate(['standard','cluster','elite']):
    begin('proving_'+preset+'_body')
    turned('Footing',iron,0,0,0,[(0,372),(38,378),(92,312)],'y',14)
    pin(ink,0,98,0,283,31)
    for s in [-1,1]:
        pin(iron,121*s,422,0,61,649)
        pin(tin,121*s,501,0,64,174)
        for h in [146,389,616]:pin(ink,121*s,h,0,81,39)
        block(ochre,121*s,273,66,33,133,19,4)
        if s==1:pin(iron,0,1311,0,64,637,'x')
        pin(ink,s*302,1143,0,58,381)
        for j in range(3):pin(bronze,s*302,963+j*43,0,66,14)
        hose(grip,[(s*301,911,0),(s*303,776,0),(s*177,673,21),(s*112,819,0)],18)
    block(ink,0,794,0,372,179,224,29)
    pin(iron,0,1192,0,104,647)
    for j in range(6):pin(tin if j==4 else iron,0,891+j*49,0,119,24)
    block(ochre,0,1191,-131,274,371,81,9)
    ribs(iron,-96,1154,-174,16,194,17,7,32)
    if i==0:pin(brass,0,1412,0,181,64)
    if i==1:
        for j in range(3):pin(iron,103+j*27,1617,-154,12,324+j*94)
    if i==2:
        for s in [-1,1]:block(ochre,103*s,1711,-47,53,382,121,6,s*.26)
    begin('proving_'+preset+'_armor')
    tailor('Pressure plate',bone,[(969,161,117,0,0),(1051,214,177,0,15),(1293,236,163,0,27),(1398,151,121,0,0)],12)
    tailor('Head form',tin,[(1447,86,88,0,27),(1526,136,127,0,9),(1621,148,142,0,-13),(1713,112,96,0,-17),(1742,57,79,0,-22)],12)
    for j in range(3):
        block(ink,0,1519-j*17,131-j*5,91,9,24)
        block(brass,0,1017+j*23,187,148+j*31,9,29)
    for s in [-1,1]:
        if i==0:
            pin(tin,297*s,1347,0,113,154,'x',9)
            pin(tin,297*s,1347,91,59,61,'z')
        if i==1:
            for j in range(3):block(iron,(253+41*j)*s,1399-j*31,0,34,358,268-j*47,8,-s*.26)
        if i==2:
            block(bone,334*s,1378,0,287,278,306,25,s*.18)
            block(bone,386*s,1053,49,81,466,267,19,s*.1)
            ribs(ink,255*s-51,1393,151,17,134,39,5,26,.17*s)
    pin(tin,0,1221,189,102,31,'z',14)
    pin(ink,0,1221,211,79,29,'z',14)
    pin(iron,0,1221,231,51,17,'z',14)
begin('proving_visor')
block(light,0,0,13,191,28,33,6)
for s in [-1,1]:block(light,s*101,-9,4,36,23,29,4,-s*.59)
begin('proving_telegraph_rings')
for r,d in [(921,55),(596,28)]:
    for j in range(4):hoop(amber,r,23,d,j*pi/2+.033,(j+1)*pi/2-.033,11)
begin('rack_frame')
for s in [-1,1]:
    x=1141*s
    block(iron,x,1054,-21,139,2031,222,21)
    pin(tin,x,1147,104,32,1751)
    for j in range(4):block(ink,x,334+j*511,81,169,102,191,11)
for y in [241,2019]:block(iron,0,y,0,2402,113,271,17)
for j in range(5):
    x=440*(j-2)
    for s in [-1,1]:
        block(bronze,x+s*116,339,49,44,174,197,7,-s*.22)
    pin(tin,x,1977,48,29,112)
begin('rack_base')
block(ink,0,73,-7,2488,146,514,26)
block(ink,0,1122,-181,2218,1661,68,17)
ribs(iron,-1012,1123,-132,16,1608,41,24,88)
block(iron,0,2076,93,2382,107,467,21)
ribs(ink,-986,2076,327,27,64,13,33,61,.19)
begin('rack_bezel')
turned('Inspection pedestal',iron,0,0,0,[(-15,1241),(-7,1243),(9,1194),(15,1181)],'y',48)
for j in range(8):hoop(tin,1152,16,6,j*pi/4+.071,(j+1)*pi/4-.041,7)
