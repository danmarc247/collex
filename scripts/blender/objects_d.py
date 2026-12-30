"""Fourth batch: the dark drums, cabinets and wreckage of the first Zones. Millimetres; names are save IDs."""
def slab(m,w,d,t,seed,n=11,b=9):
    """A cast plate that broke: uneven outline, torn flank, the lower layer left standing further out."""
    v=[]
    for k,(y,g) in enumerate([(-t/2,.93),(-t*.12,1),(t*.1,.95),(t/2,.9)]):
        for i in range(n):
            a=2*pi*(i+.38*jit(seed,i))/n
            s,c=sin(a),cos(a)
            q=(.86+.14*jit(seed,i,7))/max(abs(s),abs(c))**.86
            r=g+.05*jit(seed,i,k)
            v.append((w/2*s*q*r,y+(t*.07*jit(seed,i,k,3) if 0<k<3 else 0),d/2*c*q*r))
    solid('Broken slab',m,v,skin(n,4),b,1,30)
def bars(m,at,go,count,step,seed,r=10,reach=260):
    """Steel mesh torn out of a slab: starts straight in the break, then each bar goes its own way."""
    for j in range(count):
        p=Vector(at)+Vector(step)*j
        g=Vector(go).normalized()*reach*(1+.4*jit(seed,j))
        k=Vector((jit(seed,j,1),.5+.7*jit(seed,j,2),jit(seed,j,3)))*reach*.55
        line(m,[tuple(p),tuple(p+g*.45),tuple(p+g*.8+k*.35),tuple(p+g+k)],r,3,1)

# Three transport drums on one tray. One is crushed, one has lost its lid, a band holds them together.
begin('grit_b2_oil_drum_cluster')
cut(grip,[(0,396,356,-8,84),(34,404,364,-8,84),(52,390,350,-8,84)],120,b=8)
def vessel(x,z,r,h,m,seed,open_=False):
    dents(((x+r*sin(seed),h*.5,z+r*cos(seed)),r*1.25,(-r*.34*sin(seed),0,-r*.34*cos(seed))),((x+r*sin(seed+2.2),h*.85,z+r*cos(seed+2.2)),r*.8,(-r*.2*sin(seed+2.2),-20,-r*.2*cos(seed+2.2))))
    rows=[(50,.9),(66,1),(h*.3,1),(h*.31,1.06),(h*.345,1.06),(h*.355,1),(h*.62,1),(h*.63,1.06),(h*.665,1.06),(h*.675,1),(h-20,1),(h-12,1.05),(h+8,1.05)]
    if open_:rows+=[(h+8,.95),(h-150,.92)]
    hull(m,[(y,r*k,r*k,x,z) for y,k in rows],15)
    if open_:
        hull(ink,[(h-160,r*.9,r*.9,x,z),(h-148,r*.9,r*.9,x,z)],14)
        for j in range(3):line([iron,grip,tin][j],[(x-70+j*60,h-150,z+30),(x-60+j*70,h+10,z+60-j*50),(x-90+j*100,h+90-j*20,z+110-j*60),(x-140+j*150,h-30,z+r+30-j*40)],[17,13,8][j],5,2)
    else:
        hull(ink,[(h-8,r*.94,r*.94,x,z),(h-4,r*.9,r*.9,x,z)],16)
        cut(iron,[(h-6,r*.5,r*.3,x,z),(h+16,r*.46,r*.26,x,z)],20,b=5)
        pin(tin,x+r*.62,h+6,z+r*.2,20,26,'y',6)
    dents()
vessel(-206,-60,186,800,slate,2.4)
vessel(196,-72,184,846,iron,-.5,True)
vessel(-10,262,186,728,slate,.25)
strap(ink,[(-398,520,-60),(-376,522,60),(-196,512,330),(-20,500,466),(170,508,350),(376,528,60),(390,530,-90)],(0,1,0),58,12,2)
box(tin,-24,500,470,88,78,24,7)
strap(ink,[(20,500,476),(42,420,492),(30,300,480)],(1,0,0),44,8,2)
sheet(iron,[(210,196,196,-10,262),(222,202,202,-10,262),(420,202,202,-10,262),(434,196,196,-10,262)],-.75,.4,5,13)
for a in [-.62,.28]:bolt(tin,-10+204*sin(a),320,262+204*cos(a),11,12)
line(grip,[(-90,800,-40),(-110,900,10),(10,930,60),(110,860,-20),(170,720,-110)],22,6)

