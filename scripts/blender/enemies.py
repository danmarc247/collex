"""15 kinetic sculptures. Each collection is one rigid part, assembled on bones by forge-enemy-kits."""
from pathlib import Path
exec(Path(__file__).with_name('workshop.py').read_text())
exec(Path(__file__).with_name('occlusion.py').read_text())
bindings=json.loads(Path(__file__).with_name('bindings.json').read_text())
def select(name):
    global actor
    actor=name
def joint(key):
    begin(actor+'.'+key)
def armoured_leg(width,depth,toe,facets=7):
    tailor('Greave',iron,[(2,width,depth,170,toe),(64,width+7,depth-9,170,toe),(113,width-21,depth*.61,170,2),(248,width*.84,depth*.61,170,-5),(307,width,depth*.69,170,6)],facets)
    block(tin,170,206,depth*.55,width*1.14,155,42,10)
    block(ink,170,47,depth+toe-11,width*1.5,35,34)
def strut(r):
    joint('strut')
    turned('Actuator',ink,0,0,0,[(-159,r*.73),(-79,r),(-48,r*.69),(101,r*.74),(162,r)],'y',6)
def pelvis(w):
    tailor('Suspensor',grip,[(516,w*.73,133,0,0),(611,w,177,0,0),(742,w*.79,155,0,-12),(910,w*.86,162,0,0)],9)
    for h in [639,725,816]:pin(iron,0,h,0,w*.79,28,'y',8)
def arm(w):
    turned('Armature',iron,645,1110,0,[(-181,w),(-127,w*1.2),(32,w*.73),(143,w),(187,w*.59)],'x',7)
def arc(r,a,b,w,axis='z',offset=(0,0,0),n=14):
    points=[]
    for i in range(n+1):
        t=a+(b-a)*i/n
        u,v=r*cos(t),r*sin(t)
        x,y,z={'z':(u,v,0),'y':(u,0,v),'x':(0,u,v)}[axis]
        points.append((x+offset[0],y+offset[1],z+offset[2]))
    hose(iron,points,w,5)
def mask(y,z,w):
    tailor('Sternum',bone,[(y-128,w*.44,49,0,z+24),(y-27,w*.88,82,0,z+7),(y+58,w,94,0,z),(y+106,w*.65,65,0,z-2)],10)
    for s in [-1,1]:
        block(grip,s*w*.62,y-35,z+68,23,148,34,0,-s*.18)
    ribs(tin,-24,y-65,z+91,7,82,9,5,12)
def exhaust(x,y,z,r,h):
    turned('Throat',bronze,x,y,z,[(-h*.5,r*.88),(h*.36,r),(h*.38,r*1.22),(h*.5,r*1.22)],'y',8)

select('slag_brute')
joint('shell')
tailor('Kiln',iron,[(858,281,258,0,0),(1090,423,301,0,-52),(1450,356,244,0,-115),(1612,242,196,0,-119)],12)
for i in range(3):exhaust(i*141-140,1587,-162,54,538-121*i)
for s in [-1,1]:
    for j in range(3):block(iron,s*(335+j*67),1407-j*54,0,152,145,491,18,-s*.39)
    hose(ink,[(s*96,1190,277),(s*165,1011,302),(s*321,1012,132),(s*346,1351,-48)],28)
mask(1340,245,149)
joint('frame')
pelvis(259)
for s in [-1,1]:
    block(iron,s*199,696,126,112,294,135,12,-.15*s)
    turned('Thigh ram',ink,s*170,418,0,[(-167,84),(-95,117),(56,97),(182,129)],'y',8)
    for h in [396,449]:pin(tin,s*170,h,0,119,23,'y',8)
joint('arm')
pin(ink,335,1110,0,147,334,'x',9)
joint('fist')
arm(172)
for i in range(4):block(iron,801,937+i*105,0,192,87,381,18)
joint('boot')
armoured_leg(148,185,57)
joint('heat')
for i in range(5):block(amber,0,937+i*47,256,217-i*22,12,22)
block(amber,0,1355,337,166,19,17)

