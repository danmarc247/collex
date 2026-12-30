"""K-04 in separate fittings shared by the animation rig and the wardrobe turntable."""
white=paint('Enamel','e1e2e0',.18,.09)
obsidian=paint('Carbon glass','090d12',.074,.68)
vinyl=paint('Gasket','161820',.62,.21)
begin('suit_helmet')
tailor('Porcelain',white,[(-119,76,83,0,22),(-77,111,125,0,14),(7,131,141,0,0),(61,125,138,0,-5),(101,103,114,0,-9),(127,67,79,0,-9),(135,33,39,0,-8)],24)
for s in [-1,1]:
    panel('Mandible',white,0,0,117,[(s*18,-105),(s*79,-92),(s*107,-35),(s*35,-47)][::s],34,6)
    pin(ink,s*121,-9,0,59,37,'x',16)
    pin(tin,s*139,-9,0,47,11,'x',16)
    pin(grip,s*146,-9,0,23,9,'x',12)
    for j in range(4):block(ink,s*63,-54-9*j,136,35,3,5,0,s*.18)
block(grip,0,-78,134,48,49,32,8)
ribs(iron,-16,-77,151,3,23,6,6,6)
for x in [-42,42]:block(iron,x,123,-11,8,7,103,2)
# Two deep vent rails break the silhouette seen from the overhead camera.
for side in [-1,1]:
    hose(ink,[(side*56,94,67),(side*54,123,-11),(side*48,103,-81),(side*48,48,-137)],7)
    for j in range(3):block(iron,side*58,112+j*4,32-j*21,19,7,9)
block(ink,0,41,-136,141,37,24,7)
block(ice,0,43,-149,93,9,6)
begin('suit_visor')
# Cylindrical smoked faceplate. Curvature tightens toward the ear seals.
def glass(m,rows,a):
    verts=[]
    for y,r in rows:
        for i in range(29):
            t=a*(i/14-1)
            verts.append((r*sin(t)*.891,y,r*cos(t)+6))
    faces=[(j*29+i,j*29+i+1,j*29+i+30,j*29+i+29) for j in range(len(rows)-1) for i in range(28)]
    part('Shield',m,(0,0,0),verts,faces)
glass(obsidian,[(-61,139),(-39,153),(-3,158),(32,154),(57,145),(69,129)],1.26)
begin('suit_signal')
glass(ice,[(43,155),(51,151)],.96)
block(ice,-53,-23,154,22,4,3)
begin('suit_harness')
for s in [-1,1]:
    hose(ink,[(s*71,66,-84),(s*97,134,-196),(s*115,189,-319-s*31)],4,7)
    pin(tin,s*115,189,-319-s*31,7,21,'z',8)
    for j in range(3):
        hose(grip if j!=1 else bronze,[(s*126,-23,-9),(s*(119-j*9),-89,-37),(s*(78-j*8),-117,-97),(s*41,-72,-146)],6)
block(ink,0,0,-129,142,101,43,13)
ribs(tin,-43,12,-155,5,47,7,9,11)
begin('suit_body')
tailor('Flightsuit',vinyl,[(808,126,89,0,0),(893,149,118,0,0),(987,167,119,0,0),(1078,136,103,0,0),(1193,151,117,0,4),(1304,176,132,0,11),(1387,186,117,0,0),(1440,161,101,0,0),(1488,81,78,0,0)],20,2)
for y in range(1440,1512,14):pin(grip,0,y,0,91,10,'y',16)
for s in [-1,1]:
    panel('Breastplate',iron,0,0,109,[(s*9,1213),(s*102,1246),(s*163,1337),(s*114,1406),(s*19,1381)][::s],64,9)
    for j in range(4):
        block(ink,s*82,1064+j*43,89+j*4,114+j*9,39,46,6,s*.23)
        block(iron,s*74,1112+j*63,-104,137,48,45,8,-s*.11)
    block(grip,s*117,953,91,76,147,89,8,s*.067)
    block(iron,s*117,985,136,77,49,14,4)
    block(tin,s*119,979,146,19,24,7)
    for j in range(3):hose(ink,[(s*76,1160,-111),(s*(116+12*j),1141,-93),(s*156,1095+j*15,-11),(s*132,1067+j*19,69)],7)
