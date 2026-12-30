"""Fields of the soft materials: rubber and cable, cloth. Loaded by build.py like metals.py."""
from tiles import *
from metals import TILE

def rubber(seed,photo=None):
    # Hoses and cables side by side, each kind with its own exact pattern, all closed after one tile.
    kinds=['hose','braid','pair','hose','wire','wire','band','braid','hose','pair','wire']; width=np.array([1.7,1.0,1.15,1.35,.42,.42,1.5,.8,1.9,.9,.42])
    border=np.concatenate([[0],np.cumsum(width)])/width.sum(); x=(X+noise(seed,1,3,1.4,stretch=1.2)*.0022)%1
    k=np.clip(np.searchsorted(border,x,side='right')-1,0,len(kinds)-1); w=(border[1:]-border[:-1])[k]; t=(x-border[k])/w*2-1; round_=np.sqrt(np.clip(1-t*t,0,1)); arc=np.arcsin(np.clip(t,-1,1))/np.pi
    h=round_*w*.42; tone=np.zeros((N,N)); groove=np.zeros((N,N)); gloss=np.full((N,N),.5); crest=np.zeros((N,N)); is_=lambda q: np.array([a==q for a in kinds])[k]
    # Corrugated hose: flat crests, narrow deep grooves, a bow from the curve of the hose.
    rings=np.round(.21/w*12); rings=np.array([22,0,0,27,0,0,0,0,18,0,0])[k]; y=(Y*rings+arc*.10+k*.31)%1; c=step(.06,.16,y)*(1-step(.66,.78,y)); hose=is_('hose')
    h=h+np.where(hose,(c-1)*.0125*np.minimum(1,round_*1.8),0); groove=np.where(hose,1-c,groove); crest=np.where(hose,c,crest)
    # Braid: two sets of flat bundles over and under each other.
    turns=np.array([0,20,0,0,0,0,0,24,0,0,0])[k]; a,b=arc*4+Y*turns,arc*4-Y*turns; over=((np.floor(a)+np.floor(b))%2)==0; p=np.where(over,a,b)%1; q=np.where(over,b,a)%1
    strip=np.sqrt(np.clip(1-(p*2-1)**2,0,1))*(.45+.55*np.sin(np.pi*q)); thread=np.abs(((p*5)%1)*2-1); braid=is_('braid')
    h=h+np.where(braid,strip*.0052*round_-thread*.0009*round_,0); groove=np.where(braid,1-step(.05,.55,strip),groove); crest=np.where(braid,strip,crest); tone=np.where(braid,.05*(over-.5)+.05*(thread-.5),tone)
    # Twisted pair of insulated wires, plain wires, and a flat band cable with ridges.
    pair=is_('pair'); s=np.abs(((arc*2+Y*np.array([0,0,9,0,0,0,0,0,0,11,0])[k])%1)*2-1); twist=np.sqrt(np.clip(1-s*s,0,1)); h=h+np.where(pair,(twist-1)*.020*round_,0); groove=np.where(pair,1-step(0,.4,twist),groove); crest=np.where(pair,twist,crest)
    band=is_('band'); s=np.abs(((t*.5+.5)*7%1)*2-1); wave=np.sqrt(np.clip(1-s*s*.96,0,1)); h=np.where(band,.0105*wave+.006,h); groove=np.where(band,1-step(0,.45,wave),groove); crest=np.where(band,wave,crest)
    # Steel clips hold them down at uneven places.
    clip=np.zeros((N,N)); slot=np.zeros((N,N)); r=rng(seed+3)
    for j,cy in ((0,.22),(3,.71),(6,.40),(6,.92),(8,.58)):
        d=(Y-cy+.5)%1-.5; body=(k==j)*(1-step(.0125,.0140,np.abs(d))); clip=np.maximum(clip,body); slot=np.maximum(slot,(k==j)*np.exp(-((np.abs(d)-.0085)/.0010)**2)); slot=np.maximum(slot,(k==j)*(1-step(.0050,.0058,np.hypot((x-(border[j]+border[j+1])/2),d)))*.8)
    h=np.where(clip>.5,np.maximum(h,round_**.7*w*.42+.007)-slot*.0016,h)
    gap=1-step(0,.40,np.where(band,1,round_)); gap=np.where(band,(1-step(.86,.99,1-np.abs(t)+.86))*1.,gap)
    cut=strokes(seed+4,150,(.008,.05),(.0005,.0016),(-.5,.7),.04); skin=noise(seed+5,60,900,.25); dust=rank(noise(seed+6,3,50,.7))-.5; perish=step(.62,.9,rank(noise(seed+7,4,20)))*np.clip(1-np.abs(noise(seed+8,60,300,.4))*3.5,0,1)
    z=h*TILE*.62+skin*.000012-cut*.00028-perish*.00006*(1-clip)
    if photo is not None: z=z+photo*.00005*(1-clip)
    g=.47+tone+.10*(crest-.5)+.10*dust+.02*skin-gap*.22*(1-clip)-groove*.13*(1-clip)+cut*.12-perish*.06; g=mix(g,.68+.03*skin-slot*.32+.08*dust,clip)
    if photo is not None: g=g+photo*.035
    rough=mix(.58+.18*dust-.10*crest+groove*.2+cut*.1+.03*skin,.36+.1*dust+slot*.3,clip)
    return dict(tile=TILE,h=z,grey=g,rough=rough,cavity=np.clip(gap*.8*(1-clip)+groove*.6*(1-clip)+slot*.6+np.clip(dust,0,1)*.2,0,1),wear=np.clip(clip*(1-slot)*.9,0,1),metal=0.)

