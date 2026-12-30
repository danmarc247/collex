"""Equipment left after the recall. Dimensions in millimetres. Registry names are save IDs."""
def dial(x,y,z,r,angle=.61):
    pin(brass,x,y,z,r,24,'z',16)
    pin(pearl,x,y,z+14,r*.84,9,'z',16)
    block(ink,x,y,z+20,r*.09,r*1.24,4,0,angle)
    for i in range(-4,5):block(red if i==4 else iron,x+r*.67*sin(i*.46),y+r*.67*cos(i*.46),z+20,4,r*.2,3,0,-i*.46)
def gripbar(x,y,z,w,h,m=ink):
    hose(m,[(x-w,y,z),(x-w,y+h*.68,z),(x-w*.72,y+h,z),(x+w*.74,y+h,z),(x+w,y+h*.68,z),(x+w,y,z)],min(17,w*.19),8)
    pin(grip,x,y+h,z,w*.23,w*1.28,'x')
def louvers(x,y,z,w,n):
    for i in range(n):
        block(grip,x,y+26*i,z,w,15,12)
        block(iron,x,y+26*i+8,z+5,w,5,21)
def case(x,y,z,w,h,d,m):
    block(m,x,y+h*.5,z,w,h,d,14)
    block(ink,x,y+h*.76,z,w+13,17,d+9)
    for s in [-1,1]:
        a=x+w*.34*s
        block(iron,a,y+h*.76,z+d*.52,41,97,27,6)
        block(tin,a,y+h*.76,z+d*.55+8,29,53,14,4)
        block(grip,a,y+17,z,53,34,d+6)
    tag(x,y+h*.39,z+d*.5+4,w*.35)
def spindle(x,z,h,r,m,n=12):
    turned('Pressure vessel',m,x,0,z,[(0,r*.78),(h*.04,r*.88),(h*.12,r),(h*.81,r),(h*.9,r*.92),(h*.97,r*.69),(h,r*.36)],'y',n)
    for y in [.13,.71]:pin(ink,x,h*y,z,r*1.034,24,'y',n)
    pin(tin,x,h+21,z,r*.26,60)
    pin(brass,x,h+55,z,r*.37,21)
    tube(bronze,(x,h+42,z),(x+r*.79,h+42,z),13)
    tag(x,h*.58,z+r,r*.91)

# Salvage department. Each head has a different working edge and mechanical fastening.
for i,key in enumerate(['b6_sledgehammer_01','b7_hatchet','b6_pipe_wrench','b7_adjustable_wrench','b7_screwdriver']):
    begin('ph_'+key)
    h=[727,506,481,427,261][i]
    turned('Reinforced shank',[wood,iron,red,iron,tin][i],0,0,0,[(0,22),(25,23),(113,16),(h-63,12 if i==4 else 19),(h,6 if i==4 else 23)],'y',10)
    pin(grip,0,101,0,24,182)
    for j in range(10):pin(iron if j not in (2,3) else ochre,0,16+18*j,0,26,6)
    pin(brass,0,196,0,23,14)
    if i==0:
        turned('Peened striker',iron,0,h,0,[(-149,48),(-136,60),(-105,61),(-72,47),(72,47),(105,61),(136,60),(149,48)],'x',8)
        for s in [-1,1]:pin(tin,149*s,h,0,46,6,'x',8)
        pin(bronze,0,h+48,0,21,19)
    if i==1:
        panel('Wedge',iron,0,h,0,[(-72,-32),(31,-43),(149,-105),(162,-12),(146,58),(-72,36)],52,6)
        panel('Hone',tin,0,h,0,[(119,-91),(150,-105),(164,-11),(148,60),(121,51)],54,3)
        pin(tin,0,h,0,13,71,'z')
    if i in (2,3):
        panel('Hook',iron,0,h,0,[(-42,-81),(29,-57),(39,22),(92,32),(99,64),(-19,71),(-46,29)],61,6)
        block(tin,63,h-29,0,74,32,49,6)
        pin(brass,0,h-37,0,39,43)
        for j in range(6):pin(grip,0,h-55+j*7,0,39.6,2)
        ribs(iron,37,h-11,0,4,8,43,9,7)
        if i==2:
            block(red,-33,h-43,0,26,156,76,6)
            block(tin,55,h+24,0,58,14,63)
        else:pin(grip,-14,h+39,0,13,66,'z')
    if i==4:
        block(tin,0,h+11,0,23,28,5,1)
        ribs(blue,-16,119,19,4,111,12,5,8)
