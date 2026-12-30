"""Architecture for an audience of one. Keep an opening through tall work at eye level."""
begin('biome_corroded_pylon')
plinth(1161,939)
for s in [-1,1]:
    block(iron,s*348,1434,-163,176,2614,459,27)
    for j in range(5):block(bronze,s*348,381+j*518,83,192,87,54,8)
block(concrete,0,1749,-98,578,2891,412,49)
flange(bronze,0,2314,185,328,262)
ribs(iron,-193,2314,348,24,354,38,10,43)
block(amber,0,2668,128,389,17,28)
tag(-17,1821,121,334)
cable(-292,1533,164,897,6)

begin('subdeck_numbered_column')
plinth(963,919)
block(concrete,0,1614,0,769,3017,642,27)
for s in [-1,1]:block(ink,s*331,1650,331,54,2942,41)
for y in [296,544,2622,2921]:block(iron,0,y,0,813,104,688,13)
for x in [-139,139]:block(bone,x,1978,354,57,482,14)
for y in [1734,2221]:block(bone,0,y,353,331,47,14)
block(milk,0,2553,357,401,21,27)
ribs(ink,-201,1061,328,14,543,32,14,31)
tag(0,1490,343,277)

begin('grit_ventilation_shaft')
plinth(1553,944)
block(ink,0,1560,-90,1180,2760,520,20)
for s in [-1,1]:
    for t in [-1,1]:block(iron,s*610,1560,t*322-20,112,2790,96)
    for j in range(7):block(slate if j!=4 else iron,s*(622+(22 if j==4 else 0)),430+j*376,-20,42,330,540,0,s*.05 if j==4 else 0)
for y in [168,1560,2930]:block(iron,0,y+20,20,1330,104,700,12)
# Two fans behind bars: blades you can look past, one bar torn out of the lower guard.
for k,y in enumerate([870,2240]):
    ring(iron,0,y,300,520,52,0,2*pi,18)
    ring(tin,0,y,398,486,14,.2,5.9,14)
    pin(iron,0,y,250,118,190,'z',14)
    pin(tin,0,y,356,58,34,'z',8)
    for i in range(7):
        a=i*2*pi/7+k*.4
        vane(slate,292*sin(a),y+292*cos(a),230,196,396,-a)
    for i in range(5):
        x=(i-2)*190
        if k==0 and i==3:
            hose(iron,[(x,y-430,412),(x+8,y-120,420),(x+90,y+60,520),(x+210,y+120,588)],13,5)
            continue
        half=math.sqrt(500**2-x**2)
        tube(iron,(x,y-half,404),(x,y+half,404),12)
    for t in [-1,1]:tube(iron,(-468,y+t*170,420),(468,y+t*170,420),10)
    for i in range(6):
        a=i*pi/3+.5
        block(iron,560*sin(a),y+560*cos(a),336,84,84,34,0,-a)
for j in range(10):block(slate,(j-4.5)*118,3024,-20,22,104,600,0,-.24)
block(iron,0,1560,336,1180,60,50,6)
tag(-330,1560,366,250)
pose=posed((476,1470,372),x=-.22,z=.16)
block(slate,0,0,0,230,300,16,4)
pose=None
cable(-560,2940,330,1500,3)
for s in [-1,1]:tube(ink,(s*700,190,-380),(s*700,2890,-380),46)

begin('grit_arch_drain_culvert')
plinth(1945,1251)
for s in [-1,1]:
    block(concrete,s*771,1111,0,348,2114,1071,36)
    block(bronze,s*763,1981,0,429,168,1134,27)
ring(concrete,0,2116,0,741,246,0,pi,21)
ring(iron,0,2069,271,681,77,0,pi,17)
for j in range(7):
    x=165*(j-3)
    h=1834+math.sqrt(606**2-x**2)
    pin(bronze,x,167+h*.5,191,34,h)
block(iron,0,1344,201,1389,77,66)
tag(0,1397,248,315)

begin('grit_concrete_sluice')
plinth(1921,1169)
for s in [-1,1]:
    block(concrete,s*738,1477,0,383,2712,913,27)
    block(iron,s*554,1491,384,86,2724,111,12)
