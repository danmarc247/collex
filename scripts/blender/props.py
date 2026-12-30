"""Machines and rubble that belong to one place each. Dimensions in millimetres. Registry names are save IDs."""
def dial(x,y,z,r,angle=.61):
    pin(brass,x,y,z,r,24,'z',16)
    pin(pearl,x,y,z+14,r*.84,9,'z',16)
    block(ink,x,y,z+20,r*.09,r*1.24,4,0,angle)
    for i in range(-4,5):block(red if i==4 else iron,x+r*.67*sin(i*.46),y+r*.67*cos(i*.46),z+20,4,r*.2,3,0,-i*.46)
def louvers(x,y,z,w,n):
    for i in range(n):
        block(grip,x,y+26*i,z,w,15,12)
        block(iron,x,y+26*i+8,z+5,w,5,21)

# Drum seams, rolled lips, shedding traffic paint.
def drum(x,z,r,h,m):
    turned('Rolled shell',m,x,0,z,[(0,r*.96),(19,r),(h-19,r),(h,r*.94)],'y',16)
    for j,y in enumerate([17,h*.27,h*.67,h-14]):
        pin(iron if j in (0,3) else bronze,x,y,z,r*1.04,22,'y',16)
    pin(ink,x+r*.63,h+8,z,r*.13,22)
    tag(x,h*.52,z+r,r*.81)
begin('grit_b2_oil_drum_cluster')
for x,z,m in [(-219,-99,iron),(202,-95,bronze),(-28,268,red)]:drum(x,z,191,782,m)
hose(grip,[(-99,789,-99),(-91,942,-32),(63,921,117),(103,801,268)],21)

# A call box whose handset hangs on its hose, and a breaker cabinet with cut leads.
begin('grit_noir_callbox')
block(iron,0,403,0,249,797,232,26)
block(grip,0,43,0,491,82,372,16)
block(wine,0,1152.5,0,563,763,404,21)
block(ink,0,1152.5,212,507,682,28,8)
y=771+763*.73
block(iron,51,y,231,563*.73,763*.34,63,29)
block(lens,51,y,255,563*.66,763*.27,52,21)
for j in range(9):block(teal if j==2 else blue,-76,y+(j-4)*14,282,47+sin(j)*18,4,4)
block(amber,88,y+18,282,99,4,3)
block(ink,0,1550,107,627,54,739,11)
for k in range(4):ribs(tin,26,892+k*57,245,48,41,44,3,61)
pin(grip,-144,1113,289,38,343)
for dy in [-176,176]:pin(iron,-144,1113+dy,311,61,163,'z')
hose(grip,[(-146,947,345),(-207,710,417),(-128,559,386),(44,658,326),(67,848,232)],14)
tag(-11,1492,228,124)
begin('grit_b2_breaker_cabinet')
block(grip,0,41,0,557,82,311,14)
block(iron,0,584,0,563,1036,404,21)
block(ink,0,584,212,507,955,28,8)
block(iron,-42,584,237,396,927,41,11)
louvers(-61,200,261,269,5)
tag(-88,919,261,213)
for j in range(4):
    pin(iron,192,993-j*72,241,26,52,'z')
    pin([alarm,amber,iron,ink][j],192,993-j*72,271,14,11,'z')
dial(-51,66+1036*.55,271,91)
for j in range(2):
    x=-199+j*68
    hose([iron,bronze][j],[(x,1102,0),(x,1179,0),(x+31,1255+j*9,-71),(x+49,1353+(j*79)%173,-71)],21)
    pin(brass,x,1102,0,32,104)

# A sump pump: accumulator, gearbox and the riser with its hand wheel.
begin('grit_noir_sump_pump')
plinth(841,622)
turned('Accumulator',wine,0,367,0,[(-391,119),(-344,184),(-243,201),(263,201),(344,162),(391,89)],'x',14)
for x in [-254,254]:pin(ink,x,367,0,208,42,'x',14)
block(iron,-111,678,0,492,249,446,26)
ribs(ink,-312,694,219,23,224,45,11,37)
flange(iron,237,664,116,162,226)
dial(237,665,241,96)
for k in range(3):hose([bronze,iron,grip][k],[(-242+k*71,781,0),(-242+k*71,943,0),(139+k*47,943-k*41,0),(241,693,0)],19)
hose(ink,[(-311,361,0),(-488,361,0),(-488,1098,0),(-221,1098,0)],71,12)
ring(red,-479,877,127,132,19)
pin(tin,-479,877,0,31,297,'z')