select('optic_stalker')
joint('cowl')
tailor('Scope',slate,[(1293,65,113,0,54),(1394,129,223,0,35),(1526,143,224,0,0),(1639,73,137,0,-96)],12)
for s in [-1,1]:
    hose(ink,[(s*59,1420,173),(s*170,1410,15),(s*126,1588,-182),(s*56,1673,-344)],21)
    pin(iron,74*s,1458,231,58,81,'z')
joint('lens')
for s in [-1,1]:
    pin(ice,74*s,1458,278,29,14,'z')
    block(ice,s*123,1461,111,12,14,213)
joint('mantle')
pelvis(145)
tailor('Mantle',ink,[(795,133,98,0,0),(1057,171,161,0,0),(1234,256,188,0,-29),(1367,141,104,0,0)],12)
for s in [-1,1]:
    pin(iron,s*345,1110,0,79,299,'x',8)
    for i in range(3):block(iron,s*(156+i*77),1187-i*18,-159,57,99,497-79*i,9,-s*.31)
joint('blade')
arm(72)
for j in range(2):panel('Scalpel',tin,0,0,42-86*j,[(625,1059),(1177,1037+j*52),(818,1174),(712,1192)],24,6)
joint('thigh')
pin(ink,170,416,0,77,322,'y',8)
pin(iron,170,321,0,91,92,'x',8)
joint('shin')
armoured_leg(78,116,49)
for i in range(3):block(iron,170,175+i*47,-94,77,26,118)

select('foundry_smelter')
joint('shell')
tailor('Bellows',iron,[(838,176,131,0,0),(1088,255,194,0,6),(1371,271,176,0,-44),(1602,167,119,0,-28)],10)
for s in [-1,1]:
    exhaust(172*s,1401,-115,69,685)
    for j in range(3):hose(ink,[(s*(59+29*j),1246,169),(s*(97+j*31),1030,241),(s*(209+j*22),996,114),(s*228,1242,0)],13)
mask(1424,159,123)
joint('melt')
block(amber,0,1448,254,142,17,18)
for j in range(5):block(amber,0,947+j*47,201,87+j*19,13,16)
joint('apron')
tailor('Overlapping apron',ink,[(212,295,191,0,-14),(728,243,156,0,0),(919,159,155,0,0)],13)
for i in range(5):block(ink,(i-2)*86,557,185,74,647-51*i,26,5,.04*(i-2))
joint('spout')
arm(82)
pin(brass,784,1110,0,91,338,'x')
for i in range(4):pin(iron,769+i*57,1110,0,112,19,'x',7)
joint('boot')
armoured_leg(91,129,37)
strut(78)

for fractured in [False,True]:
    select('void_fracture_hound' if fractured else 'ferrofluid_hound')
    joint('slabs' if fractured else 'body')
    tailor('Thorax',ink,[(547,108,116,0,0),(794,175,137,0,-20),(1001,204,196,0,-4),(1218,246,209,0,-22),(1333,116,114,0,0)],8)
    for s in [-1,1]:
        for j in range(5):
            if fractured:
                panel('Shard',iron,0,710+j*122,0,[(s*96,-81),(s*211,-126),(s*(246+31*j),188),(s*109,88)][::s],252,9)
            else:
                a=0 if s==1 else pi
                arc(171+j*13,a-.94,a+.97,23,'y',(0,721+j*121,0),6)
    joint('skull')
    tailor('Muzzle',iron,[(1231,68,124,0,128),(1364,157,243,0,137),(1479,159,176,0,18),(1570,77,107,0,-36)],9)
    for s in [-1,1]:
        block(iron,86*s,1517,-37,55,234 if fractured else 173,92,8,-s*.38)
        for j in range(4):block(bone,s*59,1289,179+j*41,17,89-j*7,24,0,.24*s)
    joint('crack' if fractured else 'eyes')
    for s in [-1,1]:
        block(ice,s*119,1426,182,32,31,135,0,s*.27)
        if fractured:block(ice,s*89,1410,278,15,104,17,0,-s*.44)
    joint('fore')
    arm(83 if fractured else 73)
    for z in [-54,0,54]:block(iron,832,1113,z,141,58,41,7,.13)
    joint('hind')
    armoured_leg(86,113,34,6)
    strut(78 if fractured else 69)

