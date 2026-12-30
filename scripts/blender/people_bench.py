"""The people of the Outposts: frames for arms and what hands hold, on top of the bench in figures.py. Their clothes are in
people_suit.py.

Same units as the minor enemies: thousandths of a skeleton unit on the places of leanProportions.json, a figure
is 2170 high. scripts/forge-people.mjs brings it to metres. Differences to a figure that fights:

person(key)         starts one. Its arms are built where they work, not in a T-pose.
arm(side, hand)     finds the elbow; then on_arm('upperarm'|'lowerarm', side) is a limb that hangs down its bone:
                    y 0 at the joint, x away from the body, z ahead (or up, where the forearm points ahead).
hold(side, ...)     a frame for what the hand holds. It moves with the forearm.
A paint made with dye() takes the colour of the Sector (stationPalette.ts). Everything else stays as painted.
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())

LIMIT=3500
UPPER,FORE=330.,345.
dyed=set()

def dye(name,rgb,rough=.95,metal=0):
    dyed.add(name)
    return paint(name,rgb,rough,metal)

def person(key,**walks):
    figure(key)
    body['arms']={}

def frame_of(a,b,ahead):
    """Down the line from a to b: y points back at a, z leans to `ahead`."""
    up=(a-b).normalized()
    z=Vector(ahead)
    z=(z-up*z.dot(up)).normalized()
    x=up.cross(z)
    return Matrix.Translation(a)@Matrix(((x.x,up.x,z.x,0),(x.y,up.y,z.y,0),(x.z,up.z,z.z,0),(0,0,0,1)))

def arm(side,hand,hint=(.5,-1,-.5)):
    """`hand` with x away from the body on both sides."""
    s,h=Vector(lean['bones']['upperarm'])*1000,Vector(hand)
    d=(h-s).length
    assert d<UPPER+FORE-2,f'{hand} is out of reach by {d-UPPER-FORE:.0f}'
    along=(h-s)/d
    a=(UPPER**2-FORE**2+d*d)/(2*d)
    out=Vector(hint)-along*Vector(hint).dot(along)
    body['arms'][side]=(s,s+along*a+out.normalized()*math.sqrt(max(0,UPPER**2-a*a)),h)

def on_arm(bone,side):
    global frame,flip,joint
    s,e,h=body['arms'][side]
    a,b=(s,e) if bone=='upperarm' else (e,h)
    ahead=(0,1,.25) if (b-a).normalized().z>.55 else (0,.25,1)
    frame,flip,joint=frame_of(a,b,ahead),side<0,bone+('.l' if side>0 else '.r')
    if flip: frame=Matrix.Scale(-1,4,(1,0,0))@frame
    body['joints'].setdefault(joint,None)

def hold(side,at,pitch=0,yaw=0,roll=0):
    """Origin at `at` (absolute, +x left). At rest a plate in x and y looks ahead; pitch 1.1 lays it flat to be read."""
    global frame,flip,joint
    flip,joint=False,'lowerarm'+('.l' if side>0 else '.r')
    frame=Matrix.Translation(Vector(at))@Matrix.Rotation(yaw,4,'Y')@Matrix.Rotation(-pitch,4,'X')@Matrix.Rotation(roll,4,'Z')

def ring(m,at,axis,r,w,n=14,steps=4):
    """A closed or hanging loop: rings of keys, coils of cable."""
    z=Vector(axis).normalized()
    x=z.orthogonal().normalized()
    y=z.cross(x)
    at=Vector(at)
    k=seg(n,6)
    v=[]
    for i in range(k):
        a=2*pi*i/k
        out=x*cos(a)+y*sin(a)
        v+=[tuple(at+out*(r+w*cos(2*pi*j/steps))+z*(w*sin(2*pi*j/steps))) for j in range(steps)]
    part('Loop',m,(0,0,0),v,[(i*steps+j,i*steps+(j+1)%steps,((i+1)%k)*steps+(j+1)%steps,((i+1)%k)*steps+j) for i in range(k) for j in range(steps)])