for i,key in enumerate(['b4_bolt_cutters_01','b7_pliers']):
    begin('ph_'+key)
    h=644 if not i else 321
    for s in [-1,1]:
        tube(iron,(s*89,12,0),(s*23,h,0),16)
        tube(red if i else ochre,(s*89,5,0),(s*71,h*.32,0),23)
        block(iron,s*27,h,0,44,138,52,7,s*.11)
        panel('Die',tin,s*23,h+95,0,[(-19,-56),(23,-49),(17,36),(5,63),(-9,69)],34,4,s*.16)
        pin(brass,s*29,h+7,0,15,88,'z',6)
    for s in [-1,1]:block(ink,0,h+21,s*32,119,61,11,5)
    pin(tin,0,h+22,0,21,91,'z',6)

begin('ph_b7_bench_vice_01')
pin(iron,0,39,0,153,77)
block(blue,0,139,0,402,146,172,26)
for s in [-1,1]:
    block(blue,s*117,238,0,97,144,191,19)
    block(tin,s*76,309,0,47,51,221,6)
    ribs(iron,s*119-29,204,97,7,93,13,5,16)
pin(iron,0,166,0,29,531,'x')
pin(brass,264,166,0,49,38,'x')
pin(tin,268,163,0,11,275)
for y in [29,299]:pin(ink,268,y,0,18,24)

# Drum seams, rolled lips, shedding traffic paint and the lid on its wire.
def drum(x,z,r,h,m):
    turned('Rolled shell',m,x,0,z,[(0,r*.96),(19,r),(h-19,r),(h,r*.94)],'y',16)
    for j,y in enumerate([17,h*.27,h*.67,h-14]):
        pin(iron if j in (0,3) else bronze,x,y,z,r*1.04,22,'y',16)
    pin(ink,x+r*.63,h+8,z,r*.13,22)
    tag(x,h*.52,z+r,r*.81)
for i,name in enumerate(['barrel_01','barrel_02','barrel_03','barrel_stove','metal_trash_can','b4_can_rusted','b4_cleaner_tin_01']):
    begin('ph_'+name)
    drum(0,0,271,811,[bronze,blue,iron,ink,lining,bronze,bone][i])
    if i==0:
        for j in range(3):pin(ochre,0,631+j*31,0,273,19,'y',16)
    if i==1:hose(grip,[(171,822,0),(238,1011,11),(321,973,94),(354,614,141),(303,311,169)],23)
    if i==2:
        for s in [-1,1]:block(iron,s*276,411,0,58,851,49,8)
        flange(iron,0,662,270,82,61)
    if i==3:
        pin(iron,0,1081,-93,98,577)
        pin(tin,0,1341,-93,121,26)
        block(grip,0,321,254,281,332,63,18)
        block(amber,0,342,291,208,156,22)
        ribs(ink,-94,342,311,23,211,21,7,31)
    if i==4:
        pin(iron,0,833,0,302,47)
        gripbar(0,850,0,91,61)
        for j in range(16):pin(iron,267*cos(j*pi/8),396,267*sin(j*pi/8),13,682)
    if i>4:
        gripbar(0,811,0,177,128,bronze)
        pin(red if i==6 else grip,0,701,0,273,62,'y',16)
        if i==6:pin(ink,-167,846,0,61,81)
