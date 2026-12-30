"""The detailed version of a body, as relief on its surface. Loaded by figure_bake.py.

A panel is one smooth side of a piece. Its material and its size decide what is worked into it: seams, screws, slots,
plates, windings, folds, cracks. All lengths in metres. A recipe fills p.h (relief), p.wear (bare material),
p.dirt and p.mark (stencil), one value per texel. The maps hold no colour: the game takes that from the piece and
the palette of the Zone.
"""
import math
import numpy as np

def ease(x): x=np.clip(x,0,1); return x*x*(3-2*x)
def step(a,b,x): return ease((x-a)/(b-a))

LATTICE=np.random.default_rng(7).random(1<<16)
def lattice(i,j,k): return LATTICE[(i*73856093^j*19349663^k*83492791)&0xffff]
def noise(p,scale,seed=0):
    """Smooth noise in space, 0 to 1, so that it runs on across the border of a chart."""
    q=p*scale+seed*17.31
    i=np.floor(q).astype(np.int64); f=ease(q-i)
    out=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1):
                w=(f[:,0] if a else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if c else 1-f[:,2])
                out=out+w*lattice(i[:,0]+a,i[:,1]+b,i[:,2]+c)
    return out
def rough(p,scale,seed=0,turns=3):
    total=0
    for k in range(turns): total=total+noise(p,scale*2**k,seed+k)*.5**k
    return total/(2-.5**(turns-1))
def flat(u,v,su,sv): return np.stack([u*su,v*sv,np.zeros_like(u)],1)

def cells(u,v,size,rng,warp=None):
    """Distance to the nearest border of irregular cells in the plane, in metres, and a number per cell."""
    x,y=u/size,v/size
    if warp is not None: x,y=x+warp[0],y+warp[1]
    i,j=np.floor(x).astype(np.int64),np.floor(y).astype(np.int64)
    s=int(rng.integers(1<<12))
    one,two=np.full(len(u),9.),np.full(len(u),9.); name=np.zeros(len(u))
    for a in range(-1,2):
        for b in range(-1,2):
            r=lattice(i+a,j+b,np.full_like(i,s)); q=lattice(i+a,j+b,np.full_like(i,s+99))
            d=np.hypot(i+a+.1+.8*r-x,j+b+.1+.8*q-y)
            near=d<one
            two=np.where(near,one,np.minimum(two,d)); name=np.where(near,r,name); one=np.where(near,d,one)
    return (two-one)*size*.5,name

def to_line(u,v,points):
    """Distance to a chain of points, and how far along it."""
    best=np.full(len(u),9.); along=np.zeros(len(u)); gone=0
    for (a,b),(c,d) in zip(points,points[1:]):
        l=math.hypot(c-a,d-b)
        if l<1e-9: continue
        t=np.clip(((u-a)*(c-a)+(v-b)*(d-b))/(l*l),0,1)
        q=np.hypot(u-a-t*(c-a),v-b-t*(d-b))
        near=q<best
        best=np.where(near,q,best); along=np.where(near,gone+t*l,along); gone+=l
    return best,along

def groove(x,wide,deep): return -deep*(1-ease(np.abs(x)/(wide*.5)))
def dome(x,r,high): return high*np.sqrt(np.clip(1-(x/r)**2,0,1))

