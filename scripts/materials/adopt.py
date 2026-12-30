"""Brings the maps of another route (Material Maker, AssetForge texture-pbr, Laigter) into the layout of the library, so
that candidates can be judged side by side and enter the test like a master.

  python3 -B scripts/materials/adopt.py <material> <out folder> colour.png [normal=..] [rough=..] [height=..]
"""
import sys
from pathlib import Path
import build
from look import load
import tiles as t
np=t.np

def big(path):
    """One channel at the working size; three for a normal map."""
    a=load(path); n=a.shape[0]
    if n!=a.shape[1]: raise SystemExit(f'{path} is not square')
    f=t.N//n if t.N>=n else 0
    return np.repeat(np.repeat(a,f,0),f,1) if f else a.reshape(t.N,n//t.N,t.N,n//t.N,3).mean((1,3))
def main(name,out,colour,*more):
    maps=dict(m.split('=',1) for m in more); relief=.0012 if name not in ('sinew','rubber','slag') else .006
    g=big(colour)@[.2126,.7152,.0722]; h=big(maps['height'])[...,0] if 'height' in maps else g
    rough=big(maps['rough'])[...,0] if 'rough' in maps else np.full_like(g,.55)
    made=dict(tile=.3,h=(h-h.mean())*relief,grey=g,rough=rough,cavity=t.hollows(h,.003),wear=np.zeros_like(g),metal=dict(forged=1.,brushed=1.,oxide=.45,slag=.25,sinew=.2).get(name,0.))
    build.write(made,out,name,dict(seed=0,photo=None))
    if 'normal' in maps:
        n=t.down(big(maps['normal']))*2-1; n[...,:2]-=n[...,:2].mean((0,1)); t.save(Path(out)/'normal.webp',n/np.linalg.norm(n,axis=-1,keepdims=True)*.5+.5)
if __name__=='__main__': main(*sys.argv[1:])
