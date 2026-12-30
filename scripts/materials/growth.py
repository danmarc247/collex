"""Fields of the grown materials: sinew, bone, slag, ceramic. Loaded by build.py like metals.py."""
from tiles import *
from metals import TILE

def bundles(seed,width,x):
    """Which upright bundle a place belongs to: its number, its width and the way across it, -1 to 1."""
    border=np.concatenate([[0],np.cumsum(width)])/np.sum(width); x=x%1
    k=np.clip(np.searchsorted(border,x,side='right')-1,0,len(width)-1); w=(border[1:]-border[:-1])[k]
    return k,w,(x-border[:-1][k])/w*2-1

def cord(seed,x,width,fibre,count):
    """Twisted tendon: height in tile widths, crest of its strands 0 to 1, how deep in the gap between two cords."""
    r=rng(seed); k,w,t=bundles(seed,width,x); round_=np.sqrt(np.clip(1-t*t,0,1)); arc=np.arcsin(np.clip(t,-1,1))/np.pi
    turn=r.random(len(width))[k]; way=np.where(r.random(len(width))>.5,1,-1)[k]
    phase=arc*np.maximum(3,np.round(w*count))+way*np.round(1+turn*2)*Y+turn*9+fibre
    s=np.abs((phase%1)*2-1); rope=np.sqrt(np.clip(1-s*s*.95,0,1))
    return round_*w*.5,rope,1-step(0,.42,round_),((np.floor(phase)*7.31+k*3.17)%1)

def spine(at_x,lift,seed,count,reach):
    """A chain of vertebrae from top to bottom with a pair of ribs each. Returns height, mask, engraved lines, crest."""
    r=rng(seed); dx=(X-at_x+.5)%1-.5; y=(Y+lift)*count; k=np.floor(y).astype(int)%count
    top=np.full((N,N),-1.); lines=np.zeros((N,N)); crest=np.zeros((N,N)); u=np.abs(dx)/reach
    sizes=.88+.24*r.random((2,count)); drop=.10*r.random((2,count)); side=(dx>0).astype(int)
    for shift in (-1,0,1):  # ribs hang down into the next segment
        i=(k+shift)%count; size=sizes[side,i]; v=(y-np.floor(y)-.5-shift)/count
        path=.030*(u/size)**.8+.085*(u/size)**2.4+drop[side,i]*.12*u; half=.0135*np.clip(1-(u/size)**2.2,0,1)**.75*(1-.35*np.exp(-((u-.17)/.07)**2)); q=(v-path)/np.maximum(half,1e-6)
        body=(np.abs(q)<1)&(u<size)
        z=np.where(body,.010+.026*np.sin(np.pi*np.clip(.30+.62*u/size,0,1))*ease(np.clip((1-np.abs(q))*1.9,0,1))**.55*(1-.55*(u/size)**3),-1)
        cut=np.exp(-((np.abs(v-path)-half*.45)/.0009)**2)*(u>.24)*(u<size*.80); take=body&(z>top)
        top=np.where(take,z,top); lines=np.where(take,cut,lines); crest=np.where(take,1-np.abs(q),crest)
    for shift in (-1,0,1):  # the vertebra: a waisted drum with two collars and a keel
        i=(k+shift)%count; v=(y-np.floor(y)-.5-shift); wide=.040*(1-.30*np.exp(-(v/.16)**2)+.10*np.exp(-((np.abs(v)-.30)/.08)**2)); t=dx/wide
        body=(np.abs(t)<1)&(np.abs(v)<.46); collar=step(.20,.235,np.abs(v))*(1-step(.40,.44,np.abs(v)))
        z=np.where(body,.016+.030*np.sqrt(np.clip(1-t*t,0,1))*(1-step(.36,.46,np.abs(v)))**.5+.005*collar+.011*np.clip(1-np.abs(t)/.30,0,1)*(1-collar),-1)
        cut=np.maximum(np.exp(-((np.abs(v)-.31)/.014)**2),np.exp(-((np.abs(t)-.36)/.035)**2)*(np.abs(v)<.17)); take=body&(z>top)
        top=np.where(take,z,top); lines=np.where(take,cut,lines); crest=np.where(take,np.sqrt(np.clip(1-t*t,0,1)),crest)
    return top,top>0,lines,crest