class Panel:
    """u, v: metres on the surface, v up. d: distance to the nearest border, out: to the nearest outer edge."""
    def __init__(self,piece,kind,p,u,v,d,out,fall,edges,rng):
        self.piece,self.kind,self.p,self.d,self.out,self.fall,self.edges,self.rng=piece,kind,p,d,out,fall,edges,rng
        self.u,self.v=u-(u.min()+u.max())/2,v-(v.min()+v.max())/2
        self.w,self.t=np.ptp(u),np.ptp(v)
        self.r=float(np.quantile(d,.995)) if len(d) else 0
        for k in ('h','wear','dirt','mark'): setattr(self,k,np.zeros(len(p)))

    def cut(self,x,wide=.007,deep=.0028):
        """A groove where x is 0. Dirt sits in it and its lips are rubbed."""
        self.h+=groove(x,wide,deep)
        self.dirt=np.maximum(self.dirt,.95*(1-ease(np.abs(x)/(wide*.62))))
        lip=np.exp(-((np.abs(x)-wide*.68)/(wide*.2))**2)
        self.wear=np.maximum(self.wear,lip*step(.45,.7,noise(self.p,60,3))*.75)

    def run(self,x,y,wide,long):
        """Dirt that ran down from a spot: x across, y below it."""
        s=np.exp(-(x/(wide*(.5+.5*np.clip(1-y/long,0,1))))**2)*np.clip(1-y/long,0,1)*(y>0)
        self.dirt=np.maximum(self.dirt,s*(.35+.5*noise(self.p,55,5)))

    def spots(self,at,r=.0075,high=.0032,slot=True):
        """Screws: a raised head in a ring, some with a slot, one in nine lost."""
        for q in at:
            x=self.p-q[None]
            near=np.linalg.norm(x,axis=1)
            some=near<r*2.6
            if not some.any(): continue
            m=near[some]
            if self.rng.random()<.11:
                self.h[some]-=.003*(1-step(r*.55,r*.8,m)); self.dirt[some]=np.maximum(self.dirt[some],1-step(r*.6,r*1.3,m)); continue
            c=int(np.argmin(near)); du,dv=self.u-self.u[c],self.v-self.v[c]
            head=dome(m,r,high)
            if slot:
                a=self.rng.random()*3.1416
                head=head-.0022*(np.abs(du[some]*math.cos(a)+dv[some]*math.sin(a))<r*.2)*(m<r*.8)
            self.h[some]+=head-.0016*np.exp(-((m-r*1.28)/(r*.22))**2)
            self.dirt[some]=np.maximum(self.dirt[some],np.exp(-((m-r*1.3)/(r*.34))**2)*.9)
            self.wear[some]=np.maximum(self.wear[some],(m<r*.85)*.62)
            fu,fv=self.fall
            self.run(du*fv-dv*fu,-(du*fu+dv*fv)-r,r*.8,.03+.07*self.rng.random())

    def rim_spots(self,inset,pitch):
        """Places along the border, `inset` away from it and from every other side."""
        found=[]
        for a,b,into in self.edges:
            long=np.linalg.norm(b-a)
            if long<inset*2+.012: continue
            n=max(1,int((long-2*inset)/pitch)+1)
            for k in range(n):
                q=a+(b-a)*((inset+(long-2*inset)*(k/(n-1) if n>1 else .5))/long)+into*inset
                near=np.linalg.norm(self.p-q,axis=1)
                c=int(np.argmin(near))
                if near[c]<.006 and self.d[c]>inset*.78 and all(np.linalg.norm(q-o)>pitch*.55 for o in found): found.append(self.p[c])
        return found

    def worn(self,reach=.010,chips=.5,crisp=False):
        """Outer edges lose their skin: thin where the hand slides, in bites where the edge was hit."""
        n=rough(self.p,26,11); fine=rough(self.p,95,12)
        line=1-step(0,reach*(.25+1.5*np.clip(n-.3,0,1)),self.out+(fine-.5)*reach*.5)
        bite=step(.60,.64 if crisp else .7,fine*.55+n*.45+.24*chips*np.exp(-self.out/.016)-.10)
        self.wear=np.maximum(self.wear,np.maximum(line*.95,bite*chips*1.5).clip(0,1))
        self.h-=.0011*bite*chips

    def scratches(self,count,long=.09,lean=.5):
        for _ in range(int(count)):
            c=self.rng.integers(len(self.u)); a=self.rng.normal(.6,lean); l=long*(.3+self.rng.random())
            du,dv=self.u-self.u[c],self.v-self.v[c]
            x,y=du*math.cos(a)+dv*math.sin(a),-du*math.sin(a)+dv*math.cos(a)+3*du*du
            s=np.clip(1-np.abs(y)/.0018,0,1)*(1-step(l*.3,l*.5,np.abs(x)))
            self.wear=np.maximum(self.wear,s*.7); self.h-=s*.0005

