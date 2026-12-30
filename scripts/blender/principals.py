"""Boss wardrobe. Each part is modelled in bind space. Two skinned surfaces per figure."""
from pathlib import Path
exec(Path(__file__).with_name('workshop.py').read_text())
exec(Path(__file__).with_name('occlusion.py').read_text())
ivory=paint('Fired ivory','d7d2c4',.36,.27)
gold=paint('Aurum','ac7b3b',.3,.73)
jade=paint('Glass green','215158',.29,.49)
blood=paint('Exit','ff2442',.2,.1,1.7)
joints={}
def bind(key):
    global bone_name
    bone_name=key
def part_with_skin(*args,**kw):
    ordinary_part(*args,**kw)
    joints[models[collection.name][-1]]=bone_name
ordinary_part=part
part=part_with_skin
def hoop(m,r,x,y,z,lo=0,hi=2*pi,w=12,n=32):
    hose(m,[(x+r*cos(a),y+r*sin(a),z) for a in [lo+(hi-lo)*j/n for j in range(n+1)]],w,6)
def beam(m,x,y,z,w,d,a):
    block(m,x,y,z,w,d,49,9,a)
def dial(m,x,y,z,r,signal):
    turned('Iris',m,x,y,z,[(-78,r*.78),(-37,r),(12,r),(31,r*.91)],'z',20)
    pin(grip,x,y,z+36,r*.82,17,'z',20)
    pin(signal,x,y,z+48,r*.46,9,'z',18)
    for i in range(12):
        a=i*pi/6
        block(tin,x+r*.69*cos(a),y+r*.69*sin(a),z+46,r*.14,9,12,0,a)
def spine(m,w,d):
    bind('Hips')
    tailor('Pelvic yoke',ink,[(1648,w*.72,d*.72,0,0),(1873,w,d,0,0),(2112,w*.68,d*.73,0,0)],12)
    bind('Spine')
    for j in range(5):pin(m if j%2 else grip,0,2020+j*90,0,w*.64+13*j,89,'y',12)
    bind('Chest')
    tailor('Pectoral keel',m,[(2257,w*.69,d*.78,0,0),(2588,w*1.04,d,0,0),(2832,w*1.14,d,0,-12),(3021,w*.89,d*.84,0,-24),(3125,w*.51,d*.56,0,-36)],16)
    pin(grip,0,3114,0,163,362)
def limbs(m,w,r,palm,kind):
    for sign,side in [(1,'L'),(-1,'R')]:
        x=w*sign
        bind('UpLeg_'+side)
        tailor('Thigh',ink,[(821,r*.77,r,1.1*x,0),(1102,r,r*1.1,1.1*x,0),(1569,1.18*r,1.34*r,x,0),(1827,r,r,x,0)],10)
        block(m,x,1358,r*1.12,r*1.41,615,84,21,sign*.044)
        bind('Leg_'+side)
        x*=1.1
        tailor('Tarsus',grip,[(0,r*1.14,r*1.81,x,r*.38),(77,r*1.17,r*1.82,x,r*.38),(211,r*.81,r*1.08,x,0),(482,r*.7,r*.73,x,0),(877,r,r,x,0)],10)
        pin(iron,x,901,0,r*.86,r*2.35,'x',10)
        block(m,x,679,r*.78,r*1.58,666,123,27,sign*.033)
        block(m,x,142,r*1.34,r*1.88,127,r*1.59,26)
        for j in range(3):block(tin,x,823+j*48,r*.78+64,r*1.03,13,16)
        if kind==2:continue
        bind('Shoulder_'+side)
        x=sign*palm
        pin(ink,x*.74,2934,0,191,palm*.64,'x',10)
        bind('Arm_'+side)
        tailor('Arm',iron,[(2184,r*.68,r*.75,x,0),(2431,r*.97,r*.89,x*.92,0),(2774,r,r,x*.78,0),(2963,r*.85,r,x*.74,0)],9)
        pin(tin,x,2224,0,r*.69,r*1.91,'x',9)
        bind('ForeArm_'+side)
        tailor('Cuff',m,[(1481,r*.68,r*.74,x,71),(1562,r*.76,r*.82,x,69),(1942,1.19*r,1.19*r,x,0),(2106,r*1.1,r*1.1,x,0),(2289,r*.73,r*.79,x,0)],10)
        pin(ink,x,1551,69,r*.91,73)
        for j in range(4):
            h=321-j*22 if kind!=5 else 576-j*52
            block(iron if j!=2 else m,x+sign*(j-1.5)*r*.39,1548-h*.5,97,r*.35,h,159,12,-sign*.108)
        block(tin,x-sign*r*.67,1472,188,58,208,81,12,-sign*.24)
        if kind in [1,3]:
            for j in range(4):block(grip,x,1696+102*j,r+27,r*1.55,43,75,7)
        if kind in [4,5,6]:
            hose(bronze,[(x,1991,89),(x*1.24,1736,0),(x*1.29,1142,0),(x*1.15,931,42),(x,1216,83)],15)