begin('grit_b2_oil_drum_cluster')
for x,z,m in [(-219,-99,iron),(202,-95,bronze),(-28,268,red)]:drum(x,z,191,782,m)
hose(grip,[(-99,789,-99),(-91,942,-32),(63,921,117),(103,801,268)],21)
for i,name in enumerate(['propane_tank','small_lpg_tank','b4_brass_blowtorch','b3_fire_hydrant']):
    begin('ph_'+name)
    h=[1011,634,461,762][i]
    spindle(0,0,h,211,[wine,bone,brass,red][i],18)
    if i==0:gripbar(0,h,0,141,148)
    if i==1:ring(red,0,h+88,0,151,23,0,5.24,18,pi/2)
    if i==2:
        hose(brass,[(0,h,0),(0,h+144,0),(77,h+204,0),(224,h+204,0)],29)
        pin(ink,236,h+204,0,49,139,'x')
        gripbar(-151,h,0,72,194)
        dial(0,h+136,37,48)
    if i==3:
        flange(iron,0,398,216,139,106)
        pin(bronze,0,488,0,86,612,'x')
        for s in [-1,1]:pin(iron,s*303,488,0,102,51,'x',8)
        hose(grip,[(-293,491,0),(-311,231,144),(-164,166,302),(0,342,283)],11)

# Sorting and freight
for i,name in enumerate(['b6_industrial_pastic_container','b6_metal_jerrycan','b7_jug_01','b4_ammo_box','b6_plastic_crate_01','b8_plastic_crate_02']):
    begin('ph_'+name)
    m=[bone,blue,pearl,iron,ochre,wine][i]
    if i<3:
        w=[511,397,297][i]
        block(m,0,258,0,w,505,246,41)
        pin(ink,-w*.31,533,0,57,51)
        pin(m,-w*.31,569,0,49,21)
        for z in [-47,0,47]:gripbar(46,497,z,w*.24,86,m)
        for s in [-1,1]:
            if i==1:block(iron,0,272,s*124,32,388,21,5,.79*s)
            block(ink,0,244,s*126,w*.66,129,9)
            block(brass if i!=2 else red,0,231,s*131,w*.66,32,6)
            block(m,0,304,s*126,48 if i==1 else w*.69,193 if i==1 else 21,12,4,-.79 if i==1 else 0)
        tag(0,272,138,130)
    elif i==3:
        case(0,0,0,483,329,309,m)
        gripbar(0,317,0,119,53)
        for s in [-1,1]:ribs(ink,231*s,163,-67,17,144,31,1,1)
    else:
        block(ink,0,23,0,657,46,514,7)
        for s in [-1,1]:
            z=236*s
            ribs(m,-297,226,z,24,414,39,12,54)
            for y in [91,199,306,417]:
                block(m,0,y,z,659,31,42)
                block(m,s*308,y,0,41,31,474)
            for t in [-1,1]:block(m,304*t,218,z,49,429,48,5)
            if i==5:block(iron,0,212,z,31,598,43,0,.987*s)
        if i==4:
            for x in [-157,157]:spindle(x,0,449,147,blue,8)
        else:case(0,46,-84,461,384,262,iron)
for i,name in enumerate(['trashbag','b4_cement_bag']):
    begin('ph_'+name)
    tailor('Creased sack',grip if i==0 else wood,[(0,206,113,0,0),(57,289,179,0,0),(167,312,166,-14,0),(381,281,131,10,26),(518,89 if not i else 273,69,31,0),(561,41 if not i else 261,13,39,0),(663,136 if not i else 281,56 if not i else 14,49,0)],29,.102)
    if i:
        block(ink,0,288,176,298,186,22,6,.05)
        tag(0,318,191,236)
        for j in range(3):block(bone,0,260-14*j,191,216-j*38,4,7)
    else:
        pin(ochre,41,561,0,53,24)
        for j in range(11):
            a=2*pi*j/11
            hose(ink,[(42,561,0),(237*cos(a),423,113*sin(a)),(316*cos(a),182,168*sin(a)),(212*cos(a),47,154*sin(a))],9)

