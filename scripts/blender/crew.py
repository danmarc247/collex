def respirator(x,y,z):
    for s in [-1,1]:
        pin(iron,x+s*55,y,z,39,41,'z',12)
        pin(grip,x+s*55,y,z+22,32,8,'z',12)
        ribs(tin,x+s*55-20,y,z+27,4,36,3,5,10)
    block(ink,x,y,z+27,42,45,24,7)
def crew(role,m,w,hem,lean,step,hood):
    begin(role)
    for s in [-1,1]:
        x=s*(115+step*.18)
        z=s*step
        tailor('Tread',grip,[(0,84,151,x,z+46),(29,88,157,x,z+46),(51,82,149,x,z+46)])
        tailor('Gaiter',ink,[(45,82,151,x,z+45),(99,80,143,x,z+43),(154,74,89,x,z),(253,79,75,x,z)],10)
        tailor('Calf',cloth,[(191,66,74,x,z),(267,86,95,x,z),(376,81,91,x,z-13),(469,74,82,x*.94,z+24),(501,90,98,x*.92,z+34)],12,5)
        for y in [183,227,441]:pin(iron,x,y,z,81,15)
        block(iron,x*.92,491,z+109,115,127,45,16,-s*.05)
        for j in range(3):block(ink,x*.92,455+j*27,z+132,84,7,5)
        block(iron,x,91,z+171,117,43,52,10)
        tailor('Thigh',cloth,[(421,77,88,x*.94,z+19),(501,86,94,x*.92,z+34),(591,85,96,x*.9,z),(784,111,136,s*99,0),(913,109,118,s*95,0)],12,5)
        models[role][-2]['limb_end']=True
        models[role][-1]['limb_end']=True
    for s in [-1,1]:
        x=s*(w+38)
        d=93+s*31
        if role=='crate_courier':d=314
        tailor('Sleeve',m,[(821,59,61,x,d),(911,74,78,x,d*.65),(1044,77,92,x*1.1,lean-8),(1097,81,81,x*1.12,lean-23),(1242,89,87,x*1.06,lean-21),(1332,103,103,x,lean),(1397,85,85,x*.94,lean),(1413,57,62,x*.92,lean)],12,4)
        pin(grip,x,841,d,76,71)
        pin(iron,x,849,d,77,14)
        tailor('Glove',ink,[(697,37,42,x,d+32),(747,49,66,x,d+14),(803,52,67,x,d),(833,43,48,x,d)],8)
        for j in range(4):block(grip,x,709,d-21+j*29,68,71-j*3,26,6,s*.19)
        block(iron,x-34*s,769,d+58,41,85,36,8,s*.22)
        models[role][-1]['limb_end']=True
    tailor('Overshirt',m,[(hem,w+27,169,0,-13),(hem+36,w+19,165,0,-9),(922,w-12,145,0,0),(1021,w-39,124,0,5),(1170,w-17,145,0,lean*.33),(1296,w,153,0,lean*.65),(1394,w+12,120,0,lean),(1442,138,88,0,lean)],20,6)
    tailor('Webbing',grip,[(947,w-1,151,0,0),(1014,w-25,141,0,0)])
    block(tin,0,976,148,86,57,15,4)
    pin(grip,0,1471,lean,84,180)
    for y in range(1451,1517,16):pin(iron,0,y,lean,91,9)
    tailor('Cowl',hood,[(1503,70,72,0,lean+46),(1552,104,121,0,lean+36),(1644,121,134,0,lean+17),(1717,116,124,0,lean+9),(1760,99,106,0,lean+2),(1794,53,64,0,lean)],16)
    tailor('Smoked glass',lens,[(1596,104,113,0,lean+44),(1622,121,132,0,lean+39),(1669,119,127,0,lean+36)],16)
    for s in [-1,1]:
        pin(ink,s*118,1619,lean,52,31,'x')
        pin(tin,s*133,1619,lean,33,13,'x')
    for j in range(6):block(tin,17,1046+j*54,143+lean*.52,11,19,10)
    for j in range(3):
        hose(grip if j!=1 else bronze,[(-127,1617,lean+13),(-162-j*11,1511,lean+37),(-153-j*12,1405,lean+93),(-95-j*8,1354,lean+123),(-61,1390,lean+68)],7)
def signals(role,m,y,z):
    begin(role+'_light')
    block(m,24,1636,z,116,7,6)
    for i in range(3):block(m,68+i*13,y,168,6,23-i*4,7)