BITS={
 '0':'111101101101111','1':'010110010010111','2':'111001111100111','3':'111001011001111','4':'101101111001001',
 '5':'111100111001111','6':'111100111101111','7':'111001010010010','8':'111101111101111','9':'111101111001111',
 'V':'101101101101010','K':'101110100110101','T':'111010010010010','E':'111100110100111','-':'000000111000000','/':'001001010100100'}
def written(p,text,x,y,high):
    """Stencil letters of 3 by 5 squares."""
    s=high/5
    col=np.floor((p.u-x)/s).astype(int); row=np.floor((y-p.v)/s).astype(int)
    for k,c in enumerate(text):
        inside=(row>=0)&(row<5)&(col>=k*4)&(col<k*4+3)
        bits=np.array([int(b) for b in BITS[c]])
        p.mark[inside]=np.maximum(p.mark[inside],bits[np.clip(row[inside]*3+col[inside]-k*4,0,14)])

def stencils(p):
    if p.r<.034 or p.rng.random()<.25: return
    kind=p.rng.integers(4)
    high=min(.042,p.t*.22)
    if kind==0: written(p,str(p.rng.integers(10))+p.rng.choice(['V','K','T'])+'-'+str(p.rng.integers(10,99)),-high*1.2,p.t*.14,high)
    elif kind==1:
        y=p.v+p.t*.12
        p.mark[(np.abs(y)<high*.5)&(np.abs(p.u)<high*1.5)&(np.mod(p.u+p.v,high*.62)<high*.31)]=1
    elif kind==2:
        written(p,str(p.rng.integers(1,9)),-high*.4,high*.9,high*1.7)
        p.mark[(np.abs(p.v+high*1.05)<.0035)&(np.abs(p.u)<high*1.1)]=1
    else:
        k=np.floor(p.v/.013).astype(int)
        long=np.where(k%5==0,.03,.016)
        p.mark[(np.mod(p.v,.013)<.0045)&(p.d>.018)&(p.d<.018+long)&(p.u>0)]=.9
    p.mark*=(p.d>.012)*step(.28,.46,rough(p.p,34,21))

def seam_across(p):
    """One plate is in truth two: a joint with a jog, one side lies lower."""
    tall=p.t>p.w
    x,y=(p.v,p.u) if tall else (p.u,p.v)
    long,wide=max(p.t,p.w),min(p.t,p.w)
    a=long*p.rng.uniform(-.2,.2); jog=min(.05,long*.16)*p.rng.choice([-1,1]); at=wide*p.rng.uniform(-.18,.18)
    line=np.where(y<at-abs(jog)/2,0,np.where(y>at+abs(jog)/2,1,(y-at)/abs(jog)+.5))*jog+a
    slope=np.where(np.abs(y-at)<abs(jog)/2,.7071,1)
    s=(x-line)*slope
    p.h-=.0022*step(-.003,.003,s)
    p.cut(s,.0075,.0028)
    return s

def slots(p):
    """A vent: slanted slots in a sunk field."""
    c=int(np.argmax(p.d)); u,v=p.u-p.u[c],p.v-p.v[c]
    a,b=min(.034,p.r*.62),min(.050,p.r*.8)
    box=np.maximum(np.abs(u)-a,np.abs(v)-b)
    p.h-=.0018*(1-step(-.004,.001,box)); p.dirt=np.maximum(p.dirt,np.exp(-(box/.004)**2)*.8)
    s=np.mod(v+u*.35,.0165)-.00825
    hole=(1-step(.0024,.0048,np.abs(s)))*(1-step(-.010,-.006,box))
    p.h-=.0055*hole; p.dirt=np.maximum(p.dirt,hole); p.wear=np.maximum(p.wear,np.exp(-((s-.0058)/.0012)**2)*(box<-.008)*.7)