for i in range(6):block(slate,0,439+232*i,321,1214,217,99,19)
pin(brass,0,2134,314,63,1491)
block(iron,0,2534,0,1693,181,855,31)
ring(red,0,2781,344,309,39,tilt=pi/2)
for i in range(3):tube(iron,(-291*cos(i*pi/3),2781,344-291*sin(i*pi/3)),(291*cos(i*pi/3),2781,344+291*sin(i*pi/3)),18)

for i,key in enumerate(['biome_hub_projection_frame','biome_cyanotype_arch','void_door_frame','biome_astrolabe_arch']):
    begin(key)
    m=[iron,blue,pearl,bronze][i]
    light=[teal,milk,alarm,ice][i]
    for s in [-1,1]:
        x=s*(826-i*39)
        block(ink,x,134,0,473,267,931,36)
        block(m,x,1621,0,231,2887,514,31)
        block(light,x-s*111,1661,219,16,2281,43)
        for k in range(6):block(tin,x,471+369*k,266,141,11,12)
    block(m,0,2998,0,1925,236,583,26)
    if i==0:
        for j in range(9):block(iron,167*(j-4),2802,0,122,192,474,13)
        cable(-739,2731,283,1486)
        block(teal,0,2947,304,917,31,31)
    elif i==1:
        for j in range(4):block(blue,0,2531+j*124,j*87,1656,29,55)
        for j in range(8):block(pearl,737,1361+88*j,285,156,15,32,0,-.24)
        block(blue,0,1532,-174,47,2814,51)
        ring(ice,0,1967,-143,524,12,.3,5.51)
    elif i==2:
        for j in range(3):block(grip,0,2761-j*159,-143-j*111,1393-j*137,138,169,17)
        block(alarm,0,1576,17,12,2616,32)
        tag(712,1431,271,191)
    else:
        for j in range(3):ring(gold,0,1944,j*96,828-j*165,32,.31*j,5.66,26,j*.52)
        pin(iron,0,2497,0,34,994)
        pin(ice,0,1952,0,65,191,'z')

for j,key in enumerate(['biome_amber_resin_pillar','biome_frost_gold_spire','biome_prism_spire','prism_tower','frost_fracture_cluster']):
    begin(key)
    m=[ochre,pearl,slate,blue,pearl][j]
    edge=[amber,gold,ice,violet,milk][j]
    plinth(1018+j*63,954)
    for i in range(7+j):
        a=i*2.399+j*.59
        x=147*cos(a)*math.sqrt(i)
        z=143*sin(a)*math.sqrt(i)
        h=3033-i*(189 if j!=4 else 211)
        if j==2:vane(m,x,162+h/2,z,289,h,.119*sin(a))
        else:spike(m if i%3 else tin,x,153,z,219-i*7,h,48 if not i else (133+69*j)*cos(a))
    if j==0:
        for i in range(5):ring(bronze,0,524+i*449,0,523,29,tilt=pi/2)
        cable(-266,2118,467,1534)
    elif j==1:
        for s in [-1,1]:beam_x=s*297;block(gold,beam_x,1641,329,72,2321,69,11,-s*.134)
        ring(gold,0,2341,82,639,24,-.31,4.24)
    elif j==2:
        for i in range(7):block(ice,83*i-252,1537,433-26*i,13,1744+131*i,28,0,.117)
    elif j==3:
        for i in range(5):
            ring(violet if i==3 else ink,0,679+i*396,0,614-39*i,19,n=6,tilt=pi/2-.08*i)
    else:
        for j in range(7):spike(milk if j==3 else slate,-443+j*119,151,459,57,621+331*sin(j),j*52-114)

begin('amber_comb_wall')
plinth(1682,691)
for i in range(4):
    x=402*i-603
    block(iron,x,1527,-71,96,2792,176,12)
    for j in range(6):
        y=416+j*433+(i%2)*218
        pin(ochre,x,y,0,235,214,'z',6)
        pin(amber if (j*5+i)%7==1 else grip,x,y,109,187,21,'z',6)
        pin(gold,x,y,123,97,11,'z',6)

begin('biome_ferrofluid_vat')
plinth(1511,1511)
turned('Vacuum tank',slate,0,0,0,[(149,668),(347,701),(612,588),(1999,588),(2246,632),(2415,473)],'y',24)
for h in [611,1597,2025,2194]:pin(ink,0,h,0,646,73,'y',20)
flange(bronze,0,1226,604,327,246)
for i in range(11):spike(grip,277*cos(i*2.4),2381,277*sin(i*2.4),103,531+248*sin(i*.8),81*cos(i))
for s in [-1,1]:hose(iron,[(s*171,2281,148),(s*916,2031,118),(s*833,399,113),(s*516,358,34)],82,8)

