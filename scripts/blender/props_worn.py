"""The things a player passes most often, as they are after years of use. Same footprint and height as their registry."""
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

def barrier_ring(x,h,foot,wear,k):
    """Profile of a cast road barrier at x: broad foot, slope, slim top. `foot` lifts the drain arch."""
    half=[(283,foot),(280,max(foot+8,96)),(196,252),(128,338),(104-wear*.4,h-24-wear),(82-wear*.6,h-wear)]
    side=[(x+9*jit(k,j,1),y+(7*jit(k,j) if 0<j<4 else 0),z+6*jit(k,j,2)) for j,(z,y) in enumerate(half)]
    back=[(x+9*jit(k,j,4),y,-z) for j,(z,y) in reversed(list(enumerate(half)))]
    return side+back
def barrier(h,wear):
    cuts=[-556,-520,-350,-310,-170,-130,-20,60,130,170,310,350,470,548]
    arch={-310:92,-170:92,170:92,310:92}
    loft('Cast barrier',concrete,[barrier_ring(x,h,arch.get(x,0),wear.get(x,0),k) for k,x in enumerate(cuts)])
    for s in [-1,1]:
        block(grip,240*s,45,0,132,86,470)
        for t in [-1,1]:
            hose(iron,[(s*318,h-30,t*34),(s*318,h+14,t*30),(s*318,h+24,0)],10,5)
for i,name in enumerate(['ph_concrete_road_barrier','ph_concrete_road_barrier_02']):
    begin(name)
    if not i:
        # A lorry took the crown off: the bars still span the gap.
        barrier(790,{-20:210,60:262,130:120,470:40,548:150})
        for t in [-1,1]:hose(iron,[(-60,660,t*42),(10,690,t*52),(74,642,t*66),(190,676,t*44)],11,5)
        rod(iron,40,520,18,270,71,11,.7)
        rod(iron,92,540,-24,240,77,10,.8)
        for j in range(3):block(bone,-436+j*92,566,117,40,150,7,0,.42)
        block(iron,392,524,118,150,212,13,4)
        rivets(tin,336,448,127,(0,76,0),3)
        rivets(tin,448,448,127,(0,76,0),3)
        for x,y,a in [(-214,470,.3),(-196,590,-.35),(268,420,-.2)]:block(ink,x,y,121,7,150,5,0,a)
        tube(iron,(-561,150,60),(-520,150,60),13)
        tube(iron,(561,150,-60),(520,150,-60),13)
    else:
        barrier(742,{-556:120,-520:70,130:34,310:60})
        block(iron,-24,548,0,214,372,252,9)
        for t in [-1,1]:
            rivets(tin,-104,420,t*130,(0,86,0),4)
            rivets(tin,56,420,t*130,(0,86,0),4)
        block(ink,0,768,0,236,52,166,10)
        block(amber,0,832,0,118,94,82,14)
        for x in [-86,-29,29,86]:
            for t in [-1,1]:tube(iron,(x,780,t*62),(x*.8,896,t*50),7)
        for t in [-1,1]:tube(iron,(-92,897,t*50),(92,897,t*50),8)
        block(iron,0,900,0,176,14,30)
        hose(grip,[(96,770,40),(210,742,96),(330,520,148),(372,300,226),(520,92,286)],15,6)
        for j in range(3):block(bone,-452+j*92,520,116,40,140,7,0,.42)
        for x,y,a in [(-300,430,.24),(236,520,.32),(254,400,-.3)]:block(ink,x,y,130,7,140,5,0,a)
        rod(iron,-520,600,10,190,81,11,.5)
        tube(iron,(-561,170,60),(-520,170,60),13)
        tube(iron,(561,170,-60),(520,170,-60),13)

# Gas under pressure: a dented flask in a guard of flat bar, its valve strapped with hose.
begin('ph_small_lpg_tank')
dented(red,[(34,104),(52,142),(92,171),(128,178),(312,178),(326,186),(344,186),(358,178),(486,178),(536,166),(574,134),(598,78),(604,40)],[(2.1,232,24,.62,96),(5.2,430,17,.5,70)],20)
dented(ink,[(0,150),(6,156),(58,156),(64,146)],[],16)
for j in range(3):
    a=j*2*pi/3+.5
    block(grip,150*sin(a),30,150*cos(a),64,60,64,8)
for y in [168,470]:
    dented(iron,[(y-11,180),(y-8,185),(y+8,185),(y+11,180)],[(2.1,232,24,.62,96),(5.2,430,17,.5,70)],20)
    block(tin,58,y,184,54,34,18,4)
for j in range(4):
    a=j*pi/2+.35
    pose=posed((0,0,0),y=a)
    panel('Guard',iron,0,640,140,[(-34,-72),(34,-72),(26,66),(-26,66)],9)
    pin(grip,0,652,146,15,8,'z',8)
    pose=None
