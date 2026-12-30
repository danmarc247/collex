"""Seamless fields for the material library (assets-src/materials). Every function works on a torus: whatever leaves
the picture on one side comes back on the other, so nothing built from them has a seam. Arrays are N x N, rows run
down, lengths are parts of one tile (0 to 1) unless a name says otherwise.
"""
import os
import subprocess
import numpy as np
import OpenImageIO as oiio

FULL=2048
N=1024 if os.environ.get("DRAFT") else FULL  # working size; the masters are averaged down to half of it
Y,X=np.meshgrid((np.arange(N)+.5)/N,(np.arange(N)+.5)/N,indexing='ij')
FY,FX=np.meshgrid(np.fft.fftfreq(N,1/N),np.fft.rfftfreq(N,1/N),indexing='ij')

def ease(x): x=np.clip(x,0,1); return x*x*(3-2*x)
def step(a,b,x): return ease((x-a)/(b-a))
def mix(a,b,t): return a+(b-a)*t
def rng(seed): return np.random.default_rng(seed)
def filtered(a,response): return np.fft.irfft2(np.fft.rfft2(a)*response,s=(N,N))
def blur(a,sigma,sy=None):
    """Gaussian, sigma as part of the tile; sy for another reach down the picture."""
    sy=sigma if sy is None else sy
    return filtered(a,np.exp(-2*np.pi**2*((FX*sigma)**2+(FY*sy)**2)))
def level(a):
    """Mean 0, spread 1."""
    return (a-a.mean())/max(a.std(),1e-12)
def rank(a):
    """Every value replaced by its place in the order, 0 to 1: a threshold then is an exact share of the area."""
    flat=a.ravel(); lo,hi=flat.min(),flat.max()
    count,edges=np.histogram(flat,4096,(lo,hi)); total=np.concatenate([[0],np.cumsum(count)])/flat.size
    return np.interp(a,edges,total)