crew('pell',slate,233,742,18,44,iron)
respirator(0,1554,174)
for s in [-1,1]:
    for j in range(3):
        block(ink,s*(66+53*j),1065,144-10*j,48,138,69,8)
        block(brass,s*(66+53*j),1098,182-10*j,28,21,6)
    block(iron,s*275,1360,22,187,115,256,33,-s*.29)
    for i in range(3):block(ochre,s*286,1338+18*i,158,92,8,7,0,-s*.29)
block(wine,-69,1221,172,78,467,22,8,.35)
module(0,1013,-213,354,422,161,iron)
signals('pell',amber,1272,190)
crew('solis',bone,194,449,6,15,porcelain)
# Asymmetric optical bench and folded sterile collar.
for j in range(3):
    bezel(62-j*51,1638+12*j,171,31-j*3,lens)
    pin(brass,62-j*51,1638+12*j,204,11,8,'z')
for s in [-1,1]:
    panel('Gorget',porcelain,0,0,117,[(s*14,1233),(s*135,1414),(s*149,1534),(s*51,1421)][::s],36,6)
    block(ink,s*67,705,167,4,484,4)
for j in range(5):pin(lens,-141+29*j,917,169,13,134)
block(tin,-84,914,183,161,13,6)
tailor('Sterile canopy',porcelain,[(1671,127,139,0,29),(1739,144,161,0,24),(1811,111,113,0,-11),(1837,83,81,0,-23)],16)
for s in [-1,1]:
    block(ink,s*144,1667,28,34,154,82,9)
    hose(brass,[(s*144,1661,31),(s*148,1789,-16),(s*92,1848,-23),(s*21,1849,-39)],8)
signals('solis',ice,1147,209)
crew('kroll',aubergine,187,288,27,19,ink)
for j in range(9):
    h=1072+j*46
    tailor('Lamella',iron if j%3 else ink,[(h,190+j*5,160,0,4),(h+36,193+j*5,155,0,9)],16)
for j in range(5):
    block(ink,0,1563+44*j,194,104-j*6,39,42,9)
    block(tin,0,1563+44*j,216,3,31,4)
for j in range(7):
    x=39*j-117
    block(iron,x,1415,-154,33,559-37*j,147,9)
    block(brass,x,1651-j*17,-151,37,13,153)
for s in [-1,1]:
    tailor('Anvil',iron,[(1471,53,78,s*107,51),(1678,64,119,s*87,14),(1867,31,84,s*71,-29),(1921,14,64,s*54,-47)],6)
    hose(brass,[(s*113,1492,92),(s*155,1654,87),(s*87,1822,49),(s*53,1914,21)],8)
signals('kroll',violet,1248,219)
crew('sump_sweeper',patina,205,701,69,91,ochre)
respirator(0,1552,232)
for s in [-1,1]:
    turned('Filter',ochre,90*s,1221,-171,[(-271,46),(-239,76),(221,76),(256,46)])
    for h in [1041,1371]:pin(iron,90*s,h,-171,82,34)
hose(grip,[(84,1571,235),(149,1466,248),(193,1209,214),(226,984,83),(207,937,-144),(91,1012,-183)],23,8)
block(iron,275,731,167,33,1454,31,6,-.034)
block(ink,298,55,167,455,71,111,14)
ribs(tin,112,23,214,11,43,21,26,15)
signals('sump_sweeper',ice,902,241)
crew('offshift_runner',wine,178,821,41,137,grip)
tailor('Hood',cloth,[(1328,185,158,0,21),(1431,191,168,0,38),(1514,146,153,0,48),(1553,121,133,0,54)],17,8)
block(ink,0,1184,184,57,473,24,9,-.5)
block(iron,70,1066,211,198,122,82,13,-.22)
for j in range(3):block(tin,81,1041+16*j,254,127,5,4,0,-.22)
for i in range(4):block(iron,219,917+i*29,143,97,19,28,6,-.06)
signals('offshift_runner',amber,1168,213)
crew('crate_courier',lining,237,775,32,65,slate)
module(0,714,302,455,332,269,ochre)
for x in [-203,203]:block(iron,x,1057,194,33,102,261,8)
for y in [1037,1329]:module(0,y,-252,511,273,263,slate)
block(ink,0,1703,145,274,33,151,12)
signals('crate_courier',amber,1291,204)
