"""Architectural details, built at the pivots of the existing floor plans."""
# The Gallery. Repeated narrow incisions run from the arch into the lintel.
def jamb(name,w,h,d,n):
    begin(name)
    block(bone,0,0,-d*.13,w,h,d*.74,19)
    for s in [-1,1]:
        block(bone,s*w*.363,0,d*.32,w*.273,h-47,d*.34,14)
        block(iron,s*w*.184,-61,d*.25,w*.039,h-283,d*.41)
        for t in [-1,1]:
            block(iron,0,t*(h*.5-73),0,w*1.03,116,d,8)
    block(grip,0,-213,d*.26,w*.187,h-779,d*.24,9)
    for j in range(n):block(tin,0,h*.32-j*93,d*.4,w*.35,23,d*.18,0,.17)
jamb('d0_archPillar',650,4400,650,13)
jamb('d0_portalPillar',450,3400,550,6)
jamb('d1_gatePylon',700,4200,700,17)
begin('d0_archLintel')
block(bone,0,89,-39,6800,319,633,21)
for s in [-1,1]:
    block(iron,1741*s,-114,21,3273,172,644,16)
    ribs(ink,2840*s-314,114,311,31,271,53,9,83)
    block(bone,s*1611,63,306,2113,152,61,23)
pin(iron,0,0,231,256,186,'z',24)
pin(ink,0,0,321,183,71,'z',24)
pin(tin,0,0,354,72,41,'z',16)
begin('d0_archTrim')
for s in [-1,1]:
    block(violet,1582*s,11,0,3019,86,736,13)
    for j in range(3):block(violet,(174+j*81)*s,-39,0,31,56,781)
begin('d0_portalHeader')
block(ink,0,67,0,3196,283,592,31)
for s in [-1,1]:
    block(iron,886*s,-119,0,1431,157,441,17)
    ribs(tin,1089*s-219,32,279,28,226,79,8,66,.31)
block(iron,0,-19,296,611,134,31,6)
begin('d0_consoleBase')
tailor('Lectern',iron,[(-575,571,366,0,0),(-471,573,367,0,0),(-383,407,281,0,-29),(297,344,239,0,-82),(438,596,347,0,0),(575,596,351,0,0)],8)
ribs(ink,-219,-16,144,31,639,94,11,44)
block(iron,0,529,0,1181,102,713,16)
for s in [-1,1]:hose(iron,[(s*453,449,199),(s*403,367,229),(s*366,-218,199),(s*413,-414,179)],26)
begin('d0_consoleBeacon')
turned('Lens',violet,0,0,0,[(-59,119),(-41,142),(-23,111),(17,111),(48,99),(58,81)],'y',14)
def dais(name,w,h,n):
    begin(name)
    turned('Amphitheatre',iron,0,0,0,[(-h,w),(-h*.72,w),(-h*.51,w*.81),(.31*h,w*.78),(.48*h,w*.86),(.76*h,w*.86),(h,w*.79)],'y',n)
    for i in range(n):
        a=i*2*pi/n
        pin(bronze,w*.776*sin(a),-.08*h,w*.776*cos(a),w*.041,h*1.088,'y',6)
    hoop(tin,w*.769,h*.92,23,n=n)
dais('d0_plinthBase',1351,275,14)
dais('d1_ped',776,225,7)
dais('d4_pedestal',1071,310,16)
dais('d5_pedestal',1056,320,9)
def quartz(name,r,n,tilt):
    begin(name)
    tailor('Truncated lens',lens,[(-r,r*.04,r*.04,0,0),(-r*.36,r*.58,r*.49,0,0),(.07*r,r*.87,r*.77,0,0),(.37*r,r*.71,r*.58,tilt*r*.37,0),(.91*r,r*.17,r*.11,tilt*r,0),(r,r*.031,r*.021,tilt*r,0)],n)
    for s in [-1,1]:
        tailor('Prismatic flake',violet,[(-r*.63,r*.03,r*.03,s*r*.42,0),(r*.06,r*.17,r*.26,s*r*.803,0),(r*.52,r*.09,r*.12,s*r*.74,r*.01),(.69*r,r*.01,r*.01,s*r*.71,r*.11)],5)