def noise(seed,low,high,fall=1.,stretch=1.):
    """Random waves between `low` and `high` per tile, weaker with frequency^fall. stretch>1: long down the picture."""
    f=np.hypot(FX,FY*stretch)
    band=np.where((f>=low)&(f<=high),1/np.maximum(f,1)**(fall+1),0)
    # Drawn for the full size and cut down for a draft, so that a draft shows the same pattern.
    pick=np.ix_(np.r_[0:N//2,FULL-N//2:FULL],np.r_[0:N//2+1])
    phase=rng(seed).random((FULL,FULL//2+1))[pick]*2*np.pi; size=rng(seed+1).rayleigh(1,(FULL,FULL//2+1))[pick]
    return level(np.fft.irfft2(band*size*np.exp(1j*phase),s=(N,N)))
def ridges(seed,low,high,fall=1.): return 1-np.abs(noise(seed,low,high,fall))

def at(a,x,y):
    """Value of a at any place, smooth between pixels."""
    x,y=x*N-.5,y*N-.5
    i,j=np.floor(x).astype(np.int64),np.floor(y).astype(np.int64); f,g=x-i,y-j
    i0,j0,i1,j1=i%N,j%N,(i+1)%N,(j+1)%N
    return (a[j0,i0]*(1-f)+a[j0,i1]*f)*(1-g)+(a[j1,i0]*(1-f)+a[j1,i1]*f)*g
def warp(a,dx,dy): return at(a,X+dx,Y+dy)

def cells(seed,nx,ny=None,jitter=.9,dx=0,dy=0,shape='edge'):
    """Irregular cells. Returns the distance to the border (part of a cell), a number per cell, and x, y of its point."""
    ny=nx if ny is None else ny
    r=rng(seed); m=(1-jitter)/2
    px,py,pid=[m+jitter*r.random((ny,nx)) for _ in range(2)]+[r.random((ny,nx))]
    x,y=((X+dx)*nx).astype(np.float32),((Y+dy)*ny).astype(np.float32)
    px,py,pid=[q.astype(np.float32) for q in (px,py,pid)]
    i,j=np.floor(x).astype(np.int32),np.floor(y).astype(np.int32); f,g=x-i,y-j; i%=nx; j%=ny
    one,two=np.full(X.shape,99.,np.float32),np.full(X.shape,99.,np.float32); best=np.zeros(X.shape,np.int8)
    ring=[(a,b) for a in range(-2,3) for b in range(-2,3) if abs(a)+abs(b)<4]
    for k,(a,b) in enumerate(ring):
        u,v=(i+a)%nx,(j+b)%ny; d=(a+px[v,u]-f)**2+(b+py[v,u]-g)**2; near=d<one
        np.minimum(two,np.where(near,one,d),out=two); np.minimum(one,d,out=one); best[near]=k
    one,two=np.sqrt(one),np.sqrt(two); a,b=np.array(ring).T[:,best]; u,v=(i+a)%nx,(j+b)%ny; name=pid[v,u]
    cx,cy=(x-f+a+px[v,u])/nx,(y-g+b+py[v,u])/ny
    return (two-one)*.5 if shape=='edge' else one,name,cx,cy

def far(mask):
    """Distance from every pixel to the mask (part of the tile), by jumping floods."""
    big=1e9
    sx=np.where(mask,np.arange(N)[None,:],-big).astype(np.float64); sy=np.where(mask,np.arange(N)[:,None],-big).astype(np.float64)
    gx,gy=np.arange(N)[None,:],np.arange(N)[:,None]
    def dist(x,y):
        ax,ay=np.abs(x-gx),np.abs(y-gy)
        ax=np.where(ax<N,np.minimum(ax,N-ax),big); ay=np.where(ay<N,np.minimum(ay,N-ay),big)
        return ax*ax+ay*ay
    best=dist(sx,sy); jump=N//2
    while jump:
        for a in (-jump,0,jump):
            for b in (-jump,0,jump):
                if a==b==0: continue
                x,y=np.roll(sx,(a,b),(0,1)),np.roll(sy,(a,b),(0,1)); d=dist(x,y); near=d<best
                sx,sy,best=np.where(near,x,sx),np.where(near,y,sy),np.where(near,d,best)
        jump//=2
    return np.sqrt(best)/N

def strokes(seed,count,length,width,angle=(0,np.pi),bend=0.,depth=(.3,1.)):
    """Scratches with pointed ends, 0 to 1, the deepest wins. length and width are (from, to), angle 0 runs to the right."""
    r=rng(seed); out=np.zeros((N,N),np.float32)
    for _ in range(count):
        l=mix(*length,r.random()**2); w=mix(*width,r.random()**2); a=mix(*angle,r.random()); d=mix(*depth,r.random())
        cx,cy=r.random(2); curve=r.normal()*bend; c,s=np.cos(a),np.sin(a)
        rx=int((abs(c)*l/2+abs(s)*(w+abs(curve)*l)+2/N)*N)+1; ry=int((abs(s)*l/2+abs(c)*(w+abs(curve)*l)+2/N)*N)+1
        i=np.arange(int(cx*N)-rx,int(cx*N)+rx+1); j=np.arange(int(cy*N)-ry,int(cy*N)+ry+1)
        gx,gy=np.meshgrid(i/N-cx,j/N-cy)
        u=(gx*c+gy*s)/(l/2); v=-gx*s+gy*c-curve*l*(u*u-.33)
        reach=np.clip(1-u*u,0,1)**.5; wide=np.maximum(w*reach,.6/N)
        cut=np.clip(1-np.abs(v)/wide,0,1)*np.minimum(reach*1.6,1)*d
        spot=np.ix_(j%N,i%N); out[spot]=np.maximum(out[spot],cut)
    return out.astype(np.float64)

def dishes(seed,count,radius,depth=(.4,1.)):
    """Round hollows with a sharp rim where they meet: 0 at the surface, up to 1 at the bottom."""
    r=rng(seed); out=np.zeros((N,N),np.float32)
    for _ in range(count):
        q=mix(*radius,r.random()**2.2); d=mix(*depth,r.random())*q/radius[1]; cx,cy=r.random(2); squash=mix(.65,1,r.random()); a=r.random()*np.pi
        k=int(q*N/squash)+2; i=np.arange(int(cx*N)-k,int(cx*N)+k+1); j=np.arange(int(cy*N)-k,int(cy*N)+k+1)
        gx,gy=np.meshgrid(i/N-cx,j/N-cy); u=gx*np.cos(a)+gy*np.sin(a); v=(gy*np.cos(a)-gx*np.sin(a))/squash
        cut=np.clip(1-(u*u+v*v)/(q*q),0,1)*d; spot=np.ix_(j%N,i%N); out[spot]=np.maximum(out[spot],cut)
    return out.astype(np.float64)

def read(path,flat=.06):
    """A picture of a surface as a seamless grey field, mean 0 and spread 1, without its light and its broad stains."""
    px=oiio.ImageBuf(str(path)).get_pixels(oiio.FLOAT); g=px[...,:3]@[.2126,.7152,.0722] if px.shape[2]>2 else px[...,0]
    g=np.log(np.clip(g,.004,1))
    if g.shape!=(N,N):
        k=np.linspace(0,1,N,endpoint=False)+.5/N
        def line(a,n):
            p=np.clip(k*n-.5,0,n-1.001); i=np.floor(p).astype(int); f=(p-i)[:,None]
            return a[i]*(1-f)+a[i+1]*f
        g=line(line(g,g.shape[0]).T,g.shape[1]).T
    g=g-blur(g,flat); g=g/np.sqrt(blur(g*g,flat*2)+1e-6)
    return level(np.clip(g,-3.5,3.5))

def hollows(h,reach):
    """How deep a place lies below its surroundings at several sizes, 0 to 1."""
    total=0
    for k in (1,3,9): d=blur(h,reach*k)-h; total=total+np.clip(d/(np.abs(d).mean()*3+1e-12),0,1)
    return total/3
def down(a): return a.reshape(N//2,2,N//2,2,*a.shape[2:]).mean((1,3))
def normals(h,tile):
    """OpenGL normals (green points up the picture) of a height in metres."""
    k=N/tile/2
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k
    # Steeper than 65 degrees is cut: a baked map cannot show it, and it would only sparkle.
    s=np.hypot(gx,gy); f=np.minimum(1,2.1/np.maximum(s,1e-9)); gx,gy=gx*f,gy*f
    n=np.stack([-gx,gy,np.ones_like(h)],-1); n=down(n/np.linalg.norm(n,axis=-1,keepdims=True))
    n[...,:2]-=n[...,:2].mean((0,1))
    return n/np.linalg.norm(n,axis=-1,keepdims=True)
def grey(a,low=.1,high=.95,flat=.10):
    """Albedo factor around 0.5 without broad patches, so that a repeat does not show."""
    a=down(np.broadcast_to(a,(N,N)))
    big=np.repeat(np.repeat(a,2,0),2,1); a=a-.8*(down(blur(big,flat))-a.mean())
    for _ in range(4): a=np.clip(a*(.5/a.mean()),low,high)
    return a
def save(path,a):
    a=np.clip(a,0,1); a=np.repeat(a[...,None],3,2) if a.ndim==2 else a
    px=np.round(a*255).astype(np.uint8); buf=oiio.ImageBuf(oiio.ImageSpec(px.shape[1],px.shape[0],3,oiio.UINT8))
    buf.set_pixels(oiio.ROI(),px)
    # OpenImageIO halves the colour resolution even in lossless WebP, which bends normals: ImageMagick writes the file.
    png=f'{path}.png'
    if not buf.write(png): raise RuntimeError(buf.geterror())
    subprocess.run(['magick',png,'-define','webp:lossless=true','-define','webp:exact=true','-define','webp:method=5',str(path)],check=True); os.remove(png)
