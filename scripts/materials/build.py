"""Builds materials from their fields: grey, roughness, normal, cavity and wear, 1024 px, lossless WebP.

  python3 -B scripts/materials/build.py <material> <folder> [--seed 1] [--photo picture.png]
"""
import argparse
import json
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent))
import tiles as t
import growth,metals
import woven

RECIPES=dict(forged=metals.forged,brushed=metals.brushed,painted=metals.painted,oxide=metals.oxide,ceramic=growth.ceramic,bone=growth.bone,
             slag=growth.slag,sinew=growth.sinew,rubber=woven.rubber,cloth=woven.cloth)
# Colours of the game for the pictures of look.py: base, second or metal of a Zone. The maps themselves hold no colour.
HUE=dict(forged='50555b',brushed='9aa3ab',painted='50555b',ceramic='dad9de',bone='c2c4c5',rubber='2b3036',cloth='44525e',oxide='55443b',slag='332c2a',sinew='4a5157')
SEED=dict(painted=4,cloth=2)  # chosen by eye among several, 1 for the others

def write(made,out,name,note):
    out=Path(out); out.mkdir(parents=True,exist_ok=True)
    h=t.np.broadcast_to(made['h'],(t.N,t.N)); full=lambda a: t.down(t.np.broadcast_to(a,(t.N,t.N)))
    t.save(out/'grey.webp',t.grey(made['grey'])); t.save(out/'roughness.webp',t.np.clip(full(made['rough']),.05,1))
    t.save(out/'normal.webp',t.normals(h,made['tile'])*.5+.5); t.save(out/'cavity.webp',full(made['cavity'])); t.save(out/'wear.webp',full(made['wear']))
    relief=float(t.np.percentile(h,99.5)-t.np.percentile(h,.5))*1000
    info=dict(tool='scripts/materials/build.py',tileMetres=made['tile'],reliefMillimetres=round(relief,3),
              metal=made['metal'],showHue=HUE[name],normalY='up',
              mapColorSpaces=dict(grey='linear',roughness='linear',normal='linear',cavity='linear',wear='linear'),**note)
    (out/'made.json').write_text(json.dumps(info,indent=2)+'\n'); return info

if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('name',choices=sorted(RECIPES)); p.add_argument('out'); p.add_argument('--seed',type=int); p.add_argument('--photo'); p.add_argument('--record')
    a=p.parse_args(); a.seed=SEED.get(a.name,1) if a.seed is None else a.seed; photo=t.read(a.photo) if a.photo else None
    note=dict(seed=a.seed,photo=a.photo and Path(a.photo).name)
    if a.record: note.update(json.loads(Path(a.record).read_text()))
    print(write(RECIPES[a.name](a.seed,photo),a.out,a.name,note))
