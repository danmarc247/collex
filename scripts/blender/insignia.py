"""Heraldry. Maintain the pivot of the falling shield."""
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
begin('antenna')
pin(iron,0,0,0,8,351)
pin(ink,0,-133,0,21,93)
for j in range(5):pin(tin,0,-112+j*8,0,16,5)
pin(amber,0,162,0,12,43)
pin(grip,0,186,0,13,9)
