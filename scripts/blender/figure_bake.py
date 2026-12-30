"""Unwraps the finished body of a minor enemy, works detail into it and bakes the maps.

    blender -b -t 2 --python-exit-code 1 -P scripts/blender/figure_bake.py -- meridian_enforcer ...

Reads ~/.cache/collex/foundry/figure-<id>.json (from figures.py) and writes next to it
  skin-<id>.json         coordinates, normals and grain of every corner of the full body (not yet of the crowd version)
  skin-<id>_normal.png   red and green: tangent normal (OpenGL), blue: stencil marks
  skin-<id>_mask.png     red: light that arrives, green: worn to the bare material, blue: dirt
scripts/forge-figures.mjs packs both. No map holds a colour.
"""
import hashlib
import json
import math
import os
import pickle
import sys
import time
from pathlib import Path
import bpy
import numpy as np
here=Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
for name in ('figure_unwrap.py','figure_light.py','figure_detail.py'): exec((here/name).read_text())

CACHE=Path(os.environ.get('COLLEX_FOUNDRY',Path.home()/'.cache/collex/foundry'))
MATERIALS=json.loads((here/'figure_materials.json').read_text())
SIZE,FINE=1024,2
RES=SIZE*FINE
MARGIN=.0025
GRAIN=.30  # metres that one tile of the material library covers

GUESSED={}
def kind_of(piece):
    kinds=MATERIALS['paints'].get(piece.paint)
    if not kinds:
        # A paint that is not in the table yet: its name often says it, else its finish.
        name=piece.paint.lower()
        kinds=next((k for word,k in MATERIALS['words'].items() if word in name),None)
        kinds=kinds or (['brushed'] if piece.data['metal']>.7 else ['painted','forged'] if piece.data['metal']>.2 else ['rubber'])
        if piece.paint not in GUESSED: GUESSED[piece.paint]=kinds; print(f'  paint {piece.paint!r} is not in figure_materials.json, taken as {kinds}')
    return kinds[0 if piece.radius>.045 else -1]

def raster(uv):
    """Which triangle lies on each texel, and where in it. Half a texel of overlap closes the borders."""
    owner=np.full((RES,RES),-1,np.int32); bary=np.zeros((RES,RES,3),np.float32); depth=np.full((RES,RES),-9.,np.float32)
    for t,q in enumerate(uv*RES):
        lo=np.maximum(np.floor(q.min(0)-1).astype(int),0); hi=np.minimum(np.ceil(q.max(0)+1).astype(int),RES)
        x,y=np.meshgrid(np.arange(lo[0],hi[0])+.5,np.arange(lo[1],hi[1])+.5)
        m=(q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[1,1]-q[0,1])*(q[2,0]-q[0,0])
        if abs(m)<1e-9: continue
        b=((x-q[0,0])*(q[2,1]-q[0,1])-(y-q[0,1])*(q[2,0]-q[0,0]))/m
        c=((q[1,0]-q[0,0])*(y-q[0,1])-(q[1,1]-q[0,1])*(x-q[0,0]))/m
        w=np.stack([1-b-c,b,c],-1)
        side=np.array([np.linalg.norm(q[2]-q[1]),np.linalg.norm(q[0]-q[2]),np.linalg.norm(q[1]-q[0])])
        gap=(w*abs(m)/np.maximum(side,1e-9)).min(-1)
        view=depth[lo[1]:hi[1],lo[0]:hi[0]]
        some=(gap>-.75)&(np.minimum(gap,.01)>view)
        view[some]=np.minimum(gap,.01)[some]
        owner[lo[1]:hi[1],lo[0]:hi[0]][some]=t
        bary[lo[1]:hi[1],lo[0]:hi[0]][some]=w[some]
    return owner,bary

def frames(p,uv,n):
    """Gradients of u and v on the surface of every triangle."""
    a,b=p[:,1]-p[:,0],p[:,2]-p[:,0]
    da,db=uv[:,1]-uv[:,0],uv[:,2]-uv[:,0]
    flat=np.einsum('ij,ij->i',np.cross(a,b),n)
    flat=np.where(np.abs(flat)<1e-14,1e-14,flat)[:,None]
    first,second=np.cross(b,n)/flat,np.cross(n,a)/flat
    return first*da[:,:1]+second*db[:,:1],first*da[:,1:]+second*db[:,1:]