# A post for calls that nobody takes: a split mast, a hooded face, the receiver torn off and hanging.
begin('grit_noir_callbox')
cut(grip,[(0,232,196),(40,240,204),(66,214,178)],50,b=0)
for x,z in [(-180,-140),(180,-140),(-180,140),(180,140)]:bolt(tin,x,74,z,14,18,'y')
for s in [-1,1]:cut(iron,[(60,44,92,s*96,0,14),(420,36,74,s*82,-6,12),(800,40,86,s*88,-10,14)],b=0)
cut(ink,[(60,60,56),(820,56,52,0,-10)],10,b=0)
for y in [210,370,560]:cut(iron,[(y,104,60,0,6,12),(y+34,104,60,0,6,12)],b=0)
dents(((-250,1080,180),190,(46,0,-40)))
cut(slate,[(760,190,120,0,-20,40),(800,238,166,0,-6,44),(1080,250,176,0,0,44),(1330,232,150,0,-26,44),(1370,190,110,0,-40,30)],b=9)
dents()
# The hood: two plates that no longer meet.
push((-96,1392,60),x=.2,z=.05)
cut(iron,[(-16,172,268,0,0,60),(8,180,276,0,0,60),(40,164,250,0,-10,60)],b=0)
pop()
push((176,1404,30),x=.27,z=-.16)
cut(iron,[(-16,96,250,0,0,40),(8,102,258,0,0,40),(36,88,232,0,-10,40)],b=0)
pop()
push((-30,1160,172),x=-.1)
box(ink,0,0,0,300,250,30,10)
box(lens,0,4,18,262,206,8,4)
for j in range(4):box(teal,-60+j*13,64-j*30,24,[96,60,120,34][j],7,3,0)
strap(tin,[(110,100,25),(30,40,25),(56,-10,25),(-40,-98,25)],(1,0,0),4,3)
for s in [-1,1]:box(iron,s*150,0,16,26,270,40,7)
pop()
push((-46,930,182),x=-.28)
box(ink,0,0,0,220,130,24,6)
for r in range(2):
    for c in range(4):
        if (r,c)!=(1,2):box(bone if c<3 else iron,-72+c*48,26-r*50,16,34,34,14,0)
pop()
box(iron,172,1010,170,64,230,40,9)
vent_at=(172,1240,150)
push(vent_at)
vent(iron,iron,76,130,3,20)
pop()
line(grip,[(172,900,184),(196,700,260),(150,470,300),(70,420,284),(60,520,262)],13,5,1)
push((56,590,262),z=.5,x=.2)
cut(ink,[(-120,34,30,0,0,10),(-70,40,40,0,10,10),(-40,24,22,0,-4,8),(50,24,22,0,-4,8),(80,40,40,0,10,10),(124,34,30,0,0,10)],b=0)
pop()
for j in range(3):line([grip,iron,red][j],[(-150+j*40,1340,-90),(-190+j*30,1200,-190+j*20),(-160+j*30,700,-150),(-120+j*24,300,-140),(-100+j*30,60,-120)],[19,14,8][j],3,1)
line(iron,[(90,1400,-60),(96,1520,-70),(110,1577,-60)],9,3,1)
label(-120,820,160,110)

# Breakers behind a door that burst: bare rails, thrown switches, leads cut above the roof.
begin('grit_b2_breaker_cabinet')
cut(grip,[(0,262,176),(52,268,182),(70,250,166)],34,b=7)
cut(ink,[(66,226,130,0,-30),(1050,226,130,0,-30)],20,b=0)
for s in [-1,1]:
    cut(slate,[(70,28,186,s*250,-6,14),(560,28,186,s*250,-6,14),(600,22,180,s*246,-6,12),(1010,22,180,s*246,-6,12),(1050,28,186,s*250,-6,14)],b=6)
    for y in [170,820]:bolt(tin,s*282,y,110,12,10,'x')
dents(((180,1130,160),190,(-16,-50,-40)))
cut(iron,[(1040,270,186),(1066,282,200),(1110,282,200),(1160,214,140,0,-30)],50,b=9)
dents()
# Left leaf: shut and stoved in. Right leaf: hangs from one hinge.
dents(((-120,430,130),180,(0,0,-46)))
cut(slate,[(96,120,16,-128,150,14),(112,126,22,-128,150,18),(560,126,22,-128,150,18),(600,126,34,-128,156,18),(1000,126,34,-128,156,18),(1020,118,18,-128,150,14)],b=7)
dents()
push((-128,800,192))
vent(iron,iron,150,210,5,22)
pop()
push((262,560,160),y=.9,z=-.05)
cut(slate,[(-440,110,14,-110,0,14),(-424,118,20,-110,0,18),(400,118,20,-110,0,18),(420,110,14,-110,0,14)],b=7)
box(ink,-110,60,-20,150,520,10,3)
box(tin,-190,0,26,24,150,24,6)
pop()
for r in range(3):
    y=280+r*250
    box(tin,118,y+84,112,214,18,14,3)
    for j in range(4):
        up=(r*3+j*5)%4!=1
        box(iron,42+j*50,y,124,42,110,54,0)
        push((42+j*50,y+(14 if up else -10),152),x=-.5 if up else .55)
        box(bone if up else tin,0,0,12,20,52,20,0,(.7,.8))
        pop()
    lamp(amber if r==1 else ice,210,y-76,154,9)