def wheels(w,d):
    for s in [-1,1]:
        for t in [-1,1]:
            x,z=s*w,t*d
            block(iron,x,132,z,61,132,67)
            pin(grip,x,71,z,71,57,'x',12)
            pin(brass,x,71,z,37,64,'x')
def frame(w,d,b,h,m):
    for s in [-1,1]:
        for t in [-1,1]:
            block(m,s*w,(b+h)/2,t*d,42,h-b,44,4)
        block(m,0,h,s*d,w*2+39,45,43)
        block(m,s*w,h,0,43,45,d*2)
def drawers(y,n,w,m):
    block(ink,0,y+77*n,0,w,154*n,526,15)
    for j in range(n):
        block(m,0,y+77+j*154,267,w-62,139,32,6)
        block(iron,0,y+106+j*154,297,w*.78,26,52,5)
        tag(-w*.26,y+54+j*154,285,87)
for i,name in enumerate(['b3_metal_tool_chest','b5_drawer_cabinet','b6_tool_cart','b3_industrial_storage_cart','b3_hand_truck','b3_portable_welding_cart']):
    begin('ph_'+name)
    if i==4:
        pin(iron,0,121,0,33,582,'x')
        for s in [-1,1]:
            pin(grip,256*s,119,0,119,69,'x',16)
            pin(brass,256*s,119,0,61,77,'x')
            hose(iron,[(s*181,26,0),(s*181,1177,0),(s*171,1266,-67),(s*167,1277,-196)],27)
            pin(grip,s*167,1277,-189,35,147,'z')
        for j in range(6):block(red,0,181+j*172,0,356,38,33)
        block(iron,0,24,164,481,47,357,9)
        case(0,47,181,451,369,297,blue)
        continue
    if i!=1:wheels(297,201)
    y=4 if i==1 else 183
    block(iron,0,y,0,741,56,561,11)
    if i<=2:
        n=[4,8,3][i]
        drawers(y+28,n,726,[red,iron,blue][i])
        block(tin,0,y+154*n+61,0,758,71,558,9)
        if i==0:case(37,897,-38,491,177,313,iron)
        if i==2:
            frame(332,244,711,987,iron)
            pin(grip,0,999,245,29,456,'x')
    elif i==3:
        frame(341,243,203,912,blue)
        for s in [-1,1]:
            ribs(iron,-297,524,244*s,11,606,13,14,46)
            for j in range(4):block(iron,0,346+j*136,244*s,663,11,11)
        case(0,211,0,551,386,347,bronze)
        case(-41,598,0,382,238,301,iron)
    else:
        block(blue,142,517,0,321,615,442,22)
        louvers(142,367,224,211,6)
        dial(141,668,226,76)
        pin(red,-148,633,0,139,848)
        pin(iron,-148,1054,0,111,64)
        pin(brass,-148,1114,0,48,134)
        for j in range(4):ring(grip,-83,598,276+j*23,211-11*j,13,.4,6.51)
        hose(bronze,[(-111,1101,0),(61,1158,0),(247,1111,144),(207,777,222)],19)
for i,name in enumerate(['b4_worn_metal_rack','b5_steel_frame_shelves_02','steel_frame_shelves_01']):
    begin('ph_'+name)
    frame(559,252,0,1911,[bronze,blue,iron][i])
    for s in [-1,1]:block(iron,0,962,-256,42,2176,31,0,s*.532)
    for j in range(4):
        y=114+j*461
        if not i and j==2:
            block(iron,61,y-156,0,946,41,461,0,.332)
            continue
        block(wood if not i else iron,0,y,0,1114,36,492)
        if (j+i)%3:
            case(224*(-1)**j,y+18,0,529,268+j*26,377,[iron,wine,blue,bone][j])
        elif i==1:
            for k in range(5):pin(iron,-436+k*212,y+123,0,98,456,'z',8)
        else:ribs(ink,-416,y+183,0,63,331,311,5+j,76,.09)