def effigy(m,signal,y,r):
    bind('Head')
    tailor('Death mask',m,[(y-243,79,141,0,102),(y-144,r*.78,197,0,74),(y+72,r,222,0,38),(y+185,r*.81,183,0,0),(y+249,r*.41,100,0,0)],16)
    for s in [-1,1]:
        pin(iron,s*r,y,22,93,67,'x',12)
        panel('Cheek',m,0,y,212,[(s*19,-175),(s*139,-65),(s*164,27),(s*41,-9)][::s],91,9)
        beam(grip,87*s,y+57,242,141,49,.11*s)
        block(signal,77*s,y+46,269,83,9,6,0,.11*s)
    panel('Nasal ridge',m,0,y,261,[(-33,-56),(0,-71),(36,-56),(18,97),(-20,97)],81,8)
    ribs(ink,-39,y-153,255,9,94,12,7,13)

begin('01')
spine(bronze,483,363)
limbs(ochre,402,204,1176,1)
bind('Chest')
for s in [-1,1]:
    for j in range(4):
        beam(gold,s*(569+j*132),3063+j*39,-147-71*j,107,969-j*75,-s*(.55+j*.114))
        block(iron,s*512,2911-j*99,197,366,93,254,15,s*.3)
    for i in range(4):
        hose(bronze if i%2 else grip,[(s*273,2942,228+i*31),(s*(443+38*i),2673,339),(s*(454+i*49),2259,241),(s*304,2029+i*27,201)],28-i*3)
# A counterweight rides the left elbow. The opposite shoulder has lost its shield.
bind('ForeArm_L')
for i in range(3):
    block(ink,1397+i*58,1846+i*83,0,146,568-111*i,433-77*i,23,-.16)
    block(gold,1411+i*58,1891+i*83,0,149,42,455-77*i,6,-.16)
bind('Chest')
dial(gold,0,2676,385,306,amber)
hoop(iron,344,0,2676,414,.32,5.78,22)
effigy(brass,amber,3377,209)
for s in [-1,1]:
    for i in range(3):beam(gold,s*(163+i*66),3562-i*42,-32-i*51,54,579-i*59,-s*.42)

begin('02')
limbs(jade,394,177,0,2)
bind('Hips')
turned('Pressure bell',iron,0,1288,0,[(0,966),(115,986),(223,778),(397,704),(448,584),(635,556),(691,392)],'y',24)
for h,r in [(121,937),(473,614),(617,578)]:pin(brass,0,1288+h,0,r,33,'y',24)
for j in range(16):
    a=j*2*pi/16
    pin(tin,719*cos(a),1577,719*sin(a),41,152,'y',7)
for j in range(7,16):
    y=644+j*163
    x=299*sin(j*.39)
    z=169*cos(j*.39)
    bind('Hips' if j<8 else 'Spine' if j<11 else 'Chest')
    r=278+104*cos(j*.406)
    turned('Vertebra',jade if j%4 else brass,x,y,z,[(-144,r*.74),(-47,r),(45,r),(131,r*.81)],'y',11)
    pin(ink,x,y+71,z,r*.95,49,'y',10)
    if j%2:pin(ice,x,y+69,z+r*.96,21,30,'z',6)
bind('Chest')
hoop(brass,1272,0,2638,-51,.18,5.85,28,44)
hoop(jade,1134,0,2643,-47,1.41,5.33,15,32)
for j in range(19):
    a=1.42+j*.211
    block(iron,1254*cos(a),2643+1254*sin(a),-54,181,54,114,10,a)
for s in [-1,1]:
    for i in range(4):hose(brass if i==1 else ink,[(0,3167,111),(s*(442+i*58),3016,136),(s*(644+i*59),2433,254),(s*(412+i*45),2111,271),(0,1951,89)],19)
effigy(jade,ice,3489,293)
dial(brass,0,3556,307,157,ice)
for j in range(5):beam(tin,j*69-138,3791,-57,41,632-j*74,.26)

begin('03')
spine(slate,547,448)
limbs(tin,356,244,991,3)
bind('Chest')
for s in [-1,1]:
    for i in range(4):
        block(iron if i%2 else tin,s*(616+i*125),3027-i*86,0,208,333,826-71*i,37,-s*.18)
        block(ink,s*(622+i*123),3024-i*86,427-36*i,128,92,34,8,-s*.18)
    for i in range(3):
        x=s*(244+i*146)
        pin(ink,x,3284,-241,89,1013-i*144)
        pin(tin,x,3512,-243,61,516-i*138)
        pin(bronze,x,3744-i*81,-243,74,57)
for i in range(6):
    block(slate if i%2 else iron,0,2224+i*126,433,845+i*39,115,142,24)
    if i==3:block(blood,0,2224+i*126,509,416,17,9)
bind('Head')
block(ink,0,3239,106,468,378,504,73)
block(tin,0,3364,182,511,148,492,41)
block(blood,0,3267,363,327,18,21)
ribs(iron,-151,3146,362,13,141,14,14,23)

