def resume(key):
    global collection
    collection=bpy.data.collections[key]
    return len(models)-1-list(models).index(key)

def finish(offset):
    for o in models[collection.name]:
        if abs(o.location.x-2*(len(models)-1))<1.6:
            o.location.x-=2*offset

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