def filled(image,valid):
    """Colours the empty texels like their surroundings, so that small mip levels stay clean."""
    levels=[(image*valid[...,None],valid.astype(np.float64))]
    while levels[-1][1].shape[0]>1:
        c,w=levels[-1]; n=w.shape[0]//2
        s=w.reshape(n,2,n,2).sum((1,3)); q=c.reshape(n,2,n,2,-1).sum((1,3))
        f=np.minimum(s,1)/np.maximum(s,1e-9)
        levels.append((q*f[...,None],np.minimum(s,1)))
    below=levels[-1][0]/np.maximum(levels[-1][1],1e-9)[...,None]
    for c,w in reversed(levels[:-1]):
        up=np.repeat(np.repeat(below,2,0),2,1)
        below=c+up*(1-w)[...,None]
    return np.where(valid[...,None],image,below)

def picture(path,rgb,plain):
    """Row 0 of `rgb` is the bottom, as Blender stores pictures. The crowd version has no place on the maps: all its
    corners look at the first texel (0, 0 in glTF), so that corner holds `plain`, a surface without relief or wear."""
    rgb=rgb.copy(); rgb[-5:,:5]=plain
    img=bpy.data.images.new(path.name,SIZE,SIZE,alpha=False,float_buffer=False)
    img.colorspace_settings.name='Non-Color'
    out=np.ones((SIZE,SIZE,4),np.float32); out[...,:3]=np.clip(rgb,0,1)
    img.pixels.foreach_set(out.ravel())
    img.filepath_raw=str(path); img.file_format='PNG'; img.save()
    bpy.data.images.remove(img)

def around(value,mask,r):
    """Mean over a square, empty texels left out."""
    def box(a):
        for axis in (0,1):
            c=np.cumsum(np.pad(a,[(r+1,r) if k==axis else (0,0) for k in (0,1)]),axis)
            n=a.shape[axis]
            a=np.take(c,np.arange(n)+2*r+1,axis)-np.take(c,np.arange(n),axis)
        return a
    return box(value*mask)/np.maximum(box(mask.astype(np.float64)),1e-9)

def layout(key,pieces,stamp):
    """Unwrapping is slow; a body that did not change keeps its charts."""
    kept=CACHE/f'charts-{key}.pickle'
    if kept.exists():
        old,charts=pickle.loads(kept.read_bytes())
        if old==stamp:
            for c in charts: c['piece']=pieces[c['piece']]
            return charts
    charts=unwrap(pieces,MARGIN,sky_of(pieces))
    kept.write_bytes(pickle.dumps((stamp,[{**c,'piece':c['piece'].k} for c in charts])))
    return charts