begin('04')
spine(grip,418,312)
limbs(ink,371,143,962,4)
bind('Chest')
for j in range(11):
    x=122*(j-5)
    y=2634-74*abs(j-5)
    panel('Split basalt',ink if j%2 else grip,x,y,343-27*abs(j-5),[(-57,-830+j*24),(51,-682),(64,684),(21,848+127*sin(j)),(-55,759)],409,16,-.023*(j-5))
    if j in [1,3,7,9]:block(violet,x+56,y,551-27*abs(j-5),9,1279-33*j,12)
for s in [-1,1]:
    for j in range(5):
        beam(ink,s*(549+133*j),2888-j*113,-188,147,1601-j*140,-s*(.34+.076*j))
        hose(iron,[(s*106,2252,191),(s*(494+74*j),1876,226),(s*(734+81*j),1991,152),(s*(787+97*j),2451,-73)],23)
bind('Head')
dial(iron,0,3216,582,183,violet)
hoop(ink,411,0,3401,121,.234,2.911,27)

begin('05')
spine(wine,283,178)
limbs(ink,294,113,824,5)
bind('Spine')
for s in [-1,1]:
    for i in range(6):
        x=s*(99+i*56)
        panel('Train',wine if i%3 else cloth,x,1781,-129-i*26,[(-58,-1280+i*96),(28,-1409+i*106),(81,622),(-37,948)],74,9,s*(.021+i*.047))
bind('Chest')
for s in [-1,1]:
    for i in range(4):
        panel('Mantle',wine if i!=1 else brass,0,0,218-74*i,[(s*173,2386),(s*(691+151*i),2218+72*i),(s*(747+166*i),3016-38*i),(s*234,2895)][::s],83,14)
    for j in range(4):hose(iron if j%2 else bronze,[(s*132,2952,196),(s*(233+j*61),2677,344),(s*(199+j*77),2147-j*136,388),(s*(432+68*j),2031-j*114,296),(s*670,2597,26)],12)
effigy(ivory,amber,3168,228)
for i in range(7):
    a=.39+i*.395
    beam(ivory,266*cos(a),3168+266*sin(a),81,165,73,a)
pin(ink,0,3284,259,59,43,'z',16)
pin(blood,0,3284,283,32,12,'z',16)

begin('06')
spine(ink,307,231)
limbs(ivory,273,131,766,6)
bind('Chest')
for s in [-1,1]:
    for j in range(7):
        x=311+j*25
        hose(ivory,[(s*x,2367+j*107,-61),(s*x,2323+j*109,134),(s*(x-76),2264+j*109,274),(s*67,2219+j*114,281)],42,7)
    for j in range(3):
        beam(ivory,s*(628+j*163),3033-j*46,-189,64,1177-103*j,-s*.37)
        hose(brass if j==1 else iron,[(s*204,3131,138),(s*(359+j*58),2983,263),(s*(536+j*46),2754,187),(s*696,3013,0)],19)
block(brass,0,2579,263,71,927,123,13)
for i in range(8):pin(ice,0,2253+i*89,327,12,11,'z',7)
for s in [-1,1]:
    bind('Shoulder_'+('L' if s==1 else 'R'))
    for i in range(5):
        d=623+137*i
        hose(iron if i%2 else brass,[(s*553,3072,42),(s*d,3248-76*i,49),(s*(d+65),2852-92*i,92),(s*(d+37),2432-75*i,52),(s*774,2184,0)],18)
effigy(ivory,ice,3431,197)
hoop(gold,552,0,3451,-127,-.244,5.11,21,38)
hoop(tin,489,0,3451,-146,.581,5.771,8,32)
for j in range(31):
    a=2*pi*j/31
    block(gold,541*cos(a),3451+541*sin(a),-141,122 if j%5==0 else 69,12,24,0,a)

bpy.context.view_layer.update()
result={}
for i,(key,objects) in enumerate(models.items()):
    layers=[[],[]]
    for o,sh in zip(objects,shade(objects)):
        mat=o.material_slots[0].material
        o.data.calc_loop_triangles()
        for t in o.data.loop_triangles:
            n=basis.transposed()@o.matrix_world.to_3x3()@t.normal
            axis=max(range(3),key=lambda k:abs(n[k]))
            for v in t.vertices:
                p=basis.transposed()@(o.matrix_world@o.data.vertices[v].co)-Vector((2*i,0,0))
                ao=1-.052*int(sh[v],16)
                col=[round(c*ao,5) for c in mat.diffuse_color[:3]]
                uv=(p.z if axis==0 else p.x,p.z if axis==1 else p.y)
                layers[int(bool(mat['light']))].append([joints[o],*[round(x,5) for x in p],*col,*[round(x,5) for x in uv]])
    result[key]=layers
    print(key,[len(a)//3 for a in layers],sum(len(a)//3 for a in layers))
(cache/'principals.json').write_text(json.dumps(result,separators=(',',':')))
bpy.ops.wm.save_as_mainfile(filepath=str(cache/'principals.blend'),compress=True)
