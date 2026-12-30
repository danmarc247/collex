"""Surface dressing for K-04's industrial districts. Same footprints and pivots as the existing kit."""

def corners(w,d):
    for x in [-w,w]:
        for z in [-d,d]:yield x,z

def module(x,y,z,w,h,d,m):
    block(ink,x,y+h*.5,z,w,h,d,12)
    block(m,x,y+h*.51,z,w+7,h*.69,d+5,9)
    for k in [-1,1]:
        block(iron,x+w*.31*k,y+h*.5,z,33,h+7,d+10,5)
        block(tin,x+w*.31*k,y+h*.65,z+d*.5+8,26,34,11)
    block(bone,x,y+h*.46,z+d*.5+5,95,34,5)
    ribs(ink,x-34,y+h*.46,z+d*.5+9,4,22,4,7,9)

def screen(x,y,z,w,h,accent):
    block(iron,x,y,z,w,h,140,21)
    block(grip,x,y,z+74,w-35,h-39,14,4)
    block(lens,x,y,z+84,w-70,h-66,8)
    block(accent,x-w*.26,y+h*.21,z+91,w*.26,9,7)
    for j in range(10):
        height=h*(.12+.19*(1+sin(j*3.53))*.5)
        block(accent,x-w*.338+j*w*.074,y-h*.28+height*.5,z+90,w*.022,height,5)
def console(x,y,z,w):
    block(ink,x,y,z,w,67,195,9)
    for i in range(6):
        block(tin,x-w*.34+w*.13*i,y+37,z,8,7,142)
        block(ochre if i==1 else iron,x-w*.34+w*.13*i,y+46,z+47*sin(i*1.7),w*.092,22,30,3)