select('refractive_sentinel')
joint('shell')
tailor('Baffle',iron,[(858,126,126,0,0),(1135,239,196,0,0),(1411,136,135,0,0),(1724,48,53,0,-13)],10)
for s in [-1,1]:
    for j in range(3):
        x=s*(95+78*j)
        panel('Polarizer',tin,x,1280,56-j*54,[(-42,-324),(31,-446),(47,243),(5,416),(-38,372)],97,12,s*.056)
mask(1345,168,91)
joint('edge')
for x in [-162,0,162]:block(ice,x,1334,121 if x else 262,9,486 if x else 183,11)
joint('skirt')
tailor('Baffle skirt',ink,[(359,202,183,0,0),(632,155,116,0,0),(921,169,141,0,0)],9)
for i in range(-2,3):block(ink,i*72,627,144,61,655-48*abs(i),58,11,i*.068)
joint('rod')
arm(54)
pin(tin,838,1110,0,31,622,'x',7)
for i in range(3):pin(iron,906+37*i,1110,0,64,16,'x',7)
joint('boot')
armoured_leg(72,113,31)
strut(60)

select('monolith_warden')
joint('slab')
for i in [-2,-1,0,1,2]:
    width=107+17*abs(i)
    block(iron,138*i,1332-24*abs(i),-51*abs(i),width,1071-93*abs(i),438-33*abs(i),19)
    for j in range(3):block(ink,138*i,1114+j*174,222-67*abs(i),width,15,12)
for s in [-1,1]:
    block(iron,311*s,1357,-154,106,1206,174,11,-s*.043)
    block(tin,s*231,1474,125,124,111,113,7)
joint('seam')
block(pink,0,1362,222,16,721,11)
for s in [-1,1]:block(pink,s*114,1422,168,121,13,16)
joint('wing')
for i in range(4):block(iron,503+94*i,1110,0,89,633-i*51,339-i*33,16,-.05)
joint('base')
pelvis(237)
joint('boot')
armoured_leg(144,177,44)
strut(104)

select('cryo_lock_warden')
joint('shell')
turned('Pressure lock',iron,0,1285,0,[(-304,266),(-238,357),(119,351),(153,393),(214,393),(239,329)],'z',16)
for j in range(12):
    a=j*pi/6
    block(iron,343*cos(a),1285+343*sin(a),219,131,64,144,9,a)
    pin(ink,359*cos(a),1285+359*sin(a),297,21,24,'z',6)
for s in [-1,1]:exhaust(s*195,1483,-177,76,613)
joint('lock')
for i in range(3):block(ice,0,1285,251,497,21,13,0,i*pi/3)
joint('clamp')
arm(123)
for s in [-1,1]:
    panel('Ratchet',iron,0,1110,0,[(551,119*s),(889,96*s),(951,161*s),(717,222*s),(592,208*s)][::s],178,15)
joint('base')
pelvis(245)
joint('boot')
armoured_leg(116,177,32)
strut(87)

select('vellum_phantom')
joint('fold')
for i in range(-2,3):
    panel('Crease',bone,i*37,1440,75-39*abs(i),[(-32,-26),(-23,-159),(35,46),(12,372-57*abs(i)),(-28,291)],82,8,-i*.084)
joint('line')
block(ice,0,1526,121,8,345,14)
for s in [-1,1]:block(ice,s*46,1453,88,64,8,12,0,.4*s)
joint('sheets')
tailor('Binder',iron,[(612,111,123,0,0),(939,95,96,0,0),(1224,151,121,0,0),(1338,62,69,0,0)],7)
for s in [-1,1]:
    for i in range(5):
        x=s*(37+i*51)
        panel('Page',bone,x,854,105-i*39,[(-45,-296),(11,-625+i*53),(65,-63),(34,387),(-26,335)],48,6,s*(.05+i*.039))
    for j in range(3):block(bone,227*s,1137+39*j,0,327-53*j,24,226,5,-s*.1)