quartz('d0_plinthPrism',450,7,.21)
quartz('d1_crystal',997,6,-.3)
quartz('d2_seal',149,5,0)
quartz('d4_wingNode',108,4,.27)
quartz('d4_bossCore',214,8,-.17)
quartz('d5_zoneNode',117,5,-.17)
quartz('d5_core',214,9,.42)
begin('d1_mBody')
block(bone,0,0,-93,1291,4589,656,39)
for s in [-1,1]:
    block(iron,s*412,0,276,457,4391,274,31)
    block(ink,s*539,0,417,51,4067,33)
    for i in range(7):
        block(bone,s*314,1763-i*119,393,176,81,62,7)
    for j in range(4):block(iron,s*411,j*216-1781,421,412,27,19)
begin('d1_mCore')
for j in range(5):block(violet,0,749*(j-2),0,241,731,917,31)
for s in [-1,1]:block(violet,s*141,0,0,24,3722,877)
begin('d1_floraStem')
tailor('Prong',bone,[(-499,482,455,0,0),(-311,244,251,-31,0),(111,114,151,35,-13),(498,12,17,-97,11)],7)
for j in range(5):
    a=1.25663*j
    tailor('Splinter',iron,[(-459,64,61,81*sin(a),81*cos(a)),(-124,116,68,256*sin(a),212*cos(a)),(177+49*j,5,4,383*sin(a),391*cos(a))],4)
begin('d1_archSpan')
for j in range(9):
    a=j*pi/9
    hose(bone,[(496*cos(t),496*sin(t),0) for t in [a+.009,a+.18,a+.34]],76,7)
hose(tin,[(434*cos(j*pi/19),434*sin(j*pi/19),71) for j in range(20)],13,5)
for key,w,h in [('d1_em',412,674),('d3_pylon',277,1046)]:
    begin(key)
    turned('Emitter',iron,0,0,0,[(-h,w),(-h*.83,w),(-h*.59,w*.71),(h*.43,w*.52),(h*.67,w*.81),(h*.91,w*.81),(h,w*.69)],'y',8)
    for j in range(6):
        a=pi*j/3
        hose(iron,[(w*.81*cos(a),-h*.87,w*.81*sin(a)),(w*.58*cos(a),h*.46,w*.58*sin(a))],w*.071)
    for j in range(3):pin(tin,0,h*(.52+.13*j),0,w*.847,h*.06,'y',10)
begin('d2_frame')
block(iron,0,0,0,2191,1086,93,26)
for s in [-1,1]:
    block(ink,0,s*497,54,2132,79,41,9)
    block(brass,s*1041,0,54,74,988,41,9)
ribs(iron,-929,439,57,24,62,31,32,59)
begin('d2_plaque')
panel('Cast transfer',tin,0,0,0,[(-249,-386),(161,-386),(258,-303),(258,386),(-201,386),(-249,324)],49,7)
ribs(iron,-167,-286,29,16,68,14,9,31,.27)
block(iron,0,276,26,341,32,13)
begin('d6_housing')
block(iron,0,23,0,2049,166,567,16)
for s in [-1,1]:block(ink,979*s,0,0,77,217,594,8)
ribs(tin,-891,0,284,21,131,39,23,81)
begin('d6_tube')
for s in [-1,1]:pin(light,0,0,99*s,36,1779,'x',7)
begin('d7_baffle')
block(ink,0,22,0,997,92,991,18)
ribs(iron,-421,-39,0,39,61,991,9,105,.27)
for i in [8,9]:
    begin('d'+str(i)+'_conduit')
    block(ink,0,-4,0,999,14,233 if i==8 else 216)
    for j in range(i-6):block(tin,0,6,(j-(i-7)*.5)*61,999,8,31)
