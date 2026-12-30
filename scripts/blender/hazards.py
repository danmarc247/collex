"""Combat instruments. White ceramic slits take the live telegraph colour."""
signal=paint('Phosphor','ffffff',.47,.05,1)
mirror_metal=paint('Silvered','c9d2d7',.14,.86)
def radial(m,a,x,y,z,w,h,d,b=0):
    # Rotate the plate about the device origin and bake its mounting angle.
    u,v=w/2,h/2
    rings=[(-d/2,0),(d/2,0)] if not b else [(-d/2,b),(-d/2+b,0),(d/2-b,0),(d/2,b)]
    verts=[(i*(u-r)*cos(a)+k*sin(a),j*(v-r),k*cos(a)-i*(u-r)*sin(a)) for k,r in rings for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    part('Radial shoe',m,(x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)),verts,skin(4,len(rings)))
def stations(n):
    return [i*2*pi/n for i in range(n)]
begin('trap_column')
turned('Hydraulic ram',ink,0,0,0,[(0,590),(1070,590),(1100,548),(1350,548),(1430,466)],'y',6)
for a in stations(6):
    a+=pi/6
    radial(iron,a,0,610,510,473,949,44,17)
    radial(grip,a,0,742,534,189,651,12)
    radial(tin,a,-56,821,541,17,483,7)
    for i in range(3):radial(ochre,a,117,322+53*i,528,97,26,28)
for y,r,m in [(1120,575,tin),(1230,576,iron),(1302,578,signal),(1354,590,tin),(1453,317,grip)]:
    pin(m,0,y,0,r,32,'y',6)
begin('trap_emitter')
pin(iron,0,25,0,458,50,'y',6)
pin(grip,0,62,0,237,33)
for a in stations(3):
    hose(tin,[(sin(a)*354,42,cos(a)*354),(sin(a)*214,365,cos(a)*214),(sin(a)*82,782,cos(a)*82)],33,6)
    radial(ink,a,0,193,311,85,91,93,13)
pin(iron,0,462,0,84,790)
block(ink,0,944,-127,333,357,405,36)
for s in [-1,1]:
    for j in range(6):block(tin,s*167,846+34*j,-141,13,14,205)
    hose(bronze,[(s*82,782,-138),(s*169,612,-181),(s*149,490,-133),(s*67,411,-42)],16)
turned('Projector',iron,0,950,0,[(26,158),(183,138),(334,146),(418,111)],'z',12)
for i in range(4):pin(bronze,0,950,131+i*58,168,24,'z',12)
pin(signal,0,950,418,84,4,'z',12)
for name,n,da,w,lo,hi,surface in [('mirror',3,pi/6,492,410,1230,mirror_metal),('front',4,pi/6,495,200,1210,iron),('plate',2,pi/4,734,460,930,tin)]:
    begin('trap_'+name)
    for i in range(n):
        a=(i-(n-1)/2)*da
        mid=(lo+hi)/2
        radial(surface,a,0,mid,1000,w-51,hi-lo-63,46,16 if name=="front" else 0)
        for y in [lo+26,hi-26]:radial(ink,a,0,y,1000,w,52,84)
        if name=="front":
            for s in [-1,1]:radial(iron,a,s*(w/2-29),mid,1000,26,hi-lo-96,69)
        if name=='front':
            radial(signal,a,0,mid,1039,38,580,22)
            for s in [-1,1]:
                radial(ink,a,136*s,mid,1029,98,764,24)
                for j in range(4):radial(ochre,a,136*s,mid+78-j*59,1043,77,18,8)
        elif name=='mirror':
            radial(signal,a,0,hi-24,1043,334,14,7)

        else:
            radial(ink,a,0,mid,1029,519,124,27)
            for j in range(2):radial(signal,a,-121+j*242,mid,1045,213,37,8)
for name,r,low,top in [('prism',156,-200,300),('shard',87,-160,340),('ice',128,0,800)]:
    begin('trap_'+name)
    middle=low+(top-low)*.35
    turned('Split crystal',signal,0,0,0,[(low,9),(middle,r),(top-63,r*.26),(top,5)],'y',5)
    if name=='ice':
        for s in [-1,1]:turned('Fault',mirror_metal,61*s,0,17,[(0,38),(183,51),(372+s*87,4)],'y',4)
    else:pin(tin,0,middle,0,r+7,27,'y',5)
    if name=='prism':
        pin(iron,0,-280,0,68,80,'y',6)
        for a in stations(3):hose(tin,[(0,-295,0),(sin(a)*157,-96,cos(a)*157),(sin(a)*146,-25,cos(a)*146)],16)
