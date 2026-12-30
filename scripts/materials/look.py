"""Pictures of materials for judging them: a lit ball and a lit flat tile at close range, both again as small as in the
game, and the tile laid 3 x 3. Plain arithmetic, no graphics card: metal-roughness shading under four soft lamps.

  python3 -B scripts/materials/look.py out.png "caption=folder[:hex][:metal]" ...
"""
import sys
import subprocess
import json
from pathlib import Path
import numpy as np
import OpenImageIO as oiio

LAMPS=[  # direction, sharpness, colour: a sodium key, a cool rim, a dim fill, a strip overhead
    ((-.55,.62,.62),18,(6.4,5.2,3.9)),((.9,.25,-.28),26,(3.2,4.6,5.6)),((.5,-.3,.8),3,(.30,.34,.40)),((.15,.97,.25),60,(7,7.2,7.6))]
LAMPS=[(np.array(d)/np.linalg.norm(d),s,np.array(c)) for d,s,c in LAMPS]
def load(path):
    px=oiio.ImageBuf(str(path)).get_pixels(oiio.FLOAT)
    if px.size==0: raise SystemExit(f'cannot read {path}')
    return px[...,:3]
def linear(h): c=np.array([int(h[i:i+2],16)/255 for i in (0,2,4)]); return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def show(c): c=np.clip(c,0,None); c=c*(1+c/9)/(1+c); return np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
def fetch(a,u,v):
    n=a.shape[0]; x,y=(u%1)*n-.5,(v%1)*n-.5; i,j=np.floor(x).astype(int),np.floor(y).astype(int); f,g=(x-i)[...,None],(y-j)[...,None]
    return (a[j%n,i%n]*(1-f)+a[j%n,(i+1)%n]*f)*(1-g)+(a[(j+1)%n,i%n]*(1-f)+a[(j+1)%n,(i+1)%n]*f)*g
def shade(n,albedo,rough,cavity,metal):
    view=np.array([0,0,1.]); nv=np.clip(n[...,2],.02,1)[...,None]
    r=2*nv*n-view; a=np.clip(rough,.045,1)[...,:1]**2; f0=.04*(1-metal)+albedo*metal
    fres=f0+(np.maximum(1-rough[...,:1],f0)-f0)*(1-nv)**5; lobe=2/np.maximum(a*a,1e-4)/(4*nv)
    out=0
    for d,s,c in LAMPS:
        wide=s*lobe/(s+lobe); spec=np.exp(wide*((r@d)[...,None]-1))*(wide/s)
        diff=np.clip((n@d)[...,None]*.92+.08,0,1)*2/s**.5*.55
        gate=np.clip((n@d)[...,None]*1.6+.6,0,1)
        out=out+c*(spec*fres*gate+diff*albedo*(1-metal)/1.6)
    dark=(1-.75*cavity[...,:1])
    return (out+.035*albedo+.02*f0)*dark
def pictures(folder,hue,bare,metal,tile,size=400):
    g,ro,n,c,w=[load(Path(folder)/f'{m}.webp') for m in ('grey','roughness','normal','cavity','wear')]
    n=n*2-1; k=2*size
    base=linear(hue)*(1-w)+linear(bare)*w; metal=np.maximum(metal,w[...,:1])
    def lit(u,v,frame):
        t=fetch(n,u,v); t/=np.linalg.norm(t,axis=-1,keepdims=True); right,up,out=frame
        m=t[...,:1]*right+t[...,1:2]*up+t[...,2:]*out
        return shade(m/np.linalg.norm(m,axis=-1,keepdims=True),np.clip(2*fetch(base,u,v)*fetch(g,u,v),0,1),fetch(ro,u,v),fetch(c,u,v),fetch(metal,u,v))
    y,x=np.meshgrid(1-(np.arange(k)+.5)/k*2,(np.arange(k)+.5)/k*2-1,indexing='ij'); x,y=x*1.04,y*1.04
    d=np.clip(1-x*x-y*y,0,1); z=d**.5; out=np.stack([x,y,z],-1); lat=np.arcsin(np.clip(y,-1,1)); lon=np.arctan2(x,np.maximum(z,1e-4))
    right=np.stack([np.cos(lon),0*lon,-np.sin(lon)],-1); up=np.cross(out,right); R=.15/tile  # a ball of 30 cm, as large as a torso
    ball=lit(.5+lon*R,.5-lat*R,(right,up,out))*np.clip((1-(x*x+y*y)**.5)*k/2,0,1)[...,None]
    tilt=np.array([-.16,.42,.9]); tilt/=np.linalg.norm(tilt); s=np.array([.985,0,.175]); q=np.cross(tilt,s)
    flat=lambda reach: lit((x/1.04+1)/2*reach,(1-y/1.04)/2*reach,(s,q,tilt))
    box=lambda a,m: a.reshape(a.shape[0]//m,m,a.shape[1]//m,m,3).mean((1,3))
    small=np.zeros((size,size//2,3)); half=size//2
    for row,pic in enumerate((ball,flat(.3/tile))):
        t=box(pic,20)  # 46 px: a torso seen by the camera of the game
        t=np.repeat(np.repeat(t,3,0),3,1); o=(half-t.shape[0])//2; small[row*half+o:row*half+o+t.shape[0],(size//2-t.shape[1])//2:][:,:t.shape[1]]=t
    return np.concatenate([show(box(ball,2)),show(box(flat(.3/tile),2)),show(box(flat(3),2)),show(small)],1)
def main(out,items):
    rows=[]
    for k,item in enumerate(items):
        caption,rest=item.split('=',1); folder,*more=rest.split(':'); info=json.loads((Path(folder)/'made.json').read_text())
        hue=more[0] if more else info['showHue']; metal=float(more[1]) if len(more)>1 else info['metal']
        px=pictures(folder,hue,'8b9096',metal,info['tileMetres']); row=f'{out}.{k}.png'; b=oiio.ImageBuf(oiio.ImageSpec(px.shape[1],px.shape[0],3,oiio.UINT8))
        b.set_pixels(oiio.ROI(),(np.clip(px,0,1)*255).astype(np.uint8)); b.write(row); rows.append((row,caption))
    args=[]
    for row,caption in rows: args+=['(',row,'-gravity','NorthWest','-fill','white','-undercolor','#000000c0','-pointsize','20','-annotate','+8+6',f' {caption} ',')']
    subprocess.run(['magick',*args,'-append',out],check=True)
    for row,_ in rows: Path(row).unlink()
if __name__=='__main__': main(sys.argv[1],sys.argv[2:])
