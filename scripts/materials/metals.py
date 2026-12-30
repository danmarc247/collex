"""Fields of the metal materials: forged, brushed, painted, oxide. Loaded by build.py; `photo` is a seamless picture of
a surface from tiles.read, or None for the pure pattern. Heights in metres."""
from tiles import *

TILE=.3  # metres, the same for every material: figure_bake.py lays them all at this size

def forged(seed,photo=None):
    # The press and its rollers: long, shallow, upright marks and a few flat dents. Never a hammered pattern.
    x=noise(seed+1,2,9)*.006; y=noise(seed+2,2,9)*.006
    roll=noise(seed,5,60,.9,stretch=7.); slab=noise(seed+16,2,9)
    blows=blur(level(roll*.55+slab*.8+warp(dishes(seed+5,46,(.012,.035)),x,y)*.9),.0008)
    grain=noise(seed+3,60,900,.35); fine=noise(seed+4,14,300,.9); soot=rank(noise(seed+15,3,30,.7))-.5
    # Black fire scale covers it and has come off in torn, sharp plates, first on the ridges.
    jx,jy=noise(seed+7,8,160,.8)*.004,noise(seed+8,8,160,.8)*.004
    edge,plate,cx,cy=cells(seed+6,38,dx=jx,dy=jy)
    field=level(-blows)*.60+noise(seed+9,6,34,.4)
    if photo is not None: field=field+level(blur(photo,.0025))*.5
    lost=rank(field*.35+at(field,cx,cy)*.8+(plate-.5)*1.5+noise(seed+13,60,500,.5)*.10)
    bare=step(.905,.912,lost); thin=step(.74,.75,lost)*(1-bare); scale=1-bare
    crack=(1-step(.0,.055,edge))*scale*step(.52,.85,rank(noise(seed+10,3,14)+field*.5))
    file=np.maximum(strokes(seed+11,3400,(.02,.14),(.0004,.0010),(1.18,1.42),.02),.7*strokes(seed+14,900,(.02,.09),(.0004,.0009),(-.5,-.2),.02))
    nick=strokes(seed+12,60,(.02,.16),(.0005,.0014),(0,np.pi),.05)
    ridge=step(.80,1,rank(blur(blows,.006)-blur(blows,.0018)))*step(.35,.8,rank(fine+grain*.5))
    h=-blows*.00036+scale*.00013+(scale-thin)*.00012-crack*.00026-file*(.00005*bare+.000015)-nick*.00013+(grain*.000009+fine*.000022)*(.4+scale)
    if photo is not None: h=h+photo*.00005*(.35+scale)
    g=mix(.42+.05*fine+.025*grain+.10*soot-.07*thin,.60+.05*grain+.14*file,bare)+ridge*.10-crack*.20+nick*.20+file*.035*scale
    if photo is not None: g=g+photo*.05
    r=mix(.60+.06*fine-.10*soot+.10*thin,.40+.04*grain-.06*file,bare)-nick*.2+crack*.15-ridge*.14
    return dict(tile=TILE,h=h,grey=g,rough=r,cavity=np.clip(hollows(h,.003)*.7+crack*.6+thin*.2,0,1),wear=np.clip(bare*(.75+.25*file)+ridge*.45+nick*.8,0,1),metal=1.)

def brushed(seed,photo=None):
    # Thousands of fine cuts, all upright, in bands of different strength; then a life of knocks across them.
    lay=noise(seed,60,1000,.05,stretch=60.); mid=noise(seed+1,20,260,.3,stretch=26.); band=noise(seed+2,3,30,.5,stretch=9.)
    cut=strokes(seed+3,2600,(.05,.55),(.0004,.0012),(np.pi/2-.012,np.pi/2+.012)); deep=strokes(seed+4,40,(.10,.70),(.0009,.0026),(np.pi/2-.03,np.pi/2+.03),.004)
    across=strokes(seed+5,240,(.015,.20),(.0004,.0014),(-.55,.75),.05); gouge=strokes(seed+6,13,(.03,.13),(.0018,.0045),(-.4,1.),.05)
    dent=dishes(seed+7,26,(.006,.022),(.2,.7)); pit=step(.988,.996,rank(noise(seed+8,60,420,.4)+noise(seed+9,6,20)*.35))
    # Oxidised film: dull islands with a tide line, rubbed away along the brushing.
    film=rank(noise(seed+10,6,90,.6,stretch=5.)+lay*.18+mid*.40); dull=step(.45,1.,film); tide=np.exp(-((film-.86)/.03)**2)*step(-.2,1.,mid)
    h=lay*.000012+mid*.000010-cut*.000035-deep*.00012-across*.00007-gouge*.00035-dent*.0007-pit*.00016+blur(gouge,.003)*.0003
    if photo is not None: h=h+photo*.000016
    g=.52+.030*lay+.030*mid+.025*band+cut*.06-dull*.15-tide*.05-pit*.24+across*.20+gouge*.18-deep*.16
    if photo is not None: g=g+photo*.03
    r=.32+.03*lay+.03*mid+dull*.20+tide*.06+pit*.3-across*.05+gouge*.06+cut*.04
    return dict(tile=TILE,h=h,grey=g,rough=r,cavity=np.clip(pit*.9+tide*.45+deep*.6+dull*.18+hollows(h,.004)*.35,0,1),wear=np.clip(across*.7+gouge+cut*.15*(1-dull),0,1),metal=1.)

