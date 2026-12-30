def resume(key):
    global collection
    collection=bpy.data.collections[key]
    return len(models)-1-list(models).index(key)

def finish(offset):
    for o in models[collection.name]:
        if abs(o.location.x-2*(len(models)-1))<1.6:
            o.location.x-=2*offset

offset=resume('halberd')
for s in [-1,1]:
    for j in range(3):
        hose([grip,ink,bronze][j],[(s*19,598,12*j),(s*30,660,17*j),(s*71,712,23*j),(s*99,783,21*j),(s*98,846,19*j),(s*64,950,19*j)],8-j)
    block(ink,0,584,s*21,42,68,24,3)
    for i in range(3):pin(tin,-39+i*24,1144,s*83,3,7,'z',6)
finish(offset)
offset=resume('shotgun')
for s in [-1,1]:
    hose(grip,[(167,48,54*s),(196,27,84*s),(242,-47,84*s),(352,-46,79*s),(393,-15,66*s),(408,35,60*s)],9,6)
    pin(brass,407,27,55*s,15,16,'z',8)
    block(red,-139,71,35*s,6,40,6,0,-.52)
finish(offset)
offset=resume('rifle')
for s in [-1,1]:
    hose(ink,[(-46,186,29*s),(-76,165,47*s),(-82,120,56*s),(-52,75,59*s),(-12,63,61*s)],7)
finish(offset)
offset=resume('baton')
for s in [-1,1]:
    for j in range(2):
        hose([ink,brass][j],[(s*19,109,j*9),(s*(43+j*7),127,10),(s*(57+j*9),199,18),(s*52,234,16),(s*37,293,12)],6-j*2)
for i in range(6):pin(tin,0,166+7*i,0,34,2,'y',8)
finish(offset)
offset=resume('proptool')
for j in range(4):
    hose([red,ink,grip,bronze][j],[(5,548,11*j),(57,609,13*j),(114,636,18*j),(151,731,19*j),(133,839,17*j),(51,849,13*j)],8-j)
for i in range(5):pin(grip,0,797+i*10,0,84,5,'y',12)
finish(offset)
offset=resume('chest')
for s in [-1,1]:
    for j in range(3):
        hose([grip,bronze,ink][j],[(s*(68+18*j),1334,-131),(s*(96+16*j),1223,-151),(s*(73+16*j),1162,-147),(s*(31+13*j),1131,-135),(s*23,1078,-117)],8,5)
    block(grip,s*155,1330,103,23,136,54,4,-s*.13)
finish(offset)
for key in ['terminal1','vending0','locker1','table1','cart1']:
    offset=resume(key)
    x,y,z={'terminal1':(150,970,50),'vending0':(264,1371,453),'locker1':(-435,1452,300),'table1':(-139,998,40),'cart1':(-97,834,235)}[key]
    for j in range(4):
        hose([ink,grip,bronze,grip][j],[(x-90+j*23,y,z),(x-84+j*14,y-134,z+67),(x-61+j*6,y-317-j*21,z+103),(x+18,y-337-27*j,z+107),(x+89+17*j,y-244,z+77),(x+102+16*j,y-23,z-13)],9-j*.9,6)
    block(ink,x,y,z,241,78,94,5)
    for j in range(4):pin(amber if j==2 else tin,x-83+26*j,y,z+47,6,6,'z',6)
    finish(offset)