def bake(key):
    began=time.time()
    raw=(CACHE/f'figure-{key}.json').read_bytes()
    body=json.loads(raw)
    pieces=[Piece(k,d) for k,d in enumerate(body['parts']['pieces'])]
    code=(here/'figure_unwrap.py').read_bytes()+(here/'figure_light.py').read_bytes()
    charts=layout(key,pieces,hashlib.sha1(raw+code).hexdigest())
    # Every triangle of every chart in one list.
    uv=np.concatenate([c['uv'] for c in charts]); metric=np.concatenate([c['metric'] for c in charts])
    where=[(i,c['piece'],t) for i,c in enumerate(charts) for t in c['faces']]
    chart=np.array([w[0] for w in where]); size=np.array([c['size'] for c in charts])[chart]
    spot=np.array([p.v[p.f[t]] for _,p,t in where]); face=np.array([p.n[t] for _,p,t in where])
    group=np.zeros(len(where),np.int64); shape=np.zeros((len(where),3,3)); shown=np.zeros((len(where),3,3))
    index={(p.k,int(t)):i for i,(_,p,t) in enumerate(where)}
    sides={}; panels=0
    for p in pieces:
        if p.lamp: continue
        limit=math.radians(100) if p.thin else SMOOTH
        bends={e:p.bend(e) for e in p.edges}
        smooth=grouped(len(p.f),[tuple(p.edges[e]) for e,b in bends.items() if b is not None and abs(b)<limit])
        mine=np.array([chart[index[p.k,t]] for t in range(len(p.f))])
        n=corner_normals(p,smooth); m=corner_normals(p,mine)
        for t in range(len(p.f)):
            i=index[p.k,t]; group[i]=panels+smooth[t]; shape[i]=n[t]; shown[i]=m[t]
        for e,b in bends.items():
            hard=b is not None and abs(b)>=limit
            if not hard and (b is not None or len(p.edges[e])==2): continue
            for t in p.edges[e]:
                other=[x for x in p.edges[e] if x!=t]
                mid=unit(p.n[t]+p.n[other[0]]) if hard else p.n[t]
                a,q=p.v[e[0]],p.v[e[1]]
                into=unit(np.cross(p.n[t],q-a)); into=into if (p.v[p.f[t]].mean(0)-a)@into>0 else -into
                sides.setdefault(panels+smooth[t],[]).append((a,q,into,mid,1 if hard and b>0 else 0 if hard else -1))
        panels+=smooth.max()+1
    print(f'{key}: {len(charts)} charts, {panels} panels, {time.time()-began:.0f} s')
    owner,bary=raster(uv)
    row,col=np.nonzero(owner>=0)
    tri=owner[row,col]; w=bary[row,col].astype(np.float64)
    order=np.argsort(group[tri],kind='stable'); row,col,tri,w=row[order],col[order],tri[order],w[order]
    at=np.einsum('ij,ijk->ik',w,spot[tri]); flatuv=np.einsum('ij,ijk->ik',w,metric[tri])
    n=unit(np.einsum('ij,ijk->ik',np.clip(w,0,1),shape[tri])); keep=unit(np.einsum('ij,ijk->ik',np.clip(w,0,1),shown[tri]))
    print(f'  {len(row)/RES/RES:.2f} of the map used, {time.time()-began:.0f} s')
    values={k:np.zeros(len(row)) for k in ('h','wear','dirt','mark')}
    names,starts=np.unique(group[tri],return_index=True); stops=np.append(starts[1:],len(row))
    seed=int(hashlib.sha1(key.encode()).hexdigest()[:8],16)
    for g,a,b in zip(names,starts,stops):
        s=slice(a,b); first=charts[chart[tri[a]]]; piece=first['piece']
        near,out=np.full(b-a,.5),np.full(b-a,.5)
        bent=n[s].copy(); edges=[]; r=piece.radius
        for p0,p1,into,mid,hard in sides.get(g,()):
            along=p1-p0; t=np.clip((at[s]-p0)@along/max(along@along,1e-12),0,1)
            d=np.linalg.norm(at[s]-p0-t[:,None]*along,axis=1)
            near=np.minimum(near,d)
            if hard>=0:
                if hard: out=np.minimum(out,d)
                edges.append((p0,p1,into))
                # The edge is rounded, a little unevenly, and the plate swells towards its middle.
                round_=min(.0085,r*.42)*(.7+.9*noise(at[s],31,2))
                turn=np.clip(1-d/round_,0,1)+(.24*np.clip(1-d/min(.07,r*1.4),0,1)**2 if hard else 0)
                bent+=np.minimum(turn,1)[:,None]*(mid-n[s])
        p=Panel(piece,kind_of(piece),at[s],flatuv[s,0],flatuv[s,1],near,out,-first['up'],edges,np.random.default_rng([seed,int(g)]))
        RECIPE[MATERIALS.get('recipes',{}).get(piece.paint,p.kind)](p)
        n[s]=unit(bent)
        for k in values: values[k][s]=getattr(p,k)
    print(f'  detail, {time.time()-began:.0f} s')
    # Relief to normals: slopes between neighbours of one chart.
    field=np.zeros((RES,RES)); field[row,col]=values['h']
    name=np.full((RES,RES),-1,np.int32); name[row,col]=chart[tri]
    def slope(axis):
        ahead,behind=(np.roll(field,-1,axis),np.roll(field,1,axis))
        a,b=(np.roll(name,-1,axis)==name),(np.roll(name,1,axis)==name)
        rise=np.where(a,ahead-field,0)+np.where(b,field-behind,0)
        return (rise/np.maximum(a.astype(int)+b,1))[row,col]*RES
    gu,gv=frames(spot,uv,face)
    bumped=unit(n-slope(1)[:,None]*gu[tri]-slope(0)[:,None]*gv[tri])
    lean=lambda q: q[tri]-face[tri]*(np.einsum('ij,ij->i',q[tri],keep)/np.maximum(np.einsum('ij,ij->i',face[tri],keep),.05))[:,None]
    x,y=lean(gu),lean(gv)
    scale=1/np.sqrt(np.maximum((x*x).sum(1),(y*y).sum(1)))[:,None]; x,y=x*scale,y*scale
    xx,yy,xy=(x*x).sum(1),(y*y).sum(1),(x*y).sum(1); bx,by=(bumped*x).sum(1),(bumped*y).sum(1)
    det=np.maximum(xx*yy-xy*xy,1e-9)
    tangent=np.stack([(bx*yy-by*xy)/det,(by*xx-bx*xy)/det,np.maximum((bumped*keep).sum(1),.08)],1)
    tangent=unit(tangent)
    # Light that arrives: the body around it, and the relief itself.
    tree=tree_of(pieces)
    grid=(row%6==3)&(col%6==3)
    few=np.unique(np.concatenate([np.flatnonzero(grid),starts]))
    sky=np.zeros((RES,RES)); has=np.zeros((RES,RES),bool)
    sky[row[few],col[few]]=occlusion(tree,at[few],n[few],22,.16); has[row[few],col[few]]=True
    light=np.ones(len(row)); by_chart=np.argsort(chart[tri],kind='stable'); marks=np.flatnonzero(np.diff(chart[tri][by_chart],prepend=-1))
    for a,b in zip(marks,np.append(marks[1:],len(row))):
        some=by_chart[a:b]; r0,r1,c0,c1=row[some].min(),row[some].max()+1,col[some].min(),col[some].max()+1
        own=name[r0:r1,c0:c1]==chart[tri[some[0]]]; known=own&has[r0:r1,c0:c1]
        tile=sky[r0:r1,c0:c1]; mean=tile[known].mean() if known.any() else 1
        r=min(7,max(own.shape)); s=around(tile,known,r); s=np.where(around(known.astype(float),own,r)>1e-6,s,mean)
        s=around(s,own,5)
        light[some]=s[row[some]-r0,col[some]-c0]
        low=around(field[r0:r1,c0:c1],own,9)-field[r0:r1,c0:c1]
        light[some]*=1-.62*np.clip(low[row[some]-r0,col[some]-c0]/.0032,0,1)
    print(f'  light, {time.time()-began:.0f} s')
    hollow=np.clip(1-light,0,1)
    dirt=np.maximum(values['dirt']*(.6+.4*noise(at,40,81)),ease(hollow*1.25-.12)*(.55+.6*noise(at,19,82)))
    dirt=np.maximum(dirt,.42*step(.5,.78,rough(at,9,83,4)))
    wear=np.clip(values['wear'],0,1)*(1-.75*np.clip(hollow*1.6-.3,0,1))
    valid=np.zeros((RES,RES)); valid[row,col]=1
    def down(channels):
        full=np.zeros((RES,RES,len(channels)))
        for k,c in enumerate(channels): full[row,col,k]=c
        m=valid.reshape(SIZE,FINE,SIZE,FINE).sum((1,3)); q=full.reshape(SIZE,FINE,SIZE,FINE,-1).sum((1,3))
        return q/np.maximum(m,1)[...,None],m>0
    small,ok=down([*tangent.T,values['mark']]); small[...,:3]=unit(small[...,:3]+[0,0,1e-6]); small=np.where(ok[...,None],small,0)
    small=filled(small,ok)
    picture(CACHE/f'skin-{key}_normal.png',np.stack([small[...,0]*.5+.5,small[...,1]*.5+.5,small[...,3]],-1),(.5,.5,0))
    mask,ok=down([np.clip(light,0,1),wear,np.clip(dirt,0,1)])
    picture(CACHE/f'skin-{key}_mask.png',filled(mask,ok),(1,0,0))
    write(key,body,pieces,charts,shown,index,hashlib.sha1(raw).hexdigest())
    print(f'  {key} done, {SIZE/size.min():.0f} texels a metre, {time.time()-began:.0f} s')