ring(iron,0,716,0,142,13,0,2*pi,18,pi/2)
ring(iron,0,582,0,142,9,0,2*pi,16,pi/2)
pin(tin,0,622,0,34,50)
pin(brass,0,664,0,25,54)
pin(brass,62,652,0,17,92,'x')
pin(ink,0,704,0,58,22,'y',8)
pin(tin,0,722,0,16,22)
pin(iron,96,652,0,35,46,'x',10)
hose(grip,[(116,652,0),(176,640,30),(203,560,64),(198,420,60),(194,300,74),(168,190,112),(120,96,172),(70,22,204)],11,6)
tag(-24,398,181,132)
block(ink,0,262,181,146,46,5)
block(bone,0,262,184,112,9,5)

def shell(low,high,dents,split,h=798):
    """Two coats of paint: tar to the lower hoop, the old colour above it."""
    foot=[(0,262),(10,274),(26,276),(40,266),(150,264),(split-26,265),(split-10,278),(split,279)]
    head=[(split,279),(split+10,278),(split+26,265),(420,264),(532,265),(546,278),(560,279),(572,278),(588,265),(700,264),(h-46,266),(h-30,276),(h-8,277),(h,268),(h-6,256),(h-26,252),(h-30,240)]
    dented(low,foot,dents,20)
    dented(high,head,dents,20)
for i,name in enumerate(['barrel_01','barrel_02']):
    begin('ph_'+name)
    dents=[[(.5,404,44,.62,128),(3.6,640,26,.5,84),(1.75,110,22,.6,90)],[(5.6,430,38,.7,120),(.9,660,24,.44,80),(2.7,160,26,.5,96)]][i]
    shell(ink if not i else iron,[bronze,blue][i],dents,[268,300][i])
    # The lid lies below the rim, with bungs and a pressed rib.
    ring(ink,0,770,0,150,8,0,2*pi,16,pi/2)
    pin(tin,122,776,96,38,20,'y',8)
    pin(iron,-140,774,-78,25,16,'y',8)
    if not i:
        dented(iron,[(778,268),(782,282),(806,282),(812,270),(806,258),(790,258)],[],20)
        block(iron,0,792,276,96,40,12,4)
        pin(tin,0,792,276,13,120,'x',6)
        pose=posed((0,772,0),x=.07,y=.5)
        block(slate,-26,12,-20,250,9,150,3)
        pose=None
        tube(iron,(-92,798,-110),(118,820,42),10)
        # Shreds of a label and a strap that slipped.
        pose=posed(y=.3)
        block(bone,0,680,264,150,104,4)
        block(ink,12,690,267,96,40,4,0,.06)
        pose=None
        pose=posed(y=-1.1)
        tag(0,474,267,170)
        pose=None
    else:
        pin(iron,122,850,96,24,150,'y',8)
        block(ink,122,944,96,66,74,60,9)
        pin(tin,122,1000,96,15,52)
        tube(iron,(122,1002,96),(-6,1014,30),10)
        pin(grip,-34,1015,15,17,62,'x',8)
        hose(grip,[(150,940,100),(262,956,106),(340,880,102),(356,640,98),(322,420,120),(352,210,140),(330,60,170)],17,7)
        pin(iron,328,44,171,24,62)
        for y in [214,612]:
            dented(iron,[(y-13,268),(y-10,281),(y+10,281),(y+13,268)],dents,20)
        block(tin,-206,612,196,46,40,28,5,0)
        pose=posed(y=.32)
        tag(0,472,267,176)
        pose=None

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
for name in ['ph_b3_power_box_01','ph_utility_box_01','ph_utility_box_02','grit_noir_conduit_junction']:
    begin(name)
    if name=='ph_utility_box_02':
        skid(560,400)
        carcass(iron,560,712,400)
        for x in [-240,8]:
            pose=posed((x,424,192))
            leaf(iron,230,664)
            pose=None
        block(tin,-16,452,222,20,150,30,5)
        pin(iron,-16,452,240,11,54,'z',6)
        fins(slate,808,448,250,86,9)
        for j in range(3):
            x=-196+j*92
            hose([iron,ink,iron][j],[(x,790,-120),(x,1010+52*j,-122),(x+8,1062+52*j,-138),(x+20,1064+52*j,-196)],25,8)
            pin(tin,x,846,-120,33,44,'y',8)
        hose(grip,[(262,560,120),(278,430,190),(262,300,250),(236,130,276),(170,40,286),(40,18,272)],14,6)
        hose(grip,[(262,590,60),(279,420,150),(270,250,226),(262,70,262),(276,16,200)],11,6)
        tag(126,640,215,116)
        block(bone,-128,330,214,96,62,5,0,-.05)
        block(ink,-128,336,217,70,8,5,0,-.05)
        for j,m in enumerate([alarm,milk]):pin(m,92+j*38,716,214,9,14,'z',8)
        block(iron,8,6,0,546,8,396)
    if name=='ph_utility_box_01':
        skid(560,400)
        carcass(blue,560,776,400,68,False)
        pose=posed((8,456,192))
        leaf(blue,228,728)
        pose=None
        # The other leaf hangs open: relays, fuses and wires that nobody tied up again.
        pose=posed((-240,456,188),y=-.40,z=.02)
        leaf(blue,222,728)
        pose=None
        for r in range(4):
            y=230+r*152
            block(iron,-128,y-46,122,214,12,60)
            for j in range(4):
                block([slate,bone,iron][(r*2+j)%3],-206+j*52,y,118,40,78-10*((r+j)%3),54,5)
            pin([milk,alarm,milk,milk][r],-24,y+10,140,8,14,'z',8)
        for j in range(5):
            x=-210+j*42
            hose([grip,iron,ink][j%3],[(x,250+j*96,146),(x+20,200+j*70,184+6*j),(x+30,140+20*j,210),(-160+j*22,74,226+j*5)],7,5)
        fins(iron,872,300,250,74,6)
        pin(iron,184,922,-20,72,96,'y',12)
        for j in range(3):pin(ink,184,894+j*30,-20,82,9,'y',12)
        for j in range(3):
            x=-196+j*70
            hose(iron,[(x,880,-140),(x,1090+44*j,-142),(x+9,1128+44*j,-156),(x+24,1130+44*j,-198)],21,8)
        tag(126,700,215,116)
        pin(iron,24,452,222,13,120)
    if name=='ph_b3_power_box_01':
        # A transformer: tank between two radiators, three bushings with sagging leads.
        skid(560,400)
        block(ochre,0,468,0,330,800,300,34)
        block(iron,0,884,0,396,34,344,10)
        block(iron,0,118,0,400,44,340,9)
        for s in [-1,1]:
            for t in range(8):block(ink if t==5 and s>0 else iron,s*222,480,-168+t*48,112,640,12,0,.05*s if t==5 else 0)
            for y in [230,726]:pin(iron,s*222,y,0,23,392,'z',8)
        for j in range(3):
            x=-122+j*122
            turned('Bushing',bone,x,900,-20,[(0,46),(26,50),(34,34),(58,48),(66,32),(92,44),(100,29),(126,40),(134,26),(160,34),(168,20),(206,17)],'y',10)
            pin(tin,x,1118,-20,12,66)
            hose(grip,[(x,1140,-20),(x+18,1220+34*j,-52),(x+14,1262+20*j,-120),(x-10,1160,-178),(x-30,860,-194),(x-30,520,-186)],14,6)
            pin(tin,x,1140,-20,21,22,'y',8)
        block(iron,0,1306,-120,470,16,34,3)
        for s in [-1,1]:block(iron,s*214,1100,-120,22,420,30,4)
        block(iron,0,560,162,236,252,28,8)
        block(ink,-44,590,176,118,96,8,3)
        for j in range(6):block(iron,-44,556+j*14,182,104,5,10)
        dial(74,626,176,30,-.5)
        tag(40,500,178,130)
        louvers(-20,300,152,196,5)
        pin(tin,120,206,168,24,90,'z',8)
        pin(iron,120,206,216,44,15,'z',8)
        hose(grip,[(120,206,214),(150,120,262),(196,40,280),(262,18,240)],15,6)
    if name=='grit_noir_conduit_junction':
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