def hatch(p):
    c=int(np.argmax(p.d)); x=np.hypot(p.u-p.u[c],p.v-p.v[c]); r=min(.036,p.r*.66)
    p.cut(x-r,.0075,.003); p.h+=.0014*(1-step(r*.86,r*.92,x)); p.cut(x-r*.52,.006,.002)
    p.spots([p.p[int(np.argmin(np.hypot(p.u-p.u[c]-r*.75*math.cos(k),p.v-p.v[c]-r*.75*math.sin(k))))] for k in (.8,2.9,5.0)],.0052,.002,False)

def plate(p):
    """Armour: a rim, screws along it, joints, vents, hatches, a stencil."""
    p.h+=.0016*(rough(p.p,11,1)-.5)*2+.0004*(rough(p.p,60,2)-.5)
    if p.r>.017:
        inset=min(.021,max(.0095,p.r*.40))
        p.h+=.0016*(1-step(inset-.004,inset+.002,p.d))
        p.cut(p.d-inset,.0072,.0028)
        if p.r>.027: p.spots(p.rim_spots(inset+.0135,.062 if p.r>.05 else .075))
    if p.r>.044:
        kind=p.rng.integers(5)
        if kind in (0,1,4): seam_across(p)
        if kind in (1,2): slots(p)
        if kind==3: hatch(p)
        stencils(p)
    p.worn(.011,.62 if p.kind=='painted' else .4,p.kind=='painted')
    p.scratches(min(9,len(p.u)/9000),.10)

def metal(p):
    """Blades, claws and spines: ground along their length, a fuller, nicks in the edge, rings at the root."""
    p.h+=.0006*(rough(flat(p.u,p.v,150,14),1,4)-.5)
    if .011<p.r and p.t>p.w*1.8:
        mid=np.abs(p.d-p.r*.93)
        body=step(-.5,-.36,p.v/p.t)*(1-step(.2,.44,p.v/p.t))
        s=(p.d-p.r*.62)
        p.h-=.0022*step(0,.003,s)*body; p.dirt=np.maximum(p.dirt,.55*step(-.002,.004,s)*body)
        p.wear=np.maximum(p.wear,np.exp(-(s/.0018)**2)*body*.8)
        for k in (.40,.435): p.cut(p.v-p.t*k*-1,.006,.0022)
    elif p.r>.02:
        p.cut(p.d-p.r*.45,.0065,.0022)
        if p.r>.03: p.spots(p.rim_spots(p.r*.45+.013,.07),.0066,.0026)
    nick=step(.63,.72,rough(p.p,42,6))*np.exp(-p.out/.007)
    p.h-=.0042*nick; p.wear=np.maximum(p.wear,nick)
    p.worn(.012,.25)
    p.dirt=np.maximum(p.dirt,.5*step(.52,.75,rough(p.p,17,8)))
    p.scratches(min(5,len(p.u)/7000),.07,.3)

def winding(p):
    """Hoses are wound, the suit under the plates is made of strands held by bands."""
    if p.piece.thin or p.piece.radius<.026:
        s=np.mod(p.v+p.u*.32,.0135)/.0135
        p.h+=.0030*np.sin(s*math.pi)**.7; p.dirt=np.maximum(p.dirt,.8*(1-step(0,.24,np.minimum(s,1-s))))
        p.wear=np.maximum(p.wear,step(.62,.8,noise(p.p,28,9))*step(.3,.5,np.minimum(s,1-s))*.5)
        return
    bend=.016*np.sin(p.v*11+p.rng.random()*6)+.022*(noise(p.p,8,13)-.5)
    s=np.mod(p.u+bend,.030)/.030
    strand=np.sin(s*math.pi)**.6
    high=np.mod(p.v+.004*np.sin(p.u*40),.118)-.059
    band=1-step(.0105,.0135,np.abs(high))
    p.h+=(.0062*strand+.0010*np.sin((s*3)%1*math.pi))*(1-band)+.0068*band
    p.h-=.0030*np.exp(-((np.abs(high)-.0135)/.0028)**2)
    p.dirt=np.maximum(p.dirt,np.maximum((1-step(0,.26,np.minimum(s,1-s)))*(1-band)*.95,np.exp(-((np.abs(high)-.0145)/.0035)**2)*.9))
    stitch=band*(np.abs(np.abs(high)-.0072)<.0013)*(np.mod(p.u,.011)<.0066)
    p.h-=.0012*stitch; p.wear=np.maximum(p.wear,stitch*.35)