def write(key,body,pieces,charts,shown,index,stamp):
    """Corners in the order of the triangles of every piece: u, v (downwards, as in glTF), normal, grain."""
    corners=[None]*len(pieces)
    for p in pieces:
        if p.lamp: continue
        uvs=np.zeros((len(p.f),3,2)); grain=np.zeros((len(p.f),2)); normal=np.zeros((len(p.f),3,3)); no=np.zeros(len(p.f),int)
        for i,c in enumerate(charts):
            if c['piece'] is not p: continue
            uvs[c['faces']]=c['uv']; no[c['faces']]=i
            # Paints without grain look at one spot of the library, stretched until it is even.
            k=c['size']/GRAIN*(.02 if p.paint in MATERIALS.get('smooth',()) else 1); grain[c['faces']]=[k*math.cos(c['turn']),k*math.sin(c['turn'])]
        for t in range(len(p.f)): normal[t]=shown[index[p.k,t]]
        uvs[...,1]=1-uvs[...,1]
        corners[p.k]=dict(layer=MATERIALS['layers'].index(kind_of(p)),uv=np.round(uvs,5).ravel().tolist(),
            normal=np.round(normal,4).ravel().tolist(),grain=np.round(grain,3).ravel().tolist(),chart=no.tolist())
    (CACHE/f'skin-{key}.json').write_text(json.dumps(dict(stamp=stamp,size=SIZE,pieces=corners),separators=(',',':')))

if __name__=='__main__':
    for key in sys.argv[sys.argv.index('--')+1:]: bake(key)