begin('ph_b6_tool_cart')
wheels(300,204)
block(iron,0,176,0,744,34,520,8)
frame(338,226,190,872,iron)
for s in [-1,1]:
    # Side guards of flat bar, one of them kicked in.
    for j in range(6):block(slate,s*(352-(14 if s>0 and j in (2,3) else 0)),520,-180+j*72,9,610,24)
    block(iron,s*352,470,0,13,26,440)
for y,pull in [(300,0),(424,0),(548,122),(672,0)]:
    block(ink,0,y,-16,628,112,420)
    block(blue,0,y,196+pull*.8,622,104,20,6)
    block(iron,0,y+20,214+pull*.8,320,18,20,4)
    if pull:
        for s in [-1,1]:block(iron,s*300,y-12,140,12,72,190)
        block(iron,0,y-44,140,600,8,190)
        for j in range(5):tube([tin,iron][j%2],(-240+j*96,y-26,70),(-200+j*88,y-10,254),13)
tag(-214,424,212,84)
# Tray with a rim: vice, coil and a tin of bolts stand in it.
block(ink,0,866,0,700,16,470)
for t in [-1,1]:block(iron,0,890,t*240,752,58,18,4)
for s in [-1,1]:block(iron,s*368,890,0,18,58,480,4)
block(slate,-206,918,60,150,88,110,14)
for t in [-1,1]:block(slate,-206+t*48,980,60,42,64,130,8)
pin(tin,-206,952,60,14,300,'x',8)
pin(tin,-344,952,60,9,120,'y',6)
for j in range(3):ring(grip,168,890+j*24,-70,112-8*j,15,.3*j,6.1,14,pi/2)
pin(slate,96,926,142,54,104,'y',10)
pin(ink,96,980,142,44,6,'y',10)
for j in range(4):tube(tin,(80+j*12,930,130+j*9),(66+j*24,1000+7*j,120+j*18),6)
hose(grip,[(230,884,-120),(330,960,-150),(366,840,-190),(360,560,-262),(300,330,-270),(330,120,-262)],13,6)
pin(grip,0,1010,-240,19,560,'x',8)
for s in [-1,1]:tube(iron,(s*330,872,-240),(s*262,1010,-240),13)
