"""Heraldry and field support mechanisms. Maintain the pivot of the falling shield."""
begin('crown')
for s in [-1,1]:
    tailor('Ivory rail',porcelain,[(21,63,51,61*s,0),(141,69,67,268*s,0),(362,41,57,446*s,0),(688,31,34,518*s,32),(951,3,7,389*s,121)],8)
    tailor('Return',ink,[(151,63,42,161*s,-24),(432,38,33,236*s,-45),(637,22,25,103*s,21),(812,5,8,157*s,78)],7)
    for j in range(5):
        h=151+j*77
        x=(194+j*54)*s
        hose(brass if j%2 else iron,[(x,h,-11),(x,h+42,62),(s*(231+j*18),h+134,39),(s*(93+j*26),h+204,11)],11)
    for j in range(3):pin(tin,s*(446+j*17),371+j*71,12,56-j*4,11)
    block(bone,s*61,131,84,67,242,73,11,-s*.22)
    pin(grip,s*49,149,134,32,28,'z')
    pin(trim,s*49,149,149,21,5,'z')
tailor('Beak',tin,[(0,21,24,0,139),(194,44,61,0,113),(451,6,6,0,79)],7)
block(red,0,231,163,11,166,13)
begin('elite')
for j in range(6):
    a=j*pi/3
    x,z=577*cos(a),577*sin(a)
    h=517+141*(j%3)
    dx,dz=-sin(a)*223,cos(a)*223
    tailor('Quill',ink if j%2 else porcelain,[(h,7,9,x,z),(h+218,56,41,x+dx*.61,z+dz*.61),(h+339,36,37,x+dx*.79,z+dz*.79),(h+567,4,4,x+dx,z+dz)],6)
    pin(tin,x+dx*.61,h+221,z+dz*.61,57,19)
    for k in range(2):
        hose(trim if not k else iron,[(614*cos(t),1141+217*sin(t)+27*k,614*sin(t)) for t in [a+n*.111 for n in range(9)]],9+k*2,5)
begin('support-carrier')
for s in [-1,1]:
    panel('Shield leaf',slate,s*279,769,0,[(-257,-659),(-182,-737),(165,-737),(257,-608),(257,625),(167,743),(-211,743),(-257,552)],112,19)
    block(ink,s*488,773,31,81,1439,127,17)
    block(iron,s*619,741,-83,257,1194,102,21,s*.08)
    for j in range(5):
        block(iron,s*249,229+j*152,64,393,128,64,9,s*.083)
        pin(tin,s*387,233+j*152,99,19,21,'z',6)
    block(porcelain,s*249,1389,77,337,157,63,9)
block(grip,0,1177,96,833,164,43,9)
block(lens,0,1177,117,702,81,18)
block(amber,0,1166,130,393,9,13)
block(wine,0,623,112,123,979,59,11)
ribs(tin,-39,684,144,9,471,11,4,27)
begin('support-turret')
for j in range(3):
    a=pi+2*j*pi/3
    x,z=627*sin(a),627*cos(a)
    hose(iron,[(x,51,z+178),(x*.59,687,z*.59+178),(0,1064,178)],44,7)
    pin(ink,x,44,z+178,99,84,'y',6)
    pin(bronze,x*.59,687,z*.59+178,72,93)
pin(iron,0,988,178,221,152)
block(ink,0,1161,184,531,339,621,37)
for s in [-1,1]:
    block(porcelain,194*s,1271,479,181,531,68,16,-s*.17)
    pin(iron,99*s,1177,901,69,977,'z')
    for z in [631,718,811,1287,1319]:pin(ink,99*s,1177,z,84,27,'z')
    pin(grip,99*s,1177,1391,48,8,'z')
block(red,0,1412,243,216,149,389,12)
pin(amber,0,1412,443,39,32,'z')
begin('support-repairer')
block(ink,0,1192,-312,427,531,264,31)
ribs(iron,-151,1181,-453,32,441,42,7,51)
pin(iron,122,2056,-327,31,1521)
for j in range(4):
    y=2071+j*204
    pin(bone,122,y,-327,21,721-j*162,'x')
    pin(brass,122,y,-327,47,62)
pin(ice,122,2812,-327,37,67)
turned('Parabolic collector',porcelain,-166,1662,-257,[(-196,36),(-166,109),(-72,201),(66,257),(79,252),(-32,187),(-126,87)],'z',16)
pin(ink,-166,1662,-241,22,357,'z')
pin(ice,-166,1662,-64,43,35,'z')
hose(bronze,[(0,1311,-317),(-287,1337,-415),(-321,1521,-472),(-166,1662,-457)],19)
begin('support-caller')
block(iron,0,1221,-268,413,463,221,43)
pin(ink,0,1614,-256,72,641)
for s in [-1,1]:
    turned('Compression horn',bone,0,1983,-221,[(s*h,r) for h,r in [(10,72),(191,91),(391,186),(576,347),(591,337),(408,154),(228,71)]][::s],'x',14)
    pin(grip,s*281,1983,-221,97,51,'x')
    pin(red,s*331,1983,-221,49,121,'x')
    pin(brass,s*126,1983,-221,99,28,'x')
    hose(grip,[(s*124,1411,-266),(s*281,1591,-321),(s*212,1871,-209)],27)
begin('antenna')
pin(iron,0,0,0,8,351)
pin(ink,0,-133,0,21,93)
for j in range(5):pin(tin,0,-112+j*8,0,16,5)
pin(amber,0,162,0,12,43)
pin(grip,0,186,0,13,9)
