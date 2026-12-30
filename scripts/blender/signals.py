"""Combat optics in millimetres. Each overlay has a single indexed luminous surface."""
def optic(key, verts, faces):
    begin('signal_'+key)
    part(key,trim,(0,0,0),verts,faces)

def dial(key,r,w,n):
    # Sawn brass reticle. Interrupted inner arc, stepped witness marks, bevel towards the centre.
    v,f=[],[]
    def arc(a,b,lo,hi,y,h):
        k=len(v)
        v.extend([(radius*cos(t),rise,radius*sin(t)) for t,radius,rise in
                  [(a,lo,y),(b,lo,y),(b,hi,h),(a,hi,h)]])
        f.append((k,k+1,k+2,k+3))
    step=2*pi/n
    for i in range(n):
        a,b=i*step,(i+1)*step
        edge=b-(.035 if i%4==3 else .003)
        arc(a,edge,r-w*.56,r+w*.08,-w*.5,w*.63)
        arc(a,edge,r+w*.08,r+w,w*.63,-w*.5)
        if i%4!=3:arc(a,edge,r-2.25*w,r-2*w,-w*.2,-w*.2)
        if i%2==0:arc(a,a+.032,r-w*(3.52 if i%4==0 else 2.8),r-w*.7,0,0)
    optic(key,v,f)

dial('rim',620,55,32)
dial('wake',850,45,40)

# Ferro-cage. Eight folding vanes riveted to two open collars. The thin waist
# turns through a small angle so the front and back ribs read separately.
v,f=[],[]
for i in range(8):
    k=len(v)
    for j,(y,r,width,sweep) in enumerate([
        (-926,365,.41,-.19),(-608,790,.19,-.13),(-141,990,.053,0),
        (141,990,.053,.08),(608,790,.19,.21),(926,365,.41,.27)
    ]):
        for side in (-1,1):
            t=i*pi/4+sweep+side*width*.5
            v.append((r*cos(t),y,r*sin(t)))
        if j:
            a=k+2*j
            f.append((a-2,a,a+1,a-1))
    for j in [0,4]:
        a=k+j*2
        b=((i+1)%8)*12+j*2
        f.append((a+1,a+3,b+2,b))
    # Equatorial alignment filaments.
    a=k+4
    b=((i+1)%8)*12+4
    f.append((a+1,a+3,b+2,b))
optic('cage',v,f)

# The phase curtain separates into unequal vertical strips, preserving the original span.
v,f=[],[]
for i in range(12):
    t=i*pi/6
    width=[.48,.13,.36,.055][i%4]
    low=-825+[0,152,311,67][i%4]
    high=825-[251,0,72,393][i%4]
    k=len(v)
    for angle,y,r in [(t,low,540),(t+.25,high,460),(t+.25+width,high-54,460),(t+width,low+46,540)]:
        v.append((r*cos(angle),y,r*sin(angle)))
    f.append((k,k+1,k+2,k+3))
optic('phase',v,f)

# Splintered iris. Tapered shards with a narrow, empty central channel.
v,f=[],[]
for i in range(12):
    t=i*pi/6
    k=len(v)
    d=[1,.72,.91,.58][i%4]
    for a,y,r in [(t,-283*d,88),(t-.16,-32,352*d),(t+.22,-41,435*d),
                  (t+.31,394*d,156),(t+.06,51,101)]:
        v.append((r*cos(a),y,r*sin(a)))
    f.extend(tuple(k+p for p in tri) for tri in [(0,1,2),(1,3,2),(0,4,1),(4,3,1),(0,2,4),(2,3,4)])
optic('iris',v,f)

# Exit beacon. Paired milled tracks and twelve tie plates, seen from either direction.
begin('exit_beacon')
def track(count,step,lo,hi,depth,gap):
    for i in range(count):
        verts=[]
        for j in range(step+1):
            t=2*pi*(i+j/step)/count + (1-2*j/step)*gap
            for r,z in [(lo,-depth),(lo,depth),(hi,depth),(hi,-depth)]:
                verts.append((r*cos(t),r*sin(t),z))
        part('Cut annulus',ice,(0,0,0),verts,skin(4,step+1))
track(12,4,1115,1190,46,.014)
track(6,7,1223,1245,19,.028)
for i in range(12):
    t=i*pi/6
    block(ice,1180*cos(t),1180*sin(t),0,124,39 if i%3 else 92,119,0,t)

# Three-sided hazard pictogram. Keep the triangular void open even at pickup distance.
begin('offer_sign')
for i in range(3):
    a=2*pi*i/3
    block(amber,150*sin(a),-150*cos(a),0,467,52,55,6,a)
    block(amber,0-270*sin(a),270*cos(a),0,77,69,67,9,a)
    block(amber,104*sin(a),-104*cos(a),0,135,13,35,0,a)
block(amber,0,50,0,37,106,42,5)
pin(amber,0,-44,0,21,41,'z',6)

# Guard pointer. Split the collar from the point so the mark reads from above too.
begin('guard_pointer')
turned('Oblique nib',amber,0,0,0,[(-260,4),(118,246),(151,228)],'y',4)
turned('Break line',amber,0,0,0,[(195,239),(236,270),(260,241)],'y',4)
# The outline encloses both pieces. Separate inverted copies obscure the brighter cap.
begin('guard_outline')
turned('Ink surround',ink,0,0,0,[(-260,3),(214,269),(260,250)],'y',4)
