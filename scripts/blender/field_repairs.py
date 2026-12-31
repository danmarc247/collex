"""One different failure per field installation. Dimensions in millimetres."""


def honey_leak(x,y):
    # A ruptured cell has a rolled lip. Amber hangs from the low side.
    pin(ink,x,y,126,139,32,'z',6)
    ring(gold,x,y,148,146,21,-1.14,4.14,11)
    for dx,length in [(-52,242),(9,471),(61,315)]:
        hose(ochre,[(x+dx,y-44,140),(x+dx,y-118,216),
                   (x+dx-12,y-length,227)],21,6)
        pin(amber,x+dx-12,y-length,227,23,55,'y',6)


def plate_key(i,x):
    # Torn ivory register plates. The central break exposes a red recording line.
    for sign in (-1,1):
        split=1490+122*i
        h=split-280 if sign<0 else 2640-split
        shape=[(-182,0),(182,0),(182,h-41),(14,h),(-182,h-147)]
        panel('Torn leaf',pearl if i!=1 else slate,x,split+sign*(h+88),206,
              shape,67,13,pi if sign>0 else 0)
        for k in range(3):
            block(grip,x-84+84*k,split+sign*(h-70),244,48,33,12)
    block(alarm,x,split,187,317,27,19)
    for k in range(3):
        length=252+64*((i+k)%3)
        block(brass,x-96+k*95,split,219,23,length,29)
    pin(iron,x-223,1490,168,28,2414,'y',9)


def frost_reader():
    # A broken scientific scale grips the tallest crystals on one side.
    for k in range(13):
        a=.03+k*.226
        r=637
        block(iron if k%4 else gold,r*cos(a),2341+r*sin(a),82,
              65 if k%4 else 172,26,93,0,a)
    for s in (-1,1):
        tube(gold,(s*201,423,324),(s*512,219,287),24)
        block(blue,s*355,535,388,101,601,73,11,-s*.134)
        for k in range(4):
            block(milk if k==1 else gold,s*(320+k*13),362+k*93,430,68,16,19)
    hose(iron,[(-416,2320,329),(-588,2170,327),(-611,1962,321),
               (-429,1563,350),(-351,1391,343)],19,6)


def nerve_loom():
    # A de-sheathed nerve trunk. The winding stops halfway up the split.
    for n in range(4):
        y=301+168*n
        pin(iron,0,y,0,254+14*n,86,'y',12)
        pin(brass,0,y+53,0,242+14*n,19,'y',12)
    for i in range(3):
        x=(i-1)*113
        hose(violet if i==1 else tin,[(x,382,213),(x+42,832,314),
             (x-47,1201,362),(x-39,1549,281),(x+136,1956+i*132,182)],19,6)
    for s in (-1,1):
        arm=[(-73,0),(105,24),(231,562),(193,1011),(52,801),(-39,469)]
        panel('Peeled shield',bone if s>0 else slate,s*237,663,121,
              [(x*s,y) for x,y in arm[::s]],82,13,-s*.18)