begin('trap_canister')
turned('Vacuum bulb',iron,0,0,0,[(0,138),(22,157),(109,157),(123,116),(325,117),(331,151),(407,91),(421,54)],'y',10)
pin(signal,0,220,0,126,185)
for a in stations(5):radial(ink,a,0,213,139,28,234,25,5)
pin(brass,0,454,0,37,70,'y',6)
for y in [52,81]:pin(bronze,0,y,0,164,11)
begin('trap_slab')
block(iron,0,390,0,83,780,429,22)
for y in [45,713]:block(ink,0,y,0,119,63,459,13)
block(signal,0,433,0,111,38,396)
for i in range(4):block(ochre,0,573,-141+i*94,91,77,49)
begin('trap_chevron')
for s in [-1,1]:
    radial(signal,-.69*s,81*s,13,-68,64,24,332,4)
begin('trap_hatch')
for y,r,h,m in [(32,498,64,iron),(95,417,62,ink),(129,316,39,signal),(137,276,24,iron)]:
    pin(m,0,y,0,r,h,'y',16)
for a in stations(8):radial(brass,a,0,86,442,61,45,43)
begin('trap_anchor')
turned('Expander',ink,0,0,0,[(0,280),(54,280),(121,142),(607,118),(688,61)],'y',6)
for a in stations(3):
    radial(tin,a,0,349,127,83,484,49,11)
    radial(signal,a,0,477,153,22,187,6)
for y in [133,201,581]:pin(bronze,0,y,0,167,34,'y',8)
pin(signal,0,701,0,59,77)
begin('trap_dish')
pin(iron,0,-143,0,33,312)
turned('Antenna',iron,0,0,0,[(0,67),(94,259),(130,278),(139,256),(56,114),(53,24)],'y',16)
pin(signal,0,193,0,26,252)
for a in stations(3):hose(brass,[(sin(a)*249,122,cos(a)*249),(0,275,0)],8)
begin('trap_coil')
pin(ink,0,30,0,71,260)
for i in range(6):pin(bronze,0,-75+41*i,0,98,25)
for s in [-1,1]:
    hose(tin,[(0,125,0),(s*151,242,0),(s*139,346,0),(s*86,409,0)],23,6)
    pin(ink,s*145,293,0,36,68,'y',6)
pin(signal,0,326,0,38,71)

# Floor insets. Keep all moving light below the foot clearance of 130 mm.
begin('floor_housing')
block(ink,0,29,0,919,58,337)
block(tin,0,64,0,801,43,243,11)
block(grip,0,85,0,643,26,174)
for i in range(5):block(signal,117*(i-2),103,0,103,18,119)
for s in [-1,1]:pin(brass,367*s,91,0,26,27,'y',6)
begin('floor_iris')
pin(iron,0,23,0,800,46,'y',16)
pin(ink,0,54,0,627,41,'y',16)
pin(signal,0,77,0,395,31,'y',16)
for a in stations(9):
    radial(tin,a,108,89,458,299,37,173,9)
    radial(bronze,a,0,59,701,73,28,58)
begin('floor_grille')
block(iron,0,23,0,940,46,940)
block(signal,0,48,0,763,13,763)
ribs(ink,-352,65,0,48,29,791,8,101)
for s in [-1,1]:block(tin,0,51,427*s,874,27,42)
begin('floor_vent')
pin(ink,0,32,0,840,64,'y',12)
pin(signal,0,65,0,619,27,'y',12)
for a in stations(12):
    radial(iron,a,0,85,599,134,54,327,8)
    radial(tin,a,0,114,616,52,10,182)
pin(grip,0,83,0,351,49,'y',12)
begin('floor_slab')
pin(iron,0,21,0,1060,42,'y',6)
pin(ink,0,48,0,866,19,'y',6)
block(signal,0,64,0,90,18,1300)
for s in [-1,1]:
    block(bronze,s*414,64,0,44,28,901)
    for i in range(3):block(iron,s*239,66,i*328-328,213,23,257)