def folds(p):
    """Cloth: folds that hang, a hem with stitches, a burnt border."""
    way=p.u+.05*(noise(p.p,6,14)-.5)*2+p.v*.22
    fold=np.abs(np.mod(way*14+1.5*noise(p.p,5,15),1)-.5)*2
    p.h+=.0075*ease(fold)*(.35+.65*noise(p.p,7,16))+.0016*rough(p.p,38,17)
    p.dirt=np.maximum(p.dirt,.55*(1-step(0,.4,fold)))
    if p.r>.014:
        s=p.d-.0125
        p.h+=.0022*(1-step(-.002,.0015,s)); stitch=(np.abs(s-.0052)<.0014)*(np.mod(p.u+p.v,.012)<.007)
        p.h-=groove(s,.005,.0014)*0+.0014*stitch; p.wear=np.maximum(p.wear,stitch*.5); p.dirt=np.maximum(p.dirt,np.exp(-(s/.0028)**2)*.7)
    p.wear=np.maximum(p.wear,(1-step(0,.006*(.4+1.4*noise(p.p,70,18)),p.d))*.6)

def cracked(p):
    """Glaze and chalk over a dark core: a plate with a fine rim, and cracks that start at the edges."""
    p.h+=.0016*(rough(p.p,9,1)-.5)*2
    if p.r>.02: p.cut(p.d-min(.015,p.r*.36),.0055,.0018)
    if p.r>.03: p.spots(p.rim_spots(min(.015,p.r*.36)+.013,.085),.0066,.0024)
    warp=[(noise(p.p,22,s)-.5)*.7 for s in (31,32)]
    line,name=cells(p.u,p.v,min(.085,max(.03,p.r*1.3)),p.rng,warp)
    here=step(.42,.60,.62*rough(p.p,7,33)+.5*np.exp(-p.d/.03))
    crack=(1-step(.0006,.0030,line))*here
    p.h-=.0034*crack; p.h+=.0016*(name-.5)*here; p.dirt=np.maximum(p.dirt,crack)
    gone=(name>.90)*step(.55,.7,here)*step(.001,.003,line)
    p.h-=.0030*gone; p.wear=np.maximum(p.wear,gone*.9)
    if p.r>.044: stencils(p)
    p.worn(.007,.55,True)

def domed(p):
    """The top of a skull: enamel in long segments that run from the brow to the back of the head."""
    enamel(p,True)