for j in range(4):line([grip,iron,grip,red][j],[(40+j*46,220,140),(60+j*44,150,176),(90+j*34,110,190),(80+j*30,74,150)],[13,10,12,7][j],5,2)
for j in range(4):
    x=-190+j*66
    pin(iron,x,1168,-50,34,46,'y',8)
    line([grip,iron,grip,ink][j],[(x,1160,-50),(x,1250,-56),(x+24+10*j,1330+20*jit(j),-90),(x+50,1390+44*jit(j,3),-130+30*j)],[25,20,27,18][j],6,2)
    if j!=1:
        for k in range(2):line(tin,[(x+48,1384+44*jit(j,3),-130+30*j),(x+70+20*k,1420+18*jit(j,k),-140+30*j+26*k)],5,4,1)
label(-130,480,176,120)

# A drowned pump: a finned block over a split volute, thick hoses clamped by hand.
begin('grit_noir_sump_pump')
for z in [-230,230]:cut(grip,[(0,420,50,-60,z,20),(54,430,56,-60,z,20),(76,410,42,-60,z,20)],b=0)
for x in [-380,-80,250]:box(iron,x,84,0,70,36,500,8)
dents(((-200,380,250),200,(0,-20,-50)))
hull(slate,[(-470,120,120,340,0),(-440,196,196,340,0),(-300,214,214,340,0),(-280,232,232,340,0),(-236,232,232,340,0),(-216,214,214,340,0),(60,214,214,340,0),(80,232,232,340,0),(124,232,232,340,0),(140,190,190,340,0)],18,2.4,'x')
dents()
for j in range(0,10,2):
    if j!=6:cut(iron,[(-190+j*24,238-6*(j%3),232,340,0,90),(-180+j*24,238-6*(j%3),232,340,0,90)],axis='x',b=0)
cut(ink,[(130,150,150,340,0),(170,150,150,340,0)],50,'x',0)
cut(iron,[(168,236,226,344,0),(192,250,240,344,0),(300,250,240,344,0),(330,214,204,344,0),(352,130,120,344,0)],90,'x',0)
for j in range(4):
    a=j*pi/2+.5
    bolt(tin,356,344+170*cos(a),170*sin(a),16,20,'x')
# Motor block, slumped off its mounts.
push((-120,700,-10),z=.07,x=-.04)
cut(ink,[(-160,220,150),(-60,226,156)],50,b=0)
cut(slate,[(-70,250,180),(-44,262,192),(60,262,192),(96,220,150),(110,190,120)],60,b=9)
for j in range(8):box(iron,-196+j*50,142,-10,13,74+8*jit(j),230,0)
push((60,10,190))
vent(iron,iron,220,110,2,22)
pop()
box(ink,-160,0,198,120,100,30,8)
lamp(amber,-190,20,216,10);lamp(red,-150,20,216,10)
pop()
def coupling(at,axis,r):
    x,y,z=at
    pin(iron,x,y,z,r*1.32,34,axis,8)
    pin(tin,x,y,z,r*1.42,12,axis,8)
coupling((-478,340,0),'x',84)
line(grip,[(-470,340,0),(-560,350,10),(-590,480,40),(-560,760,60),(-520,980,40),(-400,1090,10),(-260,1040,-10)],66,6,2)
coupling((-400,1085,10),'x',66)
line(iron,[(230,580,60),(260,760,80),(200,900,40),(60,900,-10),(-20,820,-20)],40,6,2)
coupling((244,600,60),'y',42)
for j in range(3):line([red,grip,iron][j],[(-40+j*50,650,180),(60+j*50,590,270),(210+j*26,440,268-j*20),(250+j*30,180,270),(290+j*30,90,220)],[9,15,11][j],3,2)
label(-150,310,216,120)