# Telephone exchanges and magnetic recorders
for i,name in enumerate(['grit_noir_callbox','ph_b3_korean_public_payphone_01','ph_television_02','ph_vintage_spacecraft_instrument','grit_b2_breaker_cabinet','ph_b3_power_box_01','ph_utility_box_01','ph_utility_box_02','grit_noir_conduit_junction']):
    begin(name)
    m=[wine,blue,wood,bone,iron,ochre,blue,iron,ink][i]
    b=771 if i<2 else 66
    if i<2:
        block(iron,0,403,0,249,797,232,26)
        block(grip,0,43,0,491,82,372,16)
    else:block(grip,0,41,0,557,82,311,14)
    h=[763,651,521,493,1036,851,746,701,711][i]
    w=771 if i in (2,3) else 563
    block(m,0,b+h/2,0,w,h,404,21)
    block(ink,0,b+h/2,212,w-56,h-81,28,8)
    if i<4:
        x=51 if i<2 else -76
        y=b+h*(.73 if i<2 else .54)
        block(iron,x,y,231,w*.73,h*.34 if i<2 else h*.75,63,29)
        block(lens,x,y,255,w*.66,h*.27 if i<2 else h*.67,52,21)
        for j in range(9):
            block(teal if j==2 else blue,x-127,y+(j-4)*14,282,47+sin(j)*18,4,4)
        block(ice if i==3 else amber,x+37,y+18,282,99,4,3)
        if i==1:
            for s in [-1,1]:block(blue,301*s,b+h*.5,116,43,h,633,19)
            block(bone,0,b+h+109,0,624,127,269,9)
            block(milk,0,b+h+109,143,532,49,21)
            ribs(blue,-211,b+h+109,159,23,61,11,8,42)
        if i<2:
            block(ink,0,b+h+16,107,627,54,739,11)
            for k in range(4):ribs(tin,26,b+121+k*57,245,48,41,44,3,61)
            pin(grip,-144,b+342,289,38,343)
            for dy in [-176,176]:pin(iron,-144,b+342+dy,311,61,163,'z')
            hose(grip,[(-146,b+176,345),(-207,b-61,417),(-128,b-212,386),(44,b-113,326),(67,b+77,232)],14)
            tag(-11,b+h-42,228,124)
        else:
            for j in range(2):
                if i==3:dial(266,b+173+j*148,238,63,j-.4)
                else:pin(tin,269,b+263+j*98,261,38,77,'z')
            louvers(267,b+86,237,121,4)
            if i==2:
                for s in [-1,1]:tube(tin,(0,b+h,0),(s*281,b+h+306,-46),7)
            else:gripbar(0,b+h,0,211,79)
    else:
        block(m,-42,b+h/2,237,396,h-109,41,11)
        louvers(-61,b+134,261,269,5+i%4)
        tag(-88,b+h-183,261,213)
        for j in range(4):
            pin(iron,192,b+h-109-j*72,241,26,52,'z')
            pin([alarm,amber,m,ink][j],192,b+h-109-j*72,271,14,11,'z')
        if i in (4,6):dial(-51,b+h*.55,271,91)
        if i in (5,7):block(red,13,b+h*.54,273,33,193,51,6,i-6)
        for j in range(i-2):
            x=-199+j*68
            hose([iron,bronze,ink][j%3],[(x,b+h,0),(x,b+h+77,0),(x+31,b+h+153+j*9,-71),(x+49,b+h+251+(j*79)%173,-71)],21)
            pin(brass,x,b+h,0,32,104)
        if i==8:cable(108,676,233,479,4)