joint('blade')
arm(43)
for i in range(3):panel('Leaf',bone,0,1110,-54+i*52,[(611,-46),(1183-i*54,-31),(738,54)],23,5)
joint('shin')
armoured_leg(51,99,44,6)
strut(43)

select('sodium_arc_drone')
joint('housing')
turned('Flood shutter',iron,0,0,0,[(-216,97),(-161,171),(103,184),(161,141)],'z',12)
for i in range(8):
    a=pi*i/4
    block(ink,175*cos(a),175*sin(a),0,74,83,261,8,a)
joint('lamp')
pin(amber,0,0,168,124,23,'z',18)
pin(amber,0,-269,0,29,229,'y')
joint('outer')
arc(473,.19,6.12,26,'z',n=27)
for i in range(12):
    a=i*pi/6
    block(iron,466*cos(a),466*sin(a),0,91,36,81,0,a)
joint('inner')
arc(345,-1.36,4.4,19,'x',n=23)
pin(ink,0,0,0,28,929,'x')
joint('vane')
panel('Shutter',iron,0,0,0,[(-81,-116),(85,-115),(128,47),(37,189),(-104,58)],39,8)
for i in range(4):block(tin,0,-73+28*i,26,161,9,16)

select('prism_caster')
joint('prism')
tailor('Caustic',tin,[(-568,7,9,0,0),(-118,163,165,0,0),(82,149,149,0,0),(425,28,28,0,0),(455,6,6,0,0)],7)
for i in range(5):
    a=i*2*pi/5
    x,z=129*sin(a),129*cos(a)
    hose(iron,[(0,-526,0),(x,-113,z),(x*1.45,141,z*1.45),(0,406,0)],16,4)
joint('cage')
for s in [-1,1]:
    hose(ink,[(0,548,0),(s*287,54,0),(s*249,-118,0),(0,-598,0)],23)
    for i in range(5):block(iron,s*(244-i*23),148+i*43,0,78,13,72,0,s*.49)
joint('eye')
pin(violet,0,0,169,62,36,'z',12)
arc(109,.39,5.6,7,'z',(0,0,196))
joint('splinter')
tailor('Loose shard',tin,[(-198,5,8,0,481),(-93,51,79,0,466),(68,57,51,0,453),(252,8,7,0,418)],5)
block(iron,0,6,468,113,49,135,9)
joint('ray')
block(violet,0,0,335,11,9,411)
pin(violet,0,0,544,13,36,'z',7)

select('drafting_drone')
joint('hinge')
turned('Knuckle',iron,0,0,0,[(-157,106),(-64,175),(69,172),(131,107)],'z',14)
for i in range(3):pin(ink,0,0,86-82*i,184,22,'z',14)
joint('leg')
hose(tin,[(0,34,0),(174,-364,0),(327,-793,0),(408,-1021,0)],29,6)
for i in range(2):
    block(iron,186+i*96,-398-i*243,0,66,201,87,9,.379)
block(tin,394,-971,0,18,262,23,0,.37)
joint('eye')
pin(ice,0,0,149,76,31,'z',16)
joint('arc')
arc(403,-2.16,2.77,14,'y',n=23)
for j in range(22):
    a=-2.12+j*.23
    block(iron,401*cos(a),0,401*sin(a),12,48 if j%4 else 92,14)
joint('rotor')
pin(iron,0,-47,0,29,213)
for s in [-1,1]:block(tin,185*s,0,0,349,21,73,6,s*.119)