def enamel(p,dome=False):
    """A calm fired shell: one inset line, one joint, few screws. Its wear is scratches, chips along the edges and
    small patches of dark pits. A short crack runs in from an impact on one large shell in four."""
    p.h+=.0009*(rough(p.p,7,1)-.5)*2
    if dome:
        # Meridians from the brow to the back of the skull, no inset line and no stencil.
        for x in (0.,.036,-.036,.071,-.071): p.cut((p.p[:,0]-x*np.sqrt(np.clip(1.05-((p.p[:,2]-.02)/.165)**2,.2,1)))*.9,.0056,.0026)
    else:
        inset=min(.016,p.r*.34)
        if p.r>.016: p.cut(p.d-inset,.0046,.0020)
        if p.r>.034:
            seam_across(p)
            p.spots(p.rim_spots(inset+.015,.12),.0066,.0024)
            if p.rng.random()<.3: slots(p)
            if p.rng.random()<.6: stencils(p)
    if p.r>.034 and p.rng.random()<.25:
        c=int(np.argmin(p.out+.03*p.rng.random(len(p.out)))); u,v=p.u-p.u[c],p.v-p.v[c]
        q=math.atan2(-p.v[c],-p.u[c]); x=y=0.; chain=[(0.,0.)]
        for _ in range(3): q+=p.rng.uniform(-.7,.7); l=p.r*p.rng.uniform(.15,.35); x+=l*math.cos(q); y+=l*math.sin(q); chain.append((x,y))
        d,along=to_line(u,v,chain); wide=.0017*np.clip(1.1-along/max(p.r*1.1,.02),.1,1)
        line=1-step(wide*.45,wide,d); p.h-=.0016*line; p.dirt=np.maximum(p.dirt,line*.8)
        lost=(np.hypot(u,v)+.012*(noise(p.p,70,33)-.5)*2<p.r*.2)*1.
        p.h-=.0020*lost; p.wear=np.maximum(p.wear,lost*.95)
    if p.r>.022:
        for _ in range(1+int(p.rng.integers(2))):
            c=p.rng.integers(len(p.u)); far=np.linalg.norm(p.p-p.p[c],axis=1)/min(.034,p.r*p.rng.uniform(.3,.55))
            pit=step(.60,.70,rough(p.p*[1,.7,1],250,35,2)-.20*far**2+.10)*(far<1.3); p.h-=.0014*pit; p.dirt=np.maximum(p.dirt,pit*.95)
    p.worn(.007,.6,True)
    p.scratches(min(14,len(p.u)/6000),.06,1.1)

def grown(p):
    """Bone: long pores and a hollow along the middle."""
    s=rough(flat(p.u,p.v,120,16),1,41)
    p.h+=.0024*(s-.5)*2+.0022*(rough(p.p,16,42)-.5)*2
    pit=step(.66,.76,rough(flat(p.u,p.v,170,60),1,43)); p.h-=.0024*pit
    p.dirt=np.maximum(p.dirt,np.maximum(pit*.9,.6*step(.55,.3,s))); p.worn(.008,.2)

def crust(p):
    line,name=cells(p.u,p.v,.034,p.rng,[(noise(p.p,30,s)-.5)*.9 for s in (51,52)])
    p.h+=.0052*step(0,.010,line)*(.5+name)+.0022*rough(p.p,60,53); p.dirt=np.maximum(p.dirt,1-step(.001,.006,line)); p.worn(.008,.3)

def eaten(p):
    """Old brass and scale: hammered, pitted, turned rings."""
    pit=step(.56,.72,rough(p.p,48,61)); p.h+=.0020*(rough(p.p,20,62)-.5)*2-.0022*pit
    p.dirt=np.maximum(p.dirt,pit*.8)
    if p.r>.016: p.cut(p.d-p.r*.42,.0065,.0024)
    if p.r>.026: p.spots(p.rim_spots(p.r*.42+.013,.06))
    p.worn(.010,.4)

def strands(p):
    """Tendon: twisted strands."""
    s=np.mod(p.u*1.0+p.v*.30+.006*np.sin(p.v*38),.0115)/.0115
    p.h+=.0036*np.sin(s*math.pi)**.65; p.dirt=np.maximum(p.dirt,.8*(1-step(0,.25,np.minimum(s,1-s))))
    p.wear=np.maximum(p.wear,.4*step(.6,.8,noise(p.p,24,71)))