begin('ferrofluid_poles')
plinth(1712,1014)
for s in [-1,1]:
    pin(ink,609*s,1539,0,152,2822)
    for j in range(9):pin(bronze,609*s,896+163*j,0,228,93)
    for i in range(7):spike(grip,s*(426-44*i),1123+41*i,0,81,844-77*i,-s*133)
    block(ice,609*s,2716,157,31,299,24)
ring(grip,0,1679,0,287,59)

for j,key in enumerate(['biome_sodium_pa_stack','sodium_lamp_rack']):
    begin(key)
    plinth(1324,1052)
    for s in [-1,1]:pin(ink,462*s,1612,-137,58,3062)
    for i in range(3+j):
        y=631+i*951 if j==0 else 569+i*713
        block(iron,0,y,-73,1062,889-j*272,426,32)
        if not j:
            flange(bronze,0,y,163,397,156)
            pin(ink,0,y,252,159,61,'z')
        else:
            for k in range(5):block(amber if (i+k)%7 else grip,0,y+(k-2)*88,148,867,47,42,12)
            block(ink,0,y+271,218,1019,41,306)
    cable(-549,2544,191,1864,3)

for j,key in enumerate(['outpost_gallery_iris','biome_armillary_ring','astrolabe_dial_stand','web_tension_ring']):
    begin(key)
    plinth(1243,881)
    pin(iron,0,826,-163,113,1393)
    y=1912
    for i in range(3):
        ring([iron,tin,gold,ink][j],0,y,82*i,1163-i*157,42-i*9,i*.23,6.17-i*.32,32,0 if j!=1 else i*.83)
    if j==0:
        for i in range(14):
            a=pi*i/7
            vane(pearl if i%3 else slate,679*cos(a),y+679*sin(a),0,219,997,a-1.11)
        ring(violet,0,y,173,314,34)
        ring(violet,0,y,174,1122,15,.34,4.18)
    elif j==1:
        ring(gold,0,y,0,544,34,tilt=pi/2)
        for i in range(7):pin(ice,262*cos(i),y+262*sin(i),0,43,189,'z')
    elif j==2:
        for i in range(37):
            a=i*.1698
            block(brass,951*cos(a),y+951*sin(a),117,208 if i%3 else 372,19,68,0,a)
        block(iron,0,y,132,57,1811,91,9,.45)
        dial_z=156
        flange(gold,0,y,dial_z,289,137)
    else:
        for i in range(26):
            a=i*.24166
            tube(tin,(993*cos(a),y+993*sin(a),0),(427*cos(a+2),y+427*sin(a+2),151),9)
        pin(alarm,0,y,0,57,334,'z')
    block(iron,0,1416,-138,94,1891,123)

begin('biome_tensile_web_pylon')
plinth(1421,964)
for s in [-1,1]:
    block(iron,s*529,1536,0,127,2987,153,21,-s*.149)
    for i in range(13):tube(milk if i==5 else tin,(s*(318+34*i),295+215*i,0),(-s*419,531+146*i,171),9)
ring(ink,0,2115,143,466,41,.37,5.97)

for j,key in enumerate(['biome_synaptic_node_pylon','synaptic_trunk','voronoi_coral_column']):
    begin(key)
    plinth(1102,873)
    for i in range(8+j*2):
        a=i*2.4
        y=2909-i*162
        x,z=cos(a)*(447+73*j),sin(a)*387
        hose([bronze,ink,bone][j],[(117*cos(a),124,81*sin(a)),(143*cos(a+.61),863,161*sin(a)),(x*.41,y*.77,z*.57),(x,y,z)],49-i*2,7)
        if j==0:pin(teal if i%3==0 else tin,x,y,z,82,187,'z',10)
        if j==1:
            for s in [-1,1]:spike(violet if i==1 else slate,x,y,z,61,267,s*186)
        if j==2:ring(pearl,x,y,z,177,28,n=7,tilt=.48*cos(a))
    pin(iron,0,1182,0,89,2223)