# Fixtures: hinged flood heads, a sodium tube under expanded metal and an open arc.
for i,name in enumerate(['b5_hanging_industrial_lamp','b5_industrial_caged_sconce','industrial_pipe_lamp','street_lamp_01','security_light','flood_light_single']):
    begin('ph_'+name)
    if i<3:
        turned('Reflector',iron,0,521,0,[(0,227),(24,226),(96,124),(146,86),(211,81)])
        pin(ink,0,506,0,237,21)
        pin(amber if i!=1 else milk,0,288,0,67,402)
        for j in range(10):
            a=pi*.2*j
            hose(iron,[(193*cos(a),513,193*sin(a)),(149*cos(a),116,149*sin(a)),(77*cos(a),32,77*sin(a))],9)
        for y,r in [(32,88),(177,156),(319,174)]:ring(bronze,0,y,0,r,13,n=16,tilt=pi/2)
        if not i:
            pin(grip,0,911,0,18,376)
            ring(iron,0,1177,0,92,16)
        if i==1:block(iron,0,356,-187,143,712,62,11)
        if i==2:
            hose(bronze,[(0,718,0),(0,891,0),(-298,891,0),(-298,71,0),(0,71,0)],37,9)
            flange(iron,-298,221,0,112,94)
    else:
        h=[2462,611,338][i-3]
        if i==3:
            pin(iron,-247,h*.5,0,61,h)
            pin(grip,-247,283,0,137,566)
            hose(iron,[(-247,h,0),(-247,h+433,0),(-116,h+553,0),(223,h+553,0),(223,h+194,0)],42,8)
        elif i==4:
            block(iron,-279,434,0,62,866,202,9)
            tube(iron,(-278,237,0),(197,629,0),44)
        else:
            block(ink,0,42,0,526,84,341,11)
            for s in [-1,1]:block(iron,s*239,203,0,47,341,72)
        x=194 if i!=5 else 0
        if i==5:
            for a in range(3):
                t=a*2*pi/3
                tube(ochre,(0,-59,0),(420*cos(t),-799,420*sin(t)),21)
                pin(grip,420*cos(t),-799,420*sin(t),36,61)
            pin(ink,0,-13,0,62,223)
        block(ink,x,h,0,449,396,286,29)
        block(tin,x,h,142,412,349,42,18)
        block(grip,x,h,162,388,323,39,14)
        for k in range(5):block(milk if i!=3 else amber,x,h-117+k*58,183,321,32,23,5)
        ribs(iron,x-164,h,202,11,339,19,7,55)
        ribs(iron,x-174,h,-153,23,336,81,8,49)
        pin(brass,x,h,0,47,561,'x')