def midnight(p):
    """Dark street paint over steel: the calm shell of the enamel, but every rim is knocked bare, paint has come off in
    sheets that start at an edge, and soot runs down from the joints."""
    enamel(p)
    p.worn(.015,.95,True)
    sheet=.62*rough(p.p,13,91)+.38*rough(p.p,64,92,2)+.20*np.exp(-p.out/.03)-.10*np.clip(p.d/.05,0,1)
    lost=step(.615,.632,sheet); lip=step(.585,.615,sheet)*(1-lost)
    p.h+=.0006*lip-.0017*lost
    p.wear=np.maximum(p.wear*(1-.3*lost),lost*(.62+.38*noise(p.p,120,93)))
    p.mark*=1-lost
    # Coats of paint: what is left of an older one stands a hair higher, and hammer marks dent the plate.
    coat=step(.52,.54,rough(p.p,21,95)); p.h+=.0007*coat
    p.wear=np.maximum(p.wear,.55*np.exp(-((rough(p.p,21,95)-.53)/.006)**2)*(1-lost))
    p.h-=.0016*step(.62,.80,noise(p.p,31,96))
    fu,fv=p.fall
    across=p.u*fv-p.v*fu
    soot=step(.50,.74,rough(flat(across,p.u*fu+p.v*fv,34,5),1,94))
    p.dirt=np.maximum(p.dirt,np.maximum(soot*.62,lip*.55))
    p.scratches(min(10,len(p.u)/8000),.11,.8)

RECIPE=dict(midnight=midnight,enamel=enamel,domed=domed,painted=plate,forged=plate,brushed=metal,ceramic=cracked,bone=grown,rubber=winding,cloth=folds,oxide=eaten,slag=crust,sinew=strands)

def patina(p,dome=False):
    """Shells that stood in heat and acid for years: the calm shell of the enamel, eaten in three layers with a sharp rim, runs
    of salt below every hollow, and holes that go through to the dark."""
    enamel(p,dome)
    fu,fv=p.fall
    across,down=p.u*fv-p.v*fu,p.u*fu+p.v*fv
    field=.58*rough(p.p,10,101)+.30*rough(p.p,44,102,2)+.16*np.exp(-p.out/.035)+.10*(noise(flat(across,down,46,7),1,103)-.5)
    p.worn(.012,.7,True)
    for level,deep in ((.50,.0010),(.575,.0014),(.645,.0018)):
        gone=step(level,level+.012,field); p.h-=deep*gone
        lip=np.exp(-((field-level+.006)/.007)**2)
        p.wear=np.maximum(p.wear,lip*.72); p.dirt=np.maximum(p.dirt,np.exp(-((field-level-.022)/.012)**2)*.55)
    p.mark*=1-step(.50,.52,field)
    raw=step(.575,.60,field)*(1-step(.70,.72,field))
    p.wear=np.maximum(p.wear,raw*(.35+.4*noise(p.p,130,104)))
    hole=step(.735,.75,field+.05*(noise(p.p,150,105)-.5)); p.h-=.0050*hole; p.dirt=np.maximum(p.dirt,hole)
    p.wear*=1-hole
    salt=step(.55,.78,rough(flat(across,down,58,5),1,106)); p.h+=.0005*salt; p.dirt=np.maximum(p.dirt,.40*salt)

def patina_dome(p): patina(p,True)

def molten(p):
    """Metal that ran and froze: long folds along the way it fell, laps where one run stopped on another, few burst bubbles."""
    fu,fv=p.fall
    across,down=p.u*fv-p.v*fu,p.u*fu+p.v*fv
    warp=.050*(noise(p.p,7,111)-.5)+.014*(noise(p.p,26,120)-.5)
    run=noise(flat(across+warp,down,30,3),1,112); fine=noise(flat(across+warp,down,90,7),1,113)
    ridge=1-np.abs(run-.5)*2
    p.h+=.0100*ridge**2+.0030*fine+.0030*(rough(p.p,14,114)-.5)
    # A lap: the edge of a run that came later, scalloped, with a shadow under it.
    lap=np.mod(down/.115+1.3*noise(flat(across,down,24,3),1,116),1)
    here=step(.45,.55,noise(p.p,9,117))
    p.h+=.0034*lap*here; p.dirt=np.maximum(p.dirt,(1-step(.0,.10,lap))*here*.95)
    p.wear=np.maximum(p.wear,step(.70,.98,lap)*here*step(.40,.62,noise(p.p,33,121))*.55)
    d,size=cells(p.u,p.v,.024,p.rng)
    pop=(size>.88)*step(.0030,.0052,d)*step(.50,.60,noise(p.p,17,118)); p.h-=.0036*pop; p.dirt=np.maximum(p.dirt,pop*.9)
    p.dirt=np.maximum(p.dirt,.70*step(.40,.06,ridge)); p.wear=np.maximum(p.wear,step(.78,.95,ridge)*step(.36,.60,noise(p.p,20,119))*.72)
    p.worn(.010,.35)