for name,r in [('floor_projector',880),('floor_node',300)]:
    begin(name)
    for i,(m,k) in enumerate([(ink,1),(bronze,.86),(signal,.74),(iron,.68),(grip,.54),(tin,.37),(signal,.27)]):
        pin(m,0,19+15*i,0,r*k,31,'y',16 if r>500 else 8)
    for a in stations(4 if r>500 else 3):radial(ink,a,0,84,r*.73,r*.15,51,r*.42,9)
begin('trap_ChannelSegment')
block(ink,250,13,0,500,26,180)
for s in [-1,1]:
    block(iron,250,31,s*72,500,32,32)
    pin(bronze,250,33,s*22,13,500,'x',6)
block(tin,71,41,0,27,14,144)
begin('trap_GratingSegment')
block(ink,250,15,0,500,30,1349)
ribs(iron,29,35,0,31,34,1200,8,63)
for s in [-1,1]:
    block(tin,250,37,s*619,500,38,43)
    block(amber,250,57,s*651,112,20,19)
    for x in [54,446]:pin(ink,x,55,s*619,16,14,'y',6)
begin('trap_JetBlock')
block(iron,-242,21,0,575,42,1460,12)
block(ink,-216,138,0,366,199,1298,25)
for i in range(-4,5):
    pin(iron,-48,118,141*i,67,188,'x',8)
    pin(ink,44,118,141*i,46,11,'x',8)
    block(ochre if i%2 else tin,-46,209,141*i,83,41,133)
    block(iron,-215,248,141*i,221,41,38,9)
for s in [-1,1]:
    pin(bronze,-356,167,441*s,41,311)
    pin(tin,-356,319,441*s,53,28,'y',6)
    block(iron,-234,142,s*657,322,214,78,21)
begin('trap_WirePost')
pin(iron,0,23,0,169,46,'y',8)
pin(ink,0,215,0,92,378,'y',10)
for i in range(6):pin(bone,0,107+48*i,0,126,24,'y',10)
block(iron,-42,452,0,202,214,207,19)
pin(bronze,104,450,0,69,183,'x')
pin(tin,184,450,0,76,31,'x')
for s in [-1,1]:hose(bronze,[(-33,65,s*117),(-64,197,s*134),(-63,402,s*89)],12)
for damaged in [True,False]:
    begin('trap_BrokenPipe' if damaged else 'trap_CoolantPipe')
    for y,r,h,m in [(31,260,62,iron),(87,207,64,ink),(115,179,17,bronze)]:
        pin(m,0,y,0,r,h,'y',16)
    for a in stations(8):pin(tin,sin(a)*228,69,cos(a)*228,23,24,'y',6)
    if damaged:
        pin(grip,0,213,0,126,217)
        for i,a in enumerate(stations(10)):
            h=191+(i*137)%237
            radial(iron,a,0,123+h/2,126,73,h,24,7)
        hose(bronze,[(112,87,0),(172,343,18),(226,391,29),(357,343,42),(411,458,126)],16)
    else:
        pin(iron,0,776,0,131,1291,'y',16)
        for y in [224,447,973,1352,1463]:pin(ink,0,y,0,167,65,'y',12)
        for y in [521,1021]:pin(ice,0,y,0,146,27,'y',16)
        for s in [-1,1]:hose(bronze,[(99*s,234,0),(174*s,317,0),(178*s,891,0),(102*s,1022,0)],18)
        pin(tin,0,1120,139,92,89,'z')
        pin(ice,0,1120,188,47,9,'z')
        for s in [-1,1]:block(iron,0,1238+s*55,0,328,28,315,9)
begin('trap_SlagCanister')
turned('Pressure vessel',red,0,0,0,[(0,302),(81,325),(133,265),(797,265),(924,214),(973,127)],'y',16)
for y,r,m,h in [(57,360,ink,79),(156,307,tin,43),(394,283,ink,68),(607,283,ink,68),(798,301,iron,57),(987,111,brass,81)]:
    pin(m,0,y,0,r,h,'y',16)
for a in stations(6):
    radial(iron,a,0,466,286,67,717,44,13)
    for y in [229,732]:radial(ochre,a,0,y,312,51,41,9)
for s in [-1,1]:hose(ink,[(s*139,774,-121),(s*198,958,-118),(s*164,1008,4),(s*141,822,137)],22)