# Heap of a broken wall: castings, a slab that leans on them, bars that were torn out of it.
begin('grit_b2_rebar_barricade')
chunk(concrete,-262,-28,560,470,250,520,3,9)
chunk(concrete,292,38,500,430,120,335,8,9)
chunk(concrete,52,196,300,176,60,190,5,7)
chunk(concrete,-436,196,210,170,40,120,11,6)
chunk(concrete,462,-206,180,158,50,150,14,6)
chunk(slate,120,-222,190,126,40,110,17,6)
pose=posed((58,300,-22),x=-.16,y=.22,z=.62)
chunk(concrete,0,0,330,150,600,690,21,8)
block(ink,0,214,77,250,9,5)
block(ink,-34,402,76,190,8,5,0,.21)
for j in range(5):rod(iron,-112+j*54,600,-26+(j%2)*46,250+66*jit(j,5),j+31,12,.8)
pose=None
for j in range(4):rod(iron,-420+j*92,330+18*j,-70+44*(j%3),470+110*jit(j,9),j+52,11,.62)
tube(iron,(-300,410,30),(-262,1238,-36),11)
hose(iron,[(-262,1238,-36),(-238,1252,-24),(-196,1249,14),(-160,1206,60)],10)
pose=posed((250,250,176),x=.5,y=-.3,z=-.24)
block(iron,0,0,0,372,150,9,2)
ribs(iron,-150,0,10,16,138,12,5,74)
pose=None
hose(grip,[(-520,16,120),(-402,18,262),(-190,20,274),(60,18,268),(250,20,240),(420,24,262)],15,6)
block(iron,0,1,0,1112,3,568)

def skid(w,d,m=grip):
    for t in [-1,1]:block(m,0,34,t*(d/2-44),w,68,76,9)
    for s in [-1,1]:block(ink,s*(w/2-52),58,0,62,30,d-60)
def carcass(m,w,h,d,y=68,shut=True):
    """Frame of angle iron with set-back sheets, ribbed sides and a lid that throws off water."""
    core_w,core_d=w-66,d-54
    block(ink,0,y+h/2,-10 if shut else -40,core_w,h-10,core_d-(20 if shut else 80))
    for s in [-1,1]:
        for t in [-1,1]:block(iron,s*(w/2-24),y+h/2,t*(d/2-24),46,h,46,6)
        block(m,s*(w/2-27),y+h/2,0,20,h-40,d-92)
        for j in range(5):block(m,s*(w/2-14),y+h*(.14+.18*j),0,26,h*.07,d-98,5)
    block(iron,0,y+h+13,0,w,28,d,9)
def fins(m,y,w,d,tall,count):
    """Cooling fins across the lid: what a player sees from above."""
    for j in range(count):
        if count>7 and j==count-3:
            block(m,(j-(count-1)/2)*w/count+9,y+tall*.36,-12,9,tall*.8,d,0,-.34)
            continue
        block(m,(j-(count-1)/2)*w/count,y+tall/2,0,10,tall,d)
    for t in [-1,1]:tube(iron,(-w/2,y+tall*.55,t*d*.33),(w/2,y+tall*.55,t*d*.33),8)
def leaf(m,w,h,d=26):
    """A pressed door, hinged at x = 0, that opens towards +x."""
    block(m,w/2,0,0,w,h,d,8)
    block(ink,w/2,h*.17,d/2+1,w-62,h*.46,5)
    block(m,w/2,h*.17,d/2+4,w-84,h*.42,10,5)
    for j in range(4):block(iron,w/2,-h*.38+j*30,d/2+6,w-74,9,18,3)
    for y in [-h*.36,0,h*.36]:pin(iron,4,y,d/2+4,12,72)

begin('grit_noir_conduit_junction')
skid(560,400)
carcass(iron,560,470,400)
pose=posed((-240,302,192))
leaf(ink,480,420)
pose=None
tag(120,380,215,150)
for j,m in enumerate([alarm,milk,milk]):pin(m,-150+j*36,470,214,9,16,'z',8)
# Conduits climb out of the lid and cross on two rails; the last one was cut.
for t,y in [(-120,860),(-120,1080)]:block(iron,0,y,t-26,548,34,24,4)
for s in [-1,1]:block(iron,s*256,860,-146,30,630,28,4)
for j in range(5):
    x=-212+j*92
    top=[1150,1010,1168,930,760][j]
    m=[iron,ink,slate,iron,ink][j]
    if j<4:hose(m,[(x,560,-60),(x,top-70,-62),(x+6,top-18,-84),(x+14,top,-140),(x+14,top,-198)],29-j*2,9)
    else:hose(m,[(x,560,-60),(x,690,-62),(x+2,742,-60)],30,9)
    for y in [596,top-190]:
        if y<top-60:pin(tin if y<600 else iron,x,y,-61,40-j*2,34,'y',8)
for j in range(5):
    r=11-j
    hose([grip,iron,grip,ink,grip][j],[(158+4*j,720,-60),(170+10*j,850+30*j,-40+10*j),(236+18*j,900+22*j,40+22*j),(330+20*j,700,130+20*j),(368+18*j,360-30*j,190+22*j),(400+22*j,70+30*j,250+26*j)],r,6)
    pin(tin,400+22*j,58+30*j,250+26*j,r+1,26,'y',6)
fins(slate,566,150,150,60,4)
flange(iron,-150,650,0,62,60)