def cloth(seed,photo=None):
    # Plain weave of thick thread. Fire took single threads first, then patches; what is left at the rim is stiff.
    n=64; sx,sy=noise(seed,2,20,1.)*.0032,noise(seed+1,2,20,1.)*.0032
    def weave(k,n,x,y):
        u,v=x*n,y*n; i,j=np.floor(u).astype(int)%n,np.floor(v).astype(int)%n; a,b=(u%1)*2-1,(v%1)*2-1; up=((i+j)%2)==0; r=rng(seed+k); fat=.80+.30*r.random((2,n)); shade=r.random((2,n))
        # warp runs down the picture, weft across; each goes over the other in turn
        wp=np.sqrt(np.clip(1-(a/fat[0,i])**2,0,1)); wf=np.sqrt(np.clip(1-(b/fat[1,j])**2,0,1)); lift=np.cos(np.pi*b/2); lift2=np.cos(np.pi*a/2)
        zp=wp*(.55+np.where(up,.75,-.55)*lift); zf=wf*(.55+np.where(up,-.55,.75)*lift2)
        ply=np.where(zp>zf,np.sin(2*np.pi*(a*1.1+v*1.0)),np.sin(2*np.pi*(b*1.1+u*1.0))); return zp,zf,ply,np.where(zp>zf,shade[0,i],shade[1,j]),i,j
    zp,zf,ply,own,i,j=weave(2,n,X+sx+.5/n,Y+sy+.5/n)
    burn=noise(seed+3,6,90,.35,stretch=1.6); heat=rank(burn); r=rng(seed+4)
    if photo is not None: heat=rank(burn+level(blur(photo,.004))*.35)
    # Loose thread ends: a thread is missing from the place where the fire reached it.
    miss_p=step(.990,.993,heat+(r.random(n)[i]-.5)*.05+noise(seed+5,30,300,.4)*.004); miss_f=step(.990,.993,heat+(r.random(n)[j]-.5)*.05+noise(seed+6,30,300,.4)*.004)
    zp,zf=zp*(1-miss_p),zf*(1-miss_f); top=np.maximum(zp,zf); hole=miss_p*miss_f
    qp,qf,ply2,own2,_,_=weave(7,46,X*1+Y*0+sy,Y+sx); under=np.maximum(qp,qf)-2.6; z=np.where(top>.04,top,np.maximum(under,-2.6)); deep=step(.3,1.2,-z)
    char=(.55*step(.25,1.,heat+(own-.5)*.3)+.22*step(.90,.99,heat))*(1-hole)
    # Use marks single threads: each fades and darkens along its own way, warp and weft apart.
    down_,over_=noise(seed+20,20,200,.3,stretch=9.),noise(seed+21,20,200,.3,stretch=9.).T; thread=np.where(zp>zf,at(down_,(np.floor((X+sx)*n+.5))/n,Y),at(over_,X,(np.floor((Y+sy)*n+.5))/n)); rub=step(1.1,2.2,thread); rim=np.exp(-((heat-.972)/.012)**2)*(1-hole); fuzz=strokes(seed+8,2600,(.006,.030),(.0004,.0007),(0,np.pi),.25)
    fold=blur(strokes(seed+9,16,(.25,.80),(.006,.014),(.9,2.6),.10),.0025); wave=noise(seed+10,2,8,1.2); dirt=rank(noise(seed+11,3,50,.7))-.5; fibre=noise(seed+12,120,1000,.1)
    h=z*.00085+ply*.00013*(top>.04)+fold*.0030+wave*.0007+rim*.0005+fuzz*.00016+fibre*.000020
    if photo is not None: h=h+photo*.00006
    g=.52+.07*(z.clip(-1,1.3)-.6)+.05*ply+.26*(own-.5)+.060*thread+rub*.10+.12*dirt+fold*.16-blur(fold,.006)*.16+fuzz*.10+.02*fibre-char*.30-rim*.10-deep*.30
    if photo is not None: g=g+photo*.04
    rough=.90+.05*dirt-char*.12-rim*.14-fold*.05+.02*fibre
    return dict(tile=TILE,h=h,grey=g,rough=rough,cavity=np.clip(deep*.9+(1-step(.1,.75,np.maximum(zp,zf)))*.5+char*.35-fold*.3,0,1),wear=np.zeros((N,N)),metal=0.)