block(ink,0,1263,127,32,342,36,6)
for j in range(12):block(tin,0,1124+j*23,147,9,4,4)
block(ink,0,1278,-124,116,331,72,12)
for j in range(11):block(iron,0,1139+j*26,-169,84,17,19,4)
block(tin,0,981,122,98,57,24,6)
block(grip,0,981,135,63,31,8)
# Backplate, a single white ceramic spine capped with a short running light.
block(ink,0,1298,-182,54,277,19,6)
block(bone,0,1319,-196,27,178,11,3)
block(ice,0,1397,-203,21,31,7)
for j in range(4):block(ink,0,1244+j*19,-202,29,6,6)
begin('suit_pauldron')
tailor('Lacquered shoulder',red,[(-64,104,121,0,0),(-44,109,127,0,0),(33,99,111,0,0),(72,73,81,0,0),(89,39,51,0,0)],16)
for i in range(3):block(tin,-63+i*13,1,104+i*7,6,52,8,0,-.17)
begin('suit_cap')
tailor('Epaulette',iron,[(-42,87,104,0,0),(6,84,95,0,0),(51,57,62,0,0),(62,31,31,0,0)],12)
begin('suit_arm')
tailor('Sleeve',vinyl,[(-159,41,46,0,0),(-102,55,54,0,0),(-74,52,52,0,0),(7,64,66,0,0),(93,63,63,0,0),(144,49,56,0,0)],12,2)
for h in [-95,41]:pin(ink,0,h,0,61,17)
begin('suit_bracer')
turned('Cuff',ink,0,0,0,[(-142,41),(-96,46),(26,64),(84,62),(144,45)],'y',12)
block(iron,0,0,51,69,199,26,8)
for y in [-94,59]:
    pin(tin,0,y,0,59,12)
    block(grip,0,y,55,42,29,25,5)
begin('suit_hand')
tailor('Palm',grip,[(-64,39,31,0,0),(-11,44,55,0,0),(44,41,49,0,0),(89,37,43,0,0)],10)
for i in range(4):
    block(ink,0,-43,-34+22*i,84,77-i*4,20,6,.14)
    block(iron,35,-24,-34+22*i,19,27,17,4)
block(ink,-31,17,44,34,89,35,9,.54)
begin('suit_thigh')
tailor('Trousers',vinyl,[(-231,51,54,0,0),(-171,61,68,0,0),(-106,67,69,0,0),(15,76,83,0,0),(156,84,96,0,0),(232,77,85,0,0)],12,4)
for h in [-112,41]:pin(ink,0,h,0,82,24)
block(iron,0,-167,62,83,111,51,13)
begin('suit_boot')
tailor('Greave',vinyl,[(-206,43,49,0,0),(-133,51,56,0,0),(53,66,71,0,-9),(144,54,59,0,0),(201,48,57,0,0)],12)
panel('Bone guard',white,0,0,47,[(-32,-144),(31,-124),(53,82),(35,142),(-41,142),(-51,66)],57,8)
for h in [-85,72]:block(grip,0,h,76,76,13,7)
begin('suit_foot')
tailor('Heel',grip,[(0,54,126,0,59),(22,57,129,0,59),(67,52,114,0,53),(109,44,64,0,1),(137,42,56,0,0)],12)
block(iron,0,49,146,87,48,81,12)
for i in range(4):block(ink,0,109-i*8,50+i*21,81,11,14,3)
begin('suit_plinth')
turned('Plinth',iron,0,0,0,[(-48,498),(-26,504),(-9,486),(0,471)],'y',56)
begin('suit_inlay')
for j in range(4):
    a=j*pi/2
    hose(ice,[(466*sin(t),1,466*cos(t)) for t in [a+.044+.109*i for i in range(14)]],4)

# Tailored vents. Bind the centre line to the same rope as the live suit.
for sign,side in [(1,'l'),(-1,'r')]:
    def dart(u,v,offset):
        angle=.2+1.18*u
        fold=(5+9*v)*sin(u*14+v*.63)*(.2+.8*v)
        x=sign*(178+60*v+offset+fold)*sin(angle)
        y=1045-640*v+v*v*(91*u*u+17*sin(6*u))
        z=-(142+75*v+offset+fold)*cos(angle)-50*v*v
        return (x,y,z)
    for lining_side in [False,True]:
        begin('suit_'+('lining_' if lining_side else 'coat_')+side)
        w,h=12,14
        vertices=[dart(i/w,j/h,-9 if lining_side else 0) for j in range(h+1) for i in range(w+1)]
        winding=-sign if lining_side else sign
        faces=[]
        for j in range(h):
            for i in range(w):
                k=j*(w+1)+i
                faces.append((k,k+1,k+w+2,k+w+1)[::winding])
        part('Gusset',wine if lining_side else cloth,(0,0,0),vertices,faces)
        if not lining_side:
            for u in [.065,.918]:
                hose(ink,[dart(u,j/9,1) for j in range(10)],5,4)
            hose(bronze,[dart(j/12,.956,2) for j in range(13)],3,4)
            for k in range(3):hose(iron,[dart(.14+j*.039,.73+k*.039,2) for j in range(5)],4,4)