begin('bloom_petal_fan')
plinth(1088,871)
pin(iron,0,869,0,91,1527)
for i in range(15):
    a=1.27-i*.181
    vane(pearl if i%2 else slate,811*sin(a),1035+811*cos(a),i*32-176,284,1985,-a)
    block(violet if i==7 else brass,576*sin(a),1035+576*cos(a),i*32-117,13,1043,22,0,-a)
flange(ink,0,1047,322,289,216)
ring(violet,0,1047,449,197,22,.24,5.75)
for j in range(3):ring(violet,0,1047,343,719+32*j,8,.52+j*.11,1.98+j*.27,n=19)

for j,key in enumerate(['outpost_bleach_fold','biome_vellum_totem','vellum_drafting_board']):
    begin(key)
    plinth(1377,892)
    for x in [-381,381]:pin(ink,x,1406,-169,33,2611)
    if j<2:
        for i in range(7):
            x=i*157-471
            h=2611+311*sin(i*.94)
            block(pearl if not j else bone,x,226+h*.5,(-1)**i*49,161,h,111,13,(i-3)*(.071 if not j else .023))
            if j:block(ink,x,1607,117,6,1814,17)
        if not j:block(alarm,0,1816,124,11,2264,17)
        else:
            for i in range(9):block(ink,0,499+88*i,131,824-41*i,17,13)
    else:
        block(wood,0,2111,0,1613,1906,201,25)
        block(pearl,0,2111,112,1497,1711,31)
        for i in range(11):block(slate,-228,1519+i*91,134,539+89*sin(i),9,7)
        ring(ink,261,2231,137,311,12)
        ring(amber,261,2231,156,244,20,.14,4.59)
        block(milk,0,2977,151,1400,36,98)
        block(red,151,2142,163,14,1457,7,0,-.46)
        block(ink,0,2611,151,1639,33,43,0,.136)
        tag(-177,1211,157,437)

for j,key in enumerate(['triptych_hinge','triptych_monolith','outpost_collapse_mast']):
    begin(key)
    plinth(1632,892)
    for i in [-1,0,1]:
        x=487*i
        h=2614+(i==0)*385
        block(grip,x,139+h*.5,0,441,h,351,22,-i*.061 if j==2 else 0)
        if j==0:
            for y in range(449,2509,424):pin(brass,x-223,y,168,62,272,'y',8)
        elif j==1:
            block(pearl,x,1734,184,376,1871,24)
            for k in range(11):block(ink,x,998+k*113,203,317,9+k%3*13,14)
        else:
            cable(x-139,2567-497*abs(i),177,1266,3)
            block(alarm,x,2647,196,233,19,43)
    if j==2:pin(tin,0,3187,0,31,831)

begin('outpost_foundry_ladle')
plinth(1771,1017)
for s in [-1,1]:
    pin(iron,746*s,1563,0,121,2819)
    pin(bronze,757*s,1527,0,198,364,'x')
turned('Crucible',bronze,0,0,0,[(837,413),(1012,511),(1967,656),(2117,701)],'y',24)
pin(amber,0,2121,0,614,17,'y',24)
ring(ink,0,2212,0,771,74,0,pi)
for j in range(4):pin(iron,0,1129+249*j,0,557+j*43,55,'y',20)

begin('biome_finale_water_curb')
for j in range(3):block(concrete,0,151+j*261,-j*314,2263-j*179,301,1177,29)
for s in [-1,1]:hose(iron,[(s*764,199,0),(s*764,1945,0),(s*701,2051,-113),(s*701,1976,-771),(s*701,769,-841)],53,9)
block(ink,0,1781,-811,1486,167,122,12)
block(milk,0,1781,-738,1378,17,21)

begin('wet_room_chair')
for x in [-372,372]:
    for z in [-351,351]:pin(tin,x,417,z,31,834)
    hose(iron,[(x,796,339),(x,1296,339),(x,1321,-301),(x,817,-301)],29)
    pin(iron,x,1668,-343,41,1892)
    for j in range(3):block(ink,x,1114+j*44,364,79,29,43)
for j in range(6):block(bone,0,802,-321+127*j,823,68,109,13)
for i in range(9):block(pearl,0,1148+i*164,-326,731,147,141,29)
cable(-226,2267,-431,1154,6)
block(ink,0,2402,-217,209,71,81,13)
block(alarm,0,2401,-171,156,11,13)