# Plant room
for i,name in enumerate(['ph_b5_old_military_compressor','ph_b3_portable_generator','grit_noir_sump_pump','ph_b5_drill_press_01','ph_exterior_aircon_unit','ph_b5_modular_industrial_pipes_01']):
    begin(name)
    plinth(841,622)
    if i<=2:
        turned('Accumulator',[blue,iron,wine][i],0,367,0,[(-391,119),(-344,184),(-243,201),(263,201),(344,162),(391,89)],'x',14)
        for x in [-254,254]:pin(ink,x,367,0,208,42,'x',14)
        if i==1:
            frame(389,282,142,936,ochre)
            for s in [-1,1]:
                tube(ochre,(s*372,166,282),(s*281,917,282),27)
                pin(ink,s*331,321,304,32,214)
            block(ochre,0,903,277,727,91,29,6)
            tag(-79,903,297,176)
            pin(grip,0,914,0,41,661,'x')
        if i==0:
            pin(iron,0,322,0,29,936,'x')
            for s in [-1,1]:
                pin(grip,s*436,322,0,214,71,'x',18)
                pin(iron,s*436,322,0,138,84,'x',12)
                pin(tin,s*436,322,0,62,97,'x',6)
            hose(iron,[(-403,451,0),(-461,913,0),(-471,998,-91),(-471,998,-287)],23)
        block(iron,-111,678,0,492,249,446,26)
        ribs(ink,-312,694,219,23,224,45,11,37)
        flange(iron,237,664,116,162,226)
        dial(237,665,241,96)
        for k in range(3):hose([bronze,iron,grip][k],[(-242+k*71,781,0),(-242+k*71,943,0),(139+k*47,943-k*41,0),(241,693,0)],19)
        if i==2:
            hose(ink,[(-311,361,0),(-488,361,0),(-488,1098,0),(-221,1098,0)],71,12)
            ring(red,-479,877,127,132,19)
            pin(tin,-479,877,0,31,297,'z')
    if i==3:
        pin(tin,0,793,-169,62,1362)
        block(blue,0,1319,0,412,311,661,39)
        louvers(0,1231,331,244,6)
        block(iron,0,706,0,439,71,537,13)
        pin(iron,0,1094,171,71,226)
        pin(tin,0,918,171,19,184)
        for j in range(3):
            a=j*2*pi/3
            x,y=211+242*cos(a),1251+242*sin(a)
            tube(iron,(211,1251,0),(x,y,0),14)
            pin(red,x,y,0,37,77,'z')
    if i==4:
        block(bone,0,559,0,821,797,493,22)
        pin(grip,-69,554,251,301,61,'z',24)
        for j in range(8):
            a=pi*j/4
            vane(iron,-69+144*cos(a),554+144*sin(a),298,119,283,a-1.11)
        for r in range(44,309,51):ring(tin,-69,554,336,r,7,n=19)
        ribs(ink,271,559,249,14,613,21,5,24)
        tag(299,892,249,139)
    if i==5:
        for j in range(4):
            x=-293+j*192
            y=1231+j*126
            hose([bronze,iron,ink,blue][j],[(x,112,0),(x,y-131,0),(x,y,112),(x,y,276)],76,12)
            for a in range(3):pin(iron,x,266+a*366,0,91,53)
            flange(iron,x,y,276,96,59)
        block(iron,0,754,-91,828,84,81)
        ring(red,87,802,158,172,18)
        pin(brass,87,802,81,41,151,'z')

for i,name in enumerate(['ph_concrete_road_barrier','ph_concrete_road_barrier_02','grit_b2_rebar_barricade','ph_b5_wet_floor_sign_01']):
    begin(name)
    if i==3:
        for s in [-1,1]:
            for x in [-181,181]:tube(ochre,(x,12,s*216),(x,874,0),22)
            block(ochre,0,438,s*111,367,519,53,13)
            for a in [-1,1]:block(grip,68*a,449,s*141,26,298,11,0,.49*a)
            block(grip,0,317,s*141,276,26,11)
            block(ink,0,423,s*141,31,102,13)
        pin(ink,0,874,0,27,408,'x')
    else:
        block(concrete,0,126,0,1121,252,576,31)
        block(concrete,0,351,0,1096,296,386,21)
        block(concrete,0,611,0,1081,261,212,16)
        if i==0:
            for x in [-352,0,352]:
                block(iron,x,269,236,132,461,56,11,-.11)
                for y in [127,371]:pin(bronze,x,y,272,26,34,'z',6)
        for s in [-1,1]:
            z=113*s
            block(grip,0,613,z,991,157,31)
            ribs(ochre if i!=1 else bone,-421,616,z*1.17,71,153,13,9,106,.46*s)
            gripbar(315*s,741,0,67,71)
        if i==2:
            for j in range(11):
                x=j*92-459
                hose(bronze,[(x,667,0),(x,931,0),(x+104*sin(j),1127+133*cos(j*3),55)],14)
            tube(ink,(-531,817,0),(551,1044,0),21)
        elif i==1:
            block(wine,0,826,0,331,172,143,19)
            for x in [-79,79]:pin(amber,x,826,77,51,36,'z')
begin('ph_water_manhole_cover')
pin(iron,0,57,0,397,114,'y',32)
pin(grip,0,114,0,349,11,'y',32)
for r in [114,213,322]:ring(iron,0,119,0,r,16,n=26,tilt=pi/2)
for j in range(18):
    a=j*pi/9
    tube(iron,(103*cos(a),119,103*sin(a)),(309*cos(a),119,309*sin(a)),13)
pin(bronze,0,121,0,81,21,'y',16)
