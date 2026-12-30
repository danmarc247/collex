"""The people of the Outposts: frames, garments and heads on top of the bench in figures.py.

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

# Cold, used and matte, as on the street crew. Skin is the only warm thing on a person.
graphite=paint('Graphite','4b535b',.6,.45)
rubber=paint('Rubber','2b2f34',.84,.02)
nickel=paint('Scratched steel','959c9e',.44,.8)
enamel=paint('Ash enamel','8b8f87',.62,.14)
twill=paint('Work twill','565c60',.95,0)
felt=paint('Felt','3b4046',.96,0)
canvas=paint('Canvas','8a8676',.95,0)
linen=paint('Linen','a5a394',.95,0)
paper=paint('Paper','d0cdbd',.86,0)
hide=paint('Leather','5a4638',.72,.02)
brass=paint('Worn brass','8f7443',.46,.7)
copper=paint('Copper','87583f',.5,.66)
glass=paint('Smoked glass','1f3a3e',.12,.35)
sheen=paint('Glass sheen','567077',.16,.3)
socket=paint('Shade','3a3230',.9,0)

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

def tube(m,a,b,r,n=8): rod(m,a,b,r,r,n)

# --- Legs ---------------------------------------------------------------------------------------------------------
def boots(m,sole,side,w=43,toe=168,heel=-70,high=120):
    on('lowerleg',side)
    a=-463
    loft(m,[(a-122,w,(toe-heel)/2,3,(toe+heel)/2-19),(a-88,w*.98,(toe-heel)/2*.95,3,(toe+heel)/2-24),(a-52,w*.86,(toe-heel)/2*.64,3,(toe+heel)/2-54),(a-4,w*.78,w*1.02,3,-26),(a+high,w*.94,w*1.1,2,-24)],10,0,7,.8,'Boot')
    loft(sole,[(a-135,w*1.07,(toe-heel)/2*1.03,3,(toe+heel)/2-19),(a-114,w*1.09,(toe-heel)/2*1.05,3,(toe+heel)/2-19)],10,0,7,.8,'Sole')
    with fine():
        for j in range(3): block(sole,3,a-46+j*30,toe-88-j*31,w*1.15,8,12,0,0,'Lace')

def trousers(m,side,thigh=80,shin=56,fold=3):
    on('upperleg',side)
    loft(m,[(60,thigh*.86,thigh*1.06,-16,-2),(-30,thigh,thigh*1.16,-5,0),(-210,thigh*.88,thigh,1,2),(-390,thigh*.74,thigh*.86,5,8),(-478,thigh*.72,thigh*.82,7,9)],11,fold,5,name='Thigh')
    on('lowerleg',side)
    loft(m,[(44,shin*.9,shin*1.04,0,4),(-30,shin*1.06,shin*1.18,0,2),(-150,shin*1.02,shin*1.2,0,-10),(-300,shin*.94,shin*1.06,1,-16),(-372,shin*1.06,shin*1.16,2,-20),(-398,shin*.9,shin*1,2,-22)],10,fold,5,name='Shin')

def knee_pad(m,side,r=60):
    on('lowerleg',side)
    shell(m,[(-86,r*.86,r*1.16,0,8),(-14,r*1.12,r*1.44,0,8),(46,r*1.02,r*1.3,0,6),(74,r*.6,r*.94,0,2)],-1.1,1.1,6,12,name='Knee pad')

# --- Arms ---------------------------------------------------------------------------------------------------------
def sleeves(m,side,r=52,cuff=None,rolled=None,fold=3):
    """Sleeves down to the wrist, or `rolled`: the paint of a bare forearm."""
    on_arm('upperarm',side)
    loft(m,[(58,r*.72,r*.82,-14,0),(26,r*1.02,r*1.1,-2,0),(-80,r*1.04,r*1.12,0,0),(-220,r*.9,r*.98,0,0),(-352,r*.86,r*.94,0,0)],9,fold,5,name='Sleeve')
    if rolled: loft(m,[(-262,r*1.04,r*1.12,0,0),(-352,r*1.08,r*1.16,0,0)],9,2,4,name='Rolled cuff')
    on_arm('lowerarm',side)
    if rolled: loft(rolled,[(24,r*.68,r*.76,0,0),(-90,r*.76,r*.84,0,0),(-300,r*.5,r*.56,0,0)],9,name='Forearm')
    else:
        loft(m,[(30,r*.84,r*.9,0,0),(-110,r*.92,r*.98,0,0),(-262,r*.74,r*.8,0,0),(-286,r*.8,r*.86,0,0)],9,fold,5,name='Forearm')
        loft(cuff or m,[(-268,r*.86,r*.92,0,0),(-304,r*.84,r*.9,0,0)],9,name='Cuff')

def hands(m,side,glove=False):
    """A half closed hand round whatever lies at the end of the arm."""
    on_arm('lowerarm',side)
    if glove: loft(m,[(-236,46,50,0,0),(-300,38,42,0,0)],9,name='Glove')
    block(m,0,-332,0,34,78,72,10,0,'Palm')
    for j in range(4):
        z=(j-1.5)*19
        ribbon(m,[(10,-364,z),(2,-404,z+2),(-26,-420,z+2),(-42,-396,z+2)],[17,16,15,12],17,(0,0,1),'Finger')
    ribbon(m,[(-8,-316,38),(-24,-352,48),(-40,-378,36)],[19,18,13],17,(0,0,1),'Thumb')

# --- Torso --------------------------------------------------------------------------------------------------------
def torso(m,wide=1,belly=0,fold=3):
    on('hips')
    loft(m,[(1000,122*wide,98,0,0),(1080,140*wide,106+belly*.6,0,belly*.3),(1190,122*wide,94+belly,0,belly*.5)],13,fold)
    on('spine')
    loft(m,[(1160,120*wide,92+belly,0,belly*.5),(1300,124*wide,94+belly*.9,0,belly*.45),(1450,146*wide,104+belly*.4,0,belly*.2)],13,fold)
    on('chest')
    loft(m,[(1410,142*wide,104+belly*.4,0,belly*.2),(1540,176*wide,118,0,-4),(1660,186*wide,112,0,-12),(1728,150*wide,88,0,-16),(1772,84*wide,68,0,-12)],15,fold)

def shoulders(m,wide=1.,high=0):
    """Cloth from the neck over the joint of the arm: closes the gap to the sleeve."""
    on('chest')
    with core():
        for s in (-1,1): ribbon(m,[(s*52,1806+high,-20),(s*124,1782+high,-14),(s*206*wide,1734,-6),(s*250*wide,1650,0)],[104,150,150,116],62,(0,0,1),'Shoulder')

def skirt(m,hem,flare,front=0,depth=1.,n=16,fold=9,waist=136,name='Skirt',split=None):
    """A coat below the belt. `front` leaves it open ahead by that angle."""
    on('hips')
    k=lambda t:(1150-(1150-hem)*t,waist+flare*t,(104+flare*.86*t)*depth,0,-6*t)
    rows=[k(0),k(.34),k(.7),k(1)]
    if not front: loft(m,rows,n,fold,7,name=name)
    else: shell(m,rows,front,2*pi-front,n,12,True,name)

def belt(m,y=1150,wide=1,belly=0,buckle=nickel,h=38):
    on('hips')
    loft(m,[(y-h/2,136*wide,106+belly,0,belly*.4),(y+h/2,132*wide,102+belly,0,belly*.4)],14,name='Belt')
    if buckle: block(buckle,0,y,110+belly*1.4,54,h+10,16,4,0,'Buckle')

def pocket(m,x,y,z,w=72,h=78,d=34,turn=0,flap=None):
    global frame
    before=frame
    frame=frame@Matrix.Translation((x,y,z))@Matrix.Rotation(turn,4,'Y')
    block(m,0,0,0,w,h,d,7,0,'Pocket')
    block(flap or m,0,h*.32,d*.3,w*1.06,h*.36,d*.6,4,0,'Flap')
    frame=before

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

# --- Heads --------------------------------------------------------------------------------------------------------
def head(skin,shade,wide=1.,jaw=1.,nose=1.,gaunt=0,lids=socket):
    """A bare head with a face. Hair, caps and glasses come on top."""
    on('head')
    with core(): loft(skin,[(1700,82,74,0,-14),(1790,66,66,0,-10),(1890,63,68,0,-8)],9,name='Neck')
    loft(skin,[(1853,30*jaw,34,0,58),(1870,50*jaw,58,0,42),(1905,66*jaw,82,0,24),(1950,(77-gaunt)*wide,99,0,9),(1998,88*wide,110,0,-2),(2042,85*wide,108,0,-5),(2090,90*wide,117,0,-10),(2130,80*wide,104,0,-16),(2158,55*wide,72,0,-20),(2171,22,30,0,-22)],16,name='Skull')
    ribbon(skin,[(0,2066,100),(0,2030,112),(0,1996,133*nose),(0,1984,136*nose),(0,1970,108)],[17,17,26,32,24],20,(1,0,0),'Nose')
    ribbon(shade,[(-66,2062,82),(-34,2071,108),(0,2064,112),(34,2071,108),(66,2062,82)],[15,17,13,17,15],17,(0,1,0),'Brow')
    for s in (-1,1):
        block(lids,s*36,2041,98,37,15,14,0,s*.06,'Eye')
        ribbon(skin,[(s*80,2020,40),(s*66,1994,80),(s*44,1974,97)],[20,26,12],16,(0,1,0),'Cheekbone')
        loft(skin,[(1976,8,14,s*89*wide,-14),(2004,13,24,s*93*wide,-16),(2036,12,26,s*95*wide,-20),(2052,7,14,s*93*wide,-20)],6,name='Ear')
    block(shade,0,1926,101,46,8,14,2,0,'Mouth')
    with fine(): block(skin,0,1912,100,34,10,14,3,0,'Lip')

def cap_of(m,rows,lo=-pi,hi=pi,n=14,t=10,name='Hair'):
    shell(m,rows,lo,hi,n,t,True,name)

def glasses(m,r=31,y=2036,z=113,lens=glass):
    for s in (-1,1):
        lathe(m,(s*38,y,z-6),(s*.12,-.05,1),[(0,r),(12,r+3),(18,r-4)],10,'Rim')
        lathe(lens,(s*38,y,z-2),(s*.12,-.05,1),[(6,r-6),(17,r-7)],9,'Lens')
        ribbon(m,[(s*(38+r-4),y+6,z-4),(s*96,y+10,40),(s*98,y+2,-22)],[12,10,9],7,(0,1,0),'Temple')
    block(m,0,y+4,z+3,20,9,9,0,0,'Bridge')

def headset(m,pad,mic=1):
    """Two cans on a band; `mic` is the side of the boom, 0 for none."""
    cable(m,[(-104,2030,-14),(-100,2130,-18),(-54,2194,-22),(0,2208,-22),(54,2194,-22),(100,2130,-18),(104,2030,-14)],11,5)
    for s in (-1,1):
        lathe(pad,(s*92,2016,-16),(s,0,0),[(0,42),(16,48),(24,46)],11,'Ear pad')
        lathe(m,(s*112,2016,-16),(s,0,0),[(0,44),(18,40),(26,24)],11,'Can')
    if mic:
        cable(m,[(mic*122,2004,0),(mic*112,1950,70),(mic*62,1922,124),(mic*22,1920,132)],6,4)
        lathe(pad,(mic*30,1920,130),(-mic,0,.1),[(0,8),(10,15),(26,15),(34,8)],7,'Microphone')

def publish_people(recipes):
    """Writes person-<id>.json for each recipe, or only for the ids after `--`."""
    import sys
    only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for key in only or recipes:
        recipes[key](key)
        arms={('left' if s>0 else 'right'):[[p.x*s,p.y,p.z] for p in pts] for s,pts in body['arms'].items()}
        made=cast((key,False),LIMIT)
        (cache/f'person-{key}.json').write_text(json.dumps(dict(pieces=made['pieces'],arms=arms,dyed=sorted(dyed)),separators=(',',':')))