def oxide(seed,photo=None):
    # Scale in thin sheets, eaten away sheet by sheet; clustered pits go down into the metal.
    broad=noise(seed,6,40,.5); jx,jy=noise(seed+1,10,300,.8)*.006,noise(seed+2,10,300,.8)*.006
    if photo is not None: broad=level(broad+level(blur(photo,.003))*.6)
    _,n1,cx,cy=cells(seed+3,34,dx=jx,dy=jy); _,n2,dx,dy=cells(seed+4,78,dx=jx,dy=jy)
    eaten=rank(broad*.5+at(broad,cx,cy)*.6+(n1-.5)*1.3+at(broad,dx,dy)*.3+(n2-.5)*.9+noise(seed+5,40,600,.4)*.10)
    sheets=[step(c,c+.010,eaten) for c in (.22,.44,.66,.925)]; depth=sum(sheets)
    cluster=rank(noise(seed+6,5,18,.3)); pits=np.zeros((N,N))
    for k,(count,size) in enumerate(((110,(.010,.030)),(700,(.004,.013)),(4200,(.0015,.005)))):
        pits=np.maximum(pits,dishes(seed+10+k,count,size)*(1.,.55,.28)[k]*step(.30,.62,cluster+(n2-.5)*.25))
    wall=step(.02,.10,pits); crumb=noise(seed+7,90,900,.15); lump=noise(seed+8,30,260,.6); blister=dishes(seed+9,90,(.006,.017))*(1-sheets[1])
    h=-depth*.00034-pits*.0022+blister*.00055+crumb*.000022*(.5+depth*.25)+lump*.000045
    if photo is not None: h=h+photo*.00007
    edge=step(.90,1,rank(h-blur(h,.0016))); foot=blur(np.minimum(depth,4),.0022)-depth
    g=.62-.105*depth+.07*lump+.035*crumb-wall*.16-pits*.20+edge*.20+np.clip(foot,-.6,0)*.18+sheets[3]*.36*(1-wall)
    if photo is not None: g=g+photo*.06
    r=.80-.05*lump+.05*crumb+wall*.08-sheets[3]*.22*(1-wall)-edge*.12
    return dict(tile=TILE,h=h,grey=g,rough=r,cavity=np.clip(pits*1.3+wall*.35+hollows(h,.003)*.45,0,1),wear=np.clip(sheets[3]*(1-wall)*.55+edge*.5,0,1),metal=.45)

def painted(seed,photo=None):
    # Paint breaks along straight splinters: the decision falls per splinter, at three sizes that gather in the same places.
    broad=noise(seed+1,4,9,.2)+noise(seed+2,9,44,.7)*.8
    if photo is not None: broad=level(broad+level(blur(photo,.004))*.7)
    def splinters(k,n,jag,own):
        edge,name,cx,cy=cells(seed+k,n,jitter=1.,dx=noise(seed+k+1,n,n*5,.7)*jag/n,dy=noise(seed+k+2,n,n*5,.7)*jag/n)
        return at(broad,cx,cy)+(name-.5)*own
    big,mid,small=splinters(10,30,.06,1.5),splinters(20,72,.08,1.9),splinters(30,170,.10,2.7)
    gone=rank(np.maximum(np.maximum(big,mid*.97-.12),small*.92-.5)+noise(seed+4,60,700,.4)*.05)
    knock=strokes(seed+40,34,(.06,.42),(.0020,.0062),(-.5,.5),.05); torn=noise(seed+41,40,300,.4)*.18
    bare=np.maximum(step(.922,.927,gone),step(.50,.58,knock+torn*step(.05,.2,knock)))
    primer=np.maximum(np.maximum(step(.835,.840,gone),step(.22,.28,knock+torn*step(.05,.2,knock))),bare)
    near=far(primer>.5); rim=(1-step(0,.0036,near))*(1-primer)
    scuff=strokes(seed+42,1100,(.01,.10),(.0004,.0011),(-.4,.6),.04)
    crack_e,_,_,_=cells(seed+50,15,dx=noise(seed+51,6,120,.7)*.007,dy=noise(seed+52,6,120,.7)*.007)
    crack=(1-step(.0,.016,crack_e))*(1-primer)*step(.55,.8,rank(broad+noise(seed+53,3,20)*.5))
    skin=noise(seed+60,70,260,.2); dust=rank(noise(seed+61,4,90,.7)+broad*.5)-.5; run=noise(seed+64,8,200,.7,stretch=7.); grind=noise(seed+62,20,1000,.1,stretch=.04); pit=step(.95,.98,rank(noise(seed+63,60,400,.4)))
    h=(1-primer)*.00055+(1-bare)*.00016+rim*.00014-crack*.00035+skin*.000008*(1-primer)-scuff*.00006+(grind*.000007-pit*.00008)*bare
    if photo is not None: h=h+photo*.000030
    g=mix(mix(.47+.17*dust+.030*run+scuff*.13-crack*.30+skin*.006,.30+.03*skin,primer),.62+.06*grind-.16*pit,bare)
    soot=blur(np.maximum(primer,crack),.0035)*(1-primer); g=g-soot*.22+rim*.05
    if photo is not None: g=g+photo*.045
    r=mix(mix(.55+.24*dust-.03*run+scuff*.08+soot*.2,.82,primer),.36+.06*grind+.2*pit,bare)
    return dict(tile=TILE,h=h,grey=g,rough=r,cavity=np.clip(hollows(h,.002)*.5+crack*.7+soot*.5+(primer-bare)*.35+np.clip(-dust,0,1)*.4*(1-primer),0,1),wear=np.clip(bare*(1-pit*.7)+scuff*.12*(1-primer),0,1),metal=0.)