def sinew(seed,photo=None):
    # Bed: tendons of uneven thickness, tight and twisted, thick ones above thin ones.
    sway=noise(seed+1,1,4,1.2,stretch=1.6)*.006; fibre=noise(seed+3,60,1000,.15,stretch=11.); fine=noise(seed+4,250,1000,.1,stretch=6.); slack=noise(seed+2,2,16,.9,stretch=3.)*.16
    low,rope0,gap0,tone0=cord(seed+30,X+sway*1.4,[1,.7,1.2,.6,.9,1.3,.8,1,.65,1.1,.75,1.2,.9,.6,1.1,.8,1,1.2,.7,.9],fibre*.04+slack,70); high=-.022+low*.9+(rope0-.7)*.0036; rope,gap,tone=rope0,gap0,tone0
    r=rng(seed+31)
    for k,(cx,wide,lean) in enumerate(((.09,.050,1),(.155,.040,-1),(.36,.046,1),(.44,.058,-1),(.60,.048,-1),(.665,.036,1),(.86,.055,1),(.93,.040,-1))):
        path=cx+.026*lean*np.sin(2*np.pi*(Y+r.random()))+.007*np.sin(4*np.pi*(Y+r.random()))+sway; w=wide*(1+.18*np.sin(2*np.pi*(2*Y+r.random())))
        t=((X-path+.5)%1-.5)/(w/2); round_=np.sqrt(np.clip(1-t*t,0,1)); phase=np.arcsin(np.clip(t,-1,1))/np.pi*5+(1 if k%2 else -1)*(2+k%3)*Y+slack+fibre*.04
        s=np.abs((phase%1)*2-1); strand=np.sqrt(np.clip(1-s*s*.95,0,1)); z=-.010+round_*w*.42+(strand-.7)*.0042*round_+.004*np.sin(2*np.pi*(Y+r.random())); take=(np.abs(t)<1)&(z>high)
        high=np.where(take,z,high); rope=np.where(take,strand,rope); gap=np.where(take,1-step(0,.45,round_),gap); tone=np.where(take,(np.floor(phase)*7.31+k*.37)%1,tone)
    flesh=high+fibre*.00022+fine*.00008
    # Two spines, half a step apart, whose ribs reach between each other over the tendons.
    a,ma,la,ca=spine(.25+sway*.3,0,seed+40,6,.245); b,mb,lb,cb=spine(.75+sway*.3,1/12,seed+41,6,.245)
    top=np.maximum(a,b); lines=np.where(a>b,la,lb); crest=np.where(a>b,ca,cb); bone=step(0,.0010,top-flesh)*(ma|mb)
    near=blur(bone.astype(float),.0075)*(1-bone); under=blur(bone.astype(float),.0022)*(1-bone)
    nick=strokes(seed+6,230,(.01,.07),(.0004,.0011),(.1,1.2),.03); pit=step(.966,.986,rank(noise(seed+7,40,420,.5))); grind=noise(seed+8,30,900,.15,stretch=.08); age=rank(noise(seed+9,4,60,.7))-.5
    z=mix(flesh,top-lines*.0024,bone); h=z*TILE*.62-nick*.00016-pit*.00015*(.3+bone)+grind*.000006*bone
    if photo is not None: h=h+photo*.00018*(1-bone*.75)
    edge=step(.80,1,rank(z-blur(z,.0025)))
    g=mix(.40+.26*(rope-.7)+.045*fibre+.12*(tone-.5)-gap*.20-near*.24,.57+.16*(crest-.5)+.03*grind+.13*age-.30*lines,bone)+nick*.14-pit*.13+edge*bone*.12-under*.10
    if photo is not None: g=g+photo*.045*(1-.5*bone)
    rough=mix(.44-.16*(rope-.7)+.04*fibre+gap*.25,.42-.12*crest-.14*age+.04*grind+lines*.2,bone)+pit*.2+near*.15
    return dict(tile=TILE,h=h,grey=g,rough=rough,cavity=np.clip(gap*.6*(1-bone)+near*.9+under*.4+hollows(h,.003)*.35+lines*.6*bone,0,1),wear=np.clip(bone*edge*(.4+age)+nick*.4,0,1),metal=.2)