select('monochrome_auditor')
joint('spine')
pin(ink,0,0,0,82,956)
for j in range(11):pin(iron,0,-371+71*j,0,101,28,'y',9)
pin(ink,0,423,0,163,211,'z',12)
joint('cover')
block(ink,254,0,-44,336,627,97,17,-.061)
for i in range(4):block(iron,247,-223+149*i,-96,352,11,16)
joint('pages')
for j in range(4):block(bone,237+6*j,7,21+j*19,303,557-j*17,16,3,-.094+j*.034)
joint('eye')
pin(red,0,423,122,91,38,'z',16)
joint('lines')
for i in range(7):block(red,212,-146+i*47,95,173+48*cos(i),7,8)
joint('sheet')
panel('Leaf',bone,0,0,512,[(-47,-88),(61,-101),(73,69),(-47,101)],11,3,.22)

select('synaptic_weaver')
joint('soma')
tailor('Carapace',ink,[(-176,43,59,0,0),(-83,163,153,0,0),(117,211,172,0,0),(246,72,61,0,0)],12)
for i in range(9):
    a=i*2*pi/9
    x,z=sin(a)*182,cos(a)*169
    hose(iron,[(x*.37,-135,z*.37),(x,0,z),(x,142,z),(x*.4,261,z*.4)],22)
joint('nucleus')
pin(violet,0,0,0,126,329,'y',14)
arc(190,.17,6.1,9,'y',n=18)
joint('filament')
hose(iron,[(0,67,126),(17,285,237),(0,347,426),(0,66,681),(0,-219,724)],18,6)
hose(tin,[(0,126,155),(0,257,391),(0,76,607),(0,-201,724)],9)
block(iron,0,333,422,56,48,72,8)
joint('tips')
pin(violet,0,-217,724,28,51,'y',7)
joint('axon')
for i in range(4):
    a=i*pi/2
    hose(ink,[(0,107,0),(69*cos(a),-88,69*sin(a)),(114*cos(a+.7),-286,114*sin(a+.7)),(27,-486,19)],11)
pin(iron,27,-506,19,53,91)

select('astrolabe_arbiter')
joint('outer')
arc(589,.01,6.253,21,'z',n=34)
for i in range(26):
    a=i*pi/13
    block(tin,576*cos(a),576*sin(a),0,77 if i%3 else 139,9,43,0,a)
joint('middle')
arc(442,.05,6.18,24,'y',n=26)
for s in [-1,1]:pin(brass,s*509,0,0,35,142,'x')
joint('inner')
arc(315,.03,6.22,15,'x',n=24)
arc(217,.01,6.25,8,'z',n=18)
joint('star')
tailor('Star',ice,[(-195,4,4,0,0),(-18,83,81,0,0),(34,59,62,0,0),(202,3,3,0,0)],6)
joint('pointer')
for s in [-1,1]:block(ink,0,0,169*s,29,26,259,5)
joint('plumb')
turned('Plummet',brass,0,0,0,[(-241,4),(-104,61),(-49,61),(-36,18),(92,17)],'y',9)

# Bake the interlocking parts individually so the moving joints never inherit a neighbour's shadow.
bpy.context.view_layer.update()
castings={}
for i,(key,objects) in enumerate(models.items()):
    pos,ao=[],[]
    for o,shade_string in zip(objects,shade(objects)):
        o.data.calc_loop_triangles()
        for triangle in o.data.loop_triangles:
            for j in triangle.vertices:
                p=basis.transposed()@(o.matrix_world@o.data.vertices[j].co)-Vector((2*i,0,0))
                pos.extend(round(x,5) for x in p)
                finish=o.material_slots[0].material
                value={grip:.34,ink:.52,bronze:.85,tin:1.75,brass:1.36,bone:1.35}.get(finish,1)
                ao.append(round(value*(1-int(shade_string[j],16)*.049),3))
    castings[key]=dict(pos=pos,ao=ao)
for id,kit in bindings.items():
    count=0
    for name,p in kit['parts'].items():
        pair=p.get('pair')
        count+=len(castings[id+'.'+name]['pos'])//9*(len(pair) if type(pair)==list else 2 if pair else 1)
    print(id,count)
(cache/'enemies.json').write_text(json.dumps(castings,separators=(',',':')))
bpy.ops.wm.save_as_mainfile(filepath=str(cache/'enemies.blend'),compress=True)
exec(Path(__file__).with_name('crowd.py').read_text())