# A block where the lines of a floor meet. Four climb out of it on a bent rack; two have been cut.
begin('grit_noir_conduit_junction')
for x in [-196,196]:cut(grip,[(0,50,176,x,0,16),(50,42,166,x,0,16)],b=0)
cut(ink,[(48,226,160),(520,226,160)],30,b=0)
for s in [-1,1]:cut(slate,[(56,34,184,s*236,0,16),(300,34,184,s*236,0,16),(330,28,178,s*230,0,14),(500,28,178,s*230,0,14)],b=0)
dents(((-60,560,170),200,(0,-44,-30)))
cut(iron,[(500,262,186),(524,276,198),(564,276,198),(604,214,136)],50,b=9)
dents()
push((-60,300,182),y=-.1)
cut(slate,[(-200,150,14,0,0,16),(-186,156,20,0,0,20),(150,156,20,0,0,20),(170,150,14,0,0,16)],b=7)
push((0,40,24))
vent(iron,iron,200,140,3,20)
pop()
for x,y in [(-128,-166),(128,-166),(-128,140)]:bolt(tin,x,y,22,12,12)
pop()
box(ink,166,290,160,90,340,30,0)
for j in range(4):
    pin(iron,166,170+j*78,184,27,40,'z',8)
    if j!=2:pin([ice,ice,ice,amber][j],166,170+j*78,206,13,8,'z',6)
for s in [-1,1]:strap(iron,[(s*226,560,-120),(s*230,800,-130),(s*224+20,1060,-136),(s*206+30,1170,-120)],(1,0,0),46,18,2)
for y,k in [(800,0),(1030,22)]:strap(iron,[(-236+k,y,-108),(-60+k,y+14,-104),(80+k,y-8,-106),(240+k,y+6,-112)],(0,1,0),52,14)
tops=[1150,1010,1120,880]
for j,x in enumerate([-176,-66,50,158]):
    r=[40,32,37,28][j]
    pin(iron,x,618,-50,r*1.35,44,'y',10)
    pts=[(x,600,-50),(x,760,-56),(x+8*j,tops[j]-110,-60)]
    pts+=[(x+10*j,tops[j]-20,-90),(x+10*j,tops[j],-190)] if j in (0,2) else [(x+16*j,tops[j]-30,-40),(x+34+16*j,tops[j]+14,0)]
    line([slate,ink,slate,iron][j],pts,r,7,1)
    for y in [792,1026]:
        if y<tops[j]-40 and (j+y)%3:loop(tin,y,r+3,r+3,24,7,2,6,x+(4*j if y>900 else 0),-57)
    if j in (1,3):
        e=pts[-1]
        for k in range(2):line([tin,red][k],[e,(e[0]+14+22*k,e[1]+50+18*jit(j,k),e[2]+26*jit(j,k,2)),(e[0]+30+40*k,e[1]+58+30*jit(j,k,4),e[2]+50*jit(j,k,5)+20)],6,3,1)
for j in range(3):line([grip,iron,grip][j],[(170+8*j,590,40),(260+20*j,640-20*j,80+20*j),(330+26*j,440,130+24*j),(360+22*j,140+20*j,190+20*j),(330+34*j,12,250+24*j),(180+60*j,12,330+10*j)],[17,12,14][j],3,1)
label(-70,150,200,110)

# What is left of a floor: broken plates that lean on each other, their steel torn out and bent.
begin('grit_b2_rebar_barricade')
ground=True
push((-250,118,40),x=.12,z=.3,y=.2)
slab(concrete,560,440,120,3,9)
bars(iron,(250,0,-120),(1,.1,0),4,(0,0,80),5,11,210)
pop()
push((250,130,-60),x=-.16,z=-.34,y=-.3)
slab(concrete,540,400,110,8,9)
bars(iron,(-230,8,-100),(-1,.2,0),3,(0,0,90),9,11,170)
pop()
push((-60,520,-20),z=1.08,x=.16,y=.12)
slab(concrete,830,430,105,14,11)
box(bone,-60,56,40,300,4,54,0)
bars(iron,(390,-6,-150),(1,-.1,.1),5,(0,2,74),12,12,330)
pop()
push((210,340,60),z=-.75,x=-.2,y=.5)
slab(slate,430,330,84,21,8,0)
bars(iron,(196,0,-70),(1,.2,0),3,(0,0,70),23,9,200)
pop()
push((60,150,200),x=.5,z=.1,y=.4)
slab(concrete,300,210,80,27,9,0)
pop()
push((-420,70,210),x=.2,y=.9)
slab(concrete,210,150,70,31,8,0)
pop()
push((430,64,190),x=-.3,y=.3,z=.2)
slab(slate,190,140,60,37,8,0)
pop()
ground=False
# A girder caught in the pile, its web torn.
push((40,420,-150),z=.52,y=-.12)
for y in [-66,66]:box(iron,0,y,0,900,18,120,4)
box(iron,-90,0,0,700,120,16,0)
for x in [-330,-120,120]:bolt(tin,x,0,14,16,16)
pop()
line(grip,[(-520,20,120),(-380,40,250),(-170,30,262),(30,40,258),(250,24,262),(470,16,240)],17,6,2)
for j in range(7):
    push((-460+j*150+40*jit(j),24,-180+200*jit(j,2)),y=j,x=.3*jit(j,5))
    slab(concrete,90+20*jit(j,3),70,44,41+j,6,0)
    pop()