def ceramic(seed,photo=None):
    # A hard glaze broken by blows: a few long straight cracks, finer ones between them, shells struck off where they meet.
    def net(k,n,sharp):
        jx,jy=noise(seed+k,n,n*3,.6)*sharp/n,noise(seed+k+1,n,n*3,.6)*sharp/n; tx,ty=noise(seed+k+2,60,500,.7)*.0006,noise(seed+k+3,60,500,.7)*.0006
        edge,name,_,_=cells(seed+k+4,n,jitter=1.,dx=jx+tx,dy=jy+ty); return edge/n,name
    e1,n1=net(0,5,.05); e2,n2=net(10,15,.05); e3,n3=net(20,42,.06)
    stress=rank(noise(seed+30,4,14,.3)-e1*16); w=.0008+.0010*stress
    main=1-step(w*.6,w*1.5,e1); second=(1-step(.0003,.0010,e2))*step(.42,.50,stress+(n2-.5)*.25); hair=(1-step(0,.0006,e3))*step(.74,.82,stress+(n3-.5)*.3)
    crack=np.maximum(np.maximum(main,second*.85),hair*.55)
    # A shell breaks away beside a crack: straight sides, a curved floor with fine steps.
    shell_e,shell,cx,cy=cells(seed+31,30,jitter=1.,dx=noise(seed+32,20,60,.5)*.002,dy=noise(seed+33,20,60,.5)*.002)
    lost=step(.948,.950,rank(-np.minimum(at(e1,cx,cy),at(e2,cx,cy)*2.5)*60+(shell-.5)*1.2+at(stress,cx,cy)*1.2)); inside=step(0,.35,shell_e)
    steps=((shell_e*9+shell*3)%1); body=noise(seed+37,60,900,.3)
    tilt=(n1-.5)*.0011+(n2-.5)*.00020*(second.max()>0); glaze=noise(seed+34,5,50,1.); speck=step(.991,.996,rank(noise(seed+35,60,380,.3))); scuff=strokes(seed+36,520,(.01,.14),(.0004,.0010),(0,np.pi),.04)
    soot=blur(np.maximum(main,second*.7),.0034)+.6*blur(main,.011); use=rank(noise(seed+38,5,60,.6))-.5
    h=tilt+glaze*.000016-crack*.0010-lost*(.00035+.0009*inside)+lost*(steps*.00006+body*.000020)-speck*.00018-scuff*.000024
    if photo is not None: h=h+photo*.000010
    g=.57+.05*(n1-.5)+.018*glaze-.07*use-crack*.46-soot*.34-lost*(.15-.05*steps)+lost*body*.03-speck*.20+scuff*.05
    if photo is not None: g=g+photo*.02
    r=.15+.10*np.clip(use+.3,0,1)+soot*.42+lost*.55+speck*.35+scuff*.22+crack*.3
    return dict(tile=TILE,h=h,grey=g,rough=r,cavity=np.clip(crack+soot*.9+speck*.6+lost*.15,0,1),wear=np.zeros((N,N)),metal=0.)