for v in [0,1]:
    face=patina if v else slate
    signal=amber if v else ice
    begin('chair'+str(v))
    for x in [-192,192]:
        block(iron,x,236,-181,34,480,45)
        block(ink,x,16,0,42,32,432,6)
        block(tin,x,430,0,34,38,413)
        if v:block(iron,x,235,184,30,430,31)
    block(grip,0,458,0,442,61,443,15)
    for i in range(4):block(face,0,494,-151+96*i,412,32,85,7)
    for x in [-150,150]:block(iron,x,692,-197,29,443,29,0,.03)
    if v:
        block(face,0,768,-183,438,261,64,16)
        block(grip,0,813,-147,170,34,12,4)
    else:
        for i in range(4):block(face,0,614+78*i,-184,438,70,55,9)
    block(ochre,166,852,-148,21,66,7)
    refit('chair',v)
    begin('office_chair'+str(v))
    for j in range(5):
        a=j*2*pi/5
        x,z=259*cos(a),259*sin(a)
        pin(grip,x,44,z,42,38,'z',8)
        # Extruded radial foot with a narrow neck at the wheel.
        part('Spoke',iron,(0,88,0),[(r*cos(a)-q*sin(a),h,r*sin(a)+q*cos(a)) for q in [-17,17] for r,h in [(0,-16),(261,-36),(261,-6),(0,43)]],skin(4,2))
    pin(ink,0,221,0,52,312)
    pin(tin,0,382,0,32,97)
    block(ink,0,445,0,444,75,438,22)
    block(face,0,498,0,462,68,446,24)
    block(iron,0,709,-224,114,588,47,10)
    for i in range(3+v):
        block(ink,0,597+i*105,-174,423-21*i,96,98,19)
    for x in [-213,213]:
        block(tin,x,566,0,25,241,51)
        block(grip,x,688,0,63,38,298,11)
    if v:block(face,0,1047,-162,275,114,108,22)
    refit('office_chair',v)
    begin('table'+str(v))
    for x,z in corners(620,314):
        block(iron,x,370,z,51,720,55,5)
        block(grip,x,33,z,65,58,68)
    block(iron,0,689,0,1365,80,745,9)
    block(face,0,748,0,1400,62,790,11)
    block(tin,0,727,399,1392,19,11)
    for i in range(3):
        block(ink,-392,377+104*i,58,469,99,608,8)
        block(tin,-392,387+104*i,377,197,17,29)
    if v:
        pin(iron,64,959,-222,29,386)
        screen(64,1124,-212,689,374,signal)
        console(74,817,108,572)
        block(paper,-489,795,39,233,28,291)
    else:
        module(-277,779,-20,618,299,470,ochre)
        for x in [166,315,464]:
            pin(bronze,x,868,98,54,166)
            pin(tin,x,959,98,55,22)
    refit('table',v)
    begin('locker'+str(v))
    block(ink,0,920,0,1470,1840,487,15)
    for j in range(3):
        x=j*482-482
        block(face if j!=1 else iron,x,928,248,467,1768,47,11)
        for k in range(5):block(grip,x,1510+k*48,274,310,17,12)
        block(ink,x+153,932,287,68,270,29,9)
        block(tin,x+153,932,303,23,174,23)
        block(paper,x-84,1329,276,184,93,6)
        ribs(ink,x-143,1336,282,9,43,5,8,16)
        if v:
            block(grip,x,752,279,462,22,13)
            for k in range(3):block(grip,x,165+k*57,277,265,14,11)
        else:block(ochre,x,1165,275,459,56,8)
    refit('locker',v)
    begin('cart'+str(v))
    for x,z in corners(480,270):pin(grip,x,111,z,103,63,'z',12)
    block(iron,0,247,0,1192,109,682,12)
    for z in [-280,280]:block(tin,544,616,z,36,759,37,6,-.12)
    block(ink,590,995,0,66,52,605,8)
    module(-183,301,0,699,345,562,face)
    if v:module(-183,649,0,550,246,446,ochre)
    else:
        for z in [-144,144]:
            pin(bronze,326,542,z,114,463)
            pin(iron,326,801,z,94,58)
            pin(ochre,326,848,z,61,41)
    refit('cart',v)
    begin('crate'+str(v))
    module(0,8,0,892,755,861,face if v else ochre)
    for x,z in corners(399,397):
        block(ink,x,711,z,117,131,117,19)
        block(ink,x,54,z,117,96,117,19)
    if v:ribs(iron,-111,761,0,27,24,676,6,46)
    refit('crate',v)
    begin('terminal'+str(v))
    block(grip,0,52,0,569,99,488,14)
    block(face,0,493,-42,525,836,368,27)
    for i in range(7):block(ink,0,174+i*35,149,378,13,16)
    block(iron,0,931,-102,196,352,161,10)
    screen(0,1191,-46,603,473,signal)
    console(0,862,167,508)
    if v:
        for x in [-254,254]:pin(amber,x,1161,-177,12,534)
        pin(iron,-214,1450,-132,18,212)
    refit('terminal',v)
    begin('vending'+str(v))
    block(grip,0,965,0,932,1922,784,32)
    block(bone if v else face,0,998,394,891,1786,69,21)
    for x in [-414,414]:block(iron,x,978,431,48,1848,75,11)
    block(ink,0,398,431,705,255,36,12)
    block(iron,0,449,454,670,106,16)
    if v:
        pin(ink,0,1586,435,176,77,'z',18)
        pin(bronze,0,1586,478,137,19,'z',18)
        pin(lens,0,1586,492,112,23,'z',18)
        pin(ice,0,1586,508,65,14,'z',18)
        for i in range(9):block(iron,0,988+i*38,445,663,22,44)
        block(ochre,0,725,445,728,359,51,16)
    else:
        screen(-111,1303,416,512,884,signal)
        for i in range(3):block(iron,0,622+i*52,444,672,27,22)
    block(ink,252,853,481,183,254,36,11)
    block(signal,252,902,502,116,32,11)
    ribs(tin,207,803,502,19,81,12,4,29)
    refit('vending',v)
