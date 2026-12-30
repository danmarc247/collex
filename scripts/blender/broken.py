"""Shapes for things that were knocked about: turned poses, lofts, broken concrete, dented shells. Millimetres."""
pose=None
def posed(at=(0,0,0),x=0,y=0,z=0):
    """Everything built until pose=None is turned about the origin and then moved."""
    return Matrix.Translation(Vector(at))@Matrix.Rotation(y,4,'Y')@Matrix.Rotation(x,4,'X')@Matrix.Rotation(z,4,'Z')
unposed=part
def part(name,mat,pos,verts,faces,rot=0):
    if pose is None:return unposed(name,mat,pos,verts,faces,rot)
    local=pose@Matrix.Translation(Vector(pos))@Matrix.Rotation(rot,4,'Z')
    unposed(name,mat,(0,0,0),[tuple(local@Vector(v)) for v in verts],faces)
def jit(*seed):
    """Between -1 and 1, the same for the same numbers."""
    s=sin(sum((k+1)*37.719*v for k,v in enumerate(seed))+4.1)*43758.5453
    return 2*(s-math.floor(s))-1

def loft(name,m,sections):
    """Rings of equal length from -x to +x. Each ring runs from +z over the top to -z, seen from +x."""
    n=len(sections[0])
    v=[p for ring_ in sections for p in ring_]
    faces=[tuple(range(n)),tuple(reversed(range((len(sections)-1)*n,len(sections)*n)))]
    for i in range(len(sections)-1):
        for j in range(n):faces.append((i*n+(j+1)%n,i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n))
    part(name,m,(0,0,0),v,faces)

def chunk(m,x,z,w,d,low,high,seed,n=8,y=0):
    """A piece of cast concrete that broke off: straight foot, torn flanks, a slanted and splintered top."""
    rings=[[],[],[],[]]
    lean=jit(seed,.3)*pi
    for i in range(n):
        a=2*pi*(i+.32*jit(seed,i))/n
        sx,sz=sin(a),cos(a)
        square=1/max(abs(sx),abs(sz))**.72
        rx,rz=w*.5*sx*square,d*.5*sz*square
        top=low+(high-low)*(.5+.5*cos(a-lean))+36*jit(seed,i,2)
        for ring_,(k,h) in zip(rings,[(.94,0),(1,top*.3),(.93+.07*jit(seed,i,3),top*.86),(.7+.12*jit(seed,i,4),top)]):
            ring_.append((x+rx*k,y+h,z+rz*k))
    part('Broken casting',m,(0,0,0),[p for r in rings for p in r],skin(n,4))

def rod(m,x,y,z,reach,seed,r=11,bend=1):
    """Reinforcing bar out of a break: straight where it was cast in, then bent by hand of whatever broke it."""
    a=jit(seed,.7)*pi
    dx,dz=sin(a)*bend,cos(a)*bend
    path=[(x,y,z),(x+dx*.04*reach,y+reach*.38,z+dz*.04*reach),(x+dx*.17*reach,y+reach*.68,z+dz*.15*reach),(x+dx*.4*reach,y+reach*.89,z+dz*.34*reach),(x+dx*.62*reach,y+reach*(.93+.07*jit(seed,2)),z+dz*.5*reach)]
    hose(m,path,r,5)
    hose(tin,[path[-1],tuple(2*b-a_ if k!=1 else b-9 for k,(a_,b) in enumerate(zip([p*.04+q*.96 for p,q in zip(path[-2],path[-1])],path[-1])))],r*.92,5)

def dented(m,profile,dents,n=20,x=0,z=0):
    """A rolled shell of (height, radius). Each dent is (angle, height, depth, half angle, half height)."""
    v=[]
    for h,r in profile:
        for i in range(n):
            a=2*pi*i/n
            push=0
            for at,y,deep,wide,tall in dents:
                turn=(a-at+pi)%(2*pi)-pi
                push+=deep*max(0,1-(turn/wide)**2)*max(0,1-((h-y)/tall)**2)
            v.append((x+(r-push)*sin(a),h,z+(r-push)*cos(a)))
    part('Dented shell',m,(0,0,0),v,skin(n,len(profile)))

def rivets(m,x,y,z,step,count,r=8,axis='z',out=9):
    for i in range(count):pin(m,x+step[0]*i,y+step[1]*i,z+step[2]*i,r,out,axis,6)