def bone(seed,photo=None):
    # Smooth shell that grew in layers: fine close lines that part around low swellings, short pores in rows, dry splits.
    knot=noise(seed,3,9,1.); f=X+noise(seed+1,2,9,1.3,stretch=2.8)*.008+blur(knot,.012)*.0025
    def lines(n,k,w): return np.sin(2*np.pi*(f*n+noise(seed+k,3,30,1.,stretch=4.)*w))
    ledge=(f*13+noise(seed+2,3,14,1.,stretch=5.)*.20)%1; layer=step(0,.90,ledge)*(1-step(.93,1.,ledge)); lip=step(.86,.94,ledge)*(1-step(.94,1.,ledge)); edge_on=step(.25,.65,rank(noise(seed+6,4,16,.4,stretch=2.)))
    mid,fine=lines(52,3,.30),lines(140,4,.4); own=noise(seed+5,60,900,.2,stretch=18.)
    pores=strokes(seed+7,3600,(.003,.013),(.0005,.0013),(np.pi/2-.16,np.pi/2+.16)); pores=pores*step(.45,.8,rank(noise(seed+8,8,30,.4)-ledge*1.4))
    split=strokes(seed+9,26,(.08,.40),(.0007,.0017),(np.pi/2-.08,np.pi/2+.08),.02); hair=strokes(seed+10,170,(.02,.14),(.0004,.0008),(np.pi/2-.22,np.pi/2+.22),.04)
    rub=strokes(seed+11,420,(.01,.12),(.0004,.0010),(-.3,.5),.05); age=rank(noise(seed+13,6,60,.7,stretch=2.)+own*.2)-.5
    chip_e,chip,cx,cy=cells(seed+12,60,jitter=1.); chip=step(.994,.995,rank(at(blur(split,.004),cx,cy)*30+(chip-.5)*.9+at(noise(seed+14,5,20,.4),cx,cy)*.3))
    h=knot*.00030+layer*.00034*edge_on+mid*.000020+fine*.000006+own*.000005-pores*.00028-split*.0010-hair*.00012-chip*.00034-rub*.000018
    if photo is not None: h=h+photo*.000028
    under=(1-step(0,.10,ledge))*edge_on
    g=.53+.030*mid+.016*fine+.022*own+lip*.07*edge_on-under*.20-pores*.26-split*.36-hair*.18-chip*.08-blur(split,.004)*.3+rub*.06+.11*age
    if photo is not None: g=g+photo*.035
    r=.24-.12*age+under*.22+pores*.25+split*.3+chip*.36+.02*own+rub*.14-lip*.05
    return dict(tile=TILE,h=h,grey=g,rough=r,cavity=np.clip(under*.7+pores*.7+split+hair*.4+chip*.3+blur(split,.004)*2-age*.25,0,1),wear=np.zeros((N,N)),metal=0.)

def slag(seed,photo=None):
    # A crust that froze while it moved: tilted slabs, glassy ropes between them, burst bubbles, cinder in the gaps.
    jx,jy=noise(seed,3,60,.9)*.020,noise(seed+1,3,60,.9)*.020
    e1,n1,cx,cy=cells(seed+2,7,dx=jx,dy=jy); e2,n2,_,_=cells(seed+3,21,dx=jx*.8,dy=jy*.8); r=rng(seed+4)
    ax,ay=np.sin(n1*77),np.cos(n1*131); ux,uy=(X+jx-cx+.5)%1-.5,(Y+jy-cy+.5)%1-.5
    slab=n1*.0036+(ax*ux+ay*uy)*.034; gap=1-step(.02,.11,e1); crack=(1-step(.015,.06,e2))*step(.35,.7,rank(noise(seed+5,3,12)+n1))
    flow=np.sin(2*np.pi*((ax*uy-ay*ux)*46+noise(seed+6,3,30,.9)*.55)); ropes=step(.45,.55,n1)*(1-gap); molten=ropes*np.abs(flow)**.6
    hole=np.maximum(dishes(seed+7,150,(.006,.024)),.5*dishes(seed+8,1500,(.002,.008))); lip=blur(step(.02,.08,hole),.0016)*(1-step(.02,.08,hole)); open_=step(.03,.12,hole)*(1-ropes*.7)
    cinder=ridges(seed+9,18,420,.7); grit=noise(seed+10,80,900,.2); rubble,_,_,_=cells(seed+11,90,shape='point')
    h=slab-gap*.0050+molten*.0010+(cinder-.5)*.00055*(1-ropes*.8)-hole*.0052*(1-ropes*.7)+lip*.0006-crack*.0011+gap*(1-rubble)*.0014+grit*.000030
    if photo is not None: h=h+photo*.00022*(1-ropes*.6)
    edge=step(.84,1,rank(h-blur(h,.003)))
    g=.50+(n1-.5)*.13+(cinder-.5)*.16+.03*grit-gap*.22-crack*.20-open_*.24+edge*.20+lip*.10-ropes*.05
    if photo is not None: g=g+photo*.055
    rough=mix(.86-(cinder-.5)*.1,.30+.03*grit,ropes*(.5+.5*np.abs(flow)))+gap*.1-edge*.1
    return dict(tile=TILE,h=h,grey=g,rough=rough,cavity=np.clip(gap*.8+crack*.6+open_*.8+hollows(h,.004)*.35,0,1),wear=np.clip(edge*.25,0,1),metal=.25)