def glassy(p):
    """Melt that cooled to glass: broad calm swells that carry a reflection, broken by a few cracks and patches of soot."""
    p.h+=.0060*noise(p.p,8,131)+.0010*noise(p.p,22,132)
    line,name=cells(p.u,p.v,.095,p.rng,[(noise(p.p,18,s)-.5)*.8 for s in (133,134)])
    crack=(1-step(.0005,.0024,line))*step(.54,.64,rough(p.p,7,135)); p.h-=.0024*crack
    soot=step(.60,.70,rough(p.p,9,136)+.10*(noise(p.p,70,137)-.5)); p.h+=.0003*soot
    p.dirt=np.maximum(p.dirt,np.maximum(crack,soot*.85))

RECIPE.update(glassy=glassy,patina=patina,patina_dome=patina_dome,molten=molten)

def polished(p,dome=False):
    """A part that was rubbed smooth: calm, so that a lamp draws one long streak on it. Scratches, dull patches and a chipped
    rim break that streak. Paint it at a roughness near .15 on the brushed layer, whose grain adds or takes about .06."""
    if dome:
        for x in (.022,-.052): p.cut((p.p[:,0]-x*np.sqrt(np.clip(1.05-((p.p[:,2]-.02)/.165)**2,.2,1)))*.9,.0050,.0022)
    elif p.r>.03: p.cut(p.d-min(.014,p.r*.3),.0040,.0014)
    p.worn(.010,.55,True)
    p.scratches(min(34,len(p.u)/2600),.15,.45)
    dull=step(.52,.60,rough(p.p,16,131)); p.dirt=np.maximum(p.dirt,dull*(.34+.36*noise(p.p,85,132)))
    fu,fv=p.fall
    wiped=step(.56,.70,noise(flat(p.u*fv-p.v*fu,p.u*fu+p.v*fv,70,4),1,133)); p.dirt=np.maximum(p.dirt,.30*wiped)
    # One blow took the polish off down to the primer: a flat dent with a bright torn rim.
    if p.r>.03:
        c=int(p.rng.integers(len(p.u))); q=np.hypot(p.u-p.u[c],p.v-p.v[c])/min(.052,p.r*.6)+.9*(rough(p.p,34,134)-.5)
        lost=1-step(.62,.68,q); p.h-=.0012*lost; p.dirt=np.maximum(p.dirt,.62*lost)
        p.wear=np.maximum(p.wear*(1-lost),np.exp(-((q-.70)/.035)**2)*.85)

def polished_dome(p): polished(p,True)

RECIPE.update(polished=polished,polished_dome=polished_dome)

def pane(p):
    """The face of a pane of black glass: nothing on it but a swell too slow to see, so that a lamp crosses it in one streak."""
    p.h+=.0012*noise(p.p,4,141)

def shell_break(p):
    """Broken glass: ripples that run out from the blow, close together and fading, and a rim that is worn pale."""
    c=p.p[int(p.rng.integers(len(p.p)))]+p.rng.normal(0,.02,3)
    q=np.linalg.norm(p.p-c,axis=1)+.006*noise(p.p,24,142)
    p.h+=.0011*np.sin(q*2*np.pi/.021)*(1-.5*np.clip(q/.25,0,1))
    p.wear=np.maximum(p.wear,.72*(1-step(.002,.007,p.d)))

RECIPE.update(pane=pane,shell_break=shell_break)
