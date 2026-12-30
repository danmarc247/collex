"""Unwraps the finished body of a minor enemy (figure-<id>.json, written by figures.py). Loaded by figure_bake.py.

A chart is a surface without a hard edge, or all sides of a thin bar. A chart that closes around a limb is cut open
along its back. Charts never overlap and have one scale; sides that the body itself hides get a smaller one. A chart
knows how far it was turned, so that the grain of the materials runs upright, or along a long blade, everywhere.
Lamps get no room: they only shine.
"""
import heapq
import math
import bpy
import numpy as np

SMOOTH=math.radians(44)  # as in forge-figures.mjs: edges below this look round
JOIN=math.radians(62)    # edges below this stay in one chart
THIN=.017                # bars thinner than this (radius) are round all over
BAR=.032                 # the sides of bars up to this radius share a chart
HIDDEN=((.10,.5),(.28,.72)) # open sky below the first number: scale of the chart

def unit(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)

class Piece:
    def __init__(self,k,data):
        self.k,self.data,self.paint,self.joint,self.lamp=k,data,data['paint'],data['joint'],data['light']>0
        pos=np.array(data['pos'],np.float64).reshape(-1,3)
        tri=np.array(data['tri'],np.int64).reshape(-1,3)
        _,first,back=np.unique(np.round(pos,5),axis=0,return_index=True,return_inverse=True)
        self.v,self.f=pos[first],back.reshape(-1)[tri]
        e1,e2=self.v[self.f[:,1]]-self.v[self.f[:,0]],self.v[self.f[:,2]]-self.v[self.f[:,0]]
        cross=np.cross(e1,e2)
        self.area=np.linalg.norm(cross,axis=1)/2
        self.n=unit(cross)
        span=max(np.ptp(self.v[self.f.ravel()],axis=0).max(),1e-4)
        self.radius=self.area.sum()/(2*math.pi*span)
        self.thin=self.radius<THIN
        flat=self.v[self.f.ravel()]-self.v[self.f.ravel()].mean(0)
        self.axis=np.linalg.eigh(flat.T@flat)[1][:,2]
        self.edges={}
        for t,(a,b,c) in enumerate(self.f):
            for p,q in ((a,b),(b,c),(c,a)): self.edges.setdefault((min(p,q),max(p,q)),[]).append(t)

    def bend(self,edge):
        """Angle between the two sides of an edge, negative in a hollow. None at an open border."""
        faces=self.edges[edge]
        if len(faces)!=2: return None
        a,b=faces
        angle=math.acos(max(-1,min(1,float(self.n[a]@self.n[b]))))
        far=[x for x in self.f[b] if x not in edge]
        hollow=len(far)==1 and float(self.n[a]@(self.v[far[0]]-self.v[edge[0]]))>1e-6
        return -angle if hollow else angle

def grouped(count,pairs):
    root=list(range(count))
    def find(i):
        while root[i]!=i: root[i]=root[root[i]]; i=root[i]
        return i
    for a,b in pairs: root[find(a)]=find(b)
    names={}
    return np.array([names.setdefault(find(i),len(names)) for i in range(count)],np.int64)

def corner_normals(piece,group):
    """Normals of every corner, averaged over the faces of the same group that meet there."""
    e=piece.v[piece.f]
    out=np.zeros((len(piece.f),3,3))
    total={}
    for t in range(len(piece.f)):
        for c in range(3):
            a,b=unit(e[t,(c+1)%3]-e[t,c]),unit(e[t,(c+2)%3]-e[t,c])
            w=math.acos(max(-1,min(1,float(a@b))))
            key=(piece.f[t,c],group[t])
            total[key]=total.get(key,0)+piece.n[t]*w
    for t in range(len(piece.f)):
        for c in range(3): out[t,c]=total[(piece.f[t,c],group[t])]
    out=unit(out)
    flat=np.repeat(piece.n[:,None],3,axis=1)
    return np.where(np.linalg.norm(out,axis=2,keepdims=True)>.5,out,flat)

def opened(piece,faces,inside):
    """Cuts a chart until it can lie flat. Returns a corner number per face corner."""
    faces=list(faces)
    own={t:i for i,t in enumerate(faces)}
    cut=set()
    for _ in range(8):
        pairs,border,inner=[],{},{}
        for edge in inside:
            f=[t for t in piece.edges[edge] if t in own]
            if edge in cut or len(f)!=2: continue
            for v in edge: pairs.append(tuple(own[t]*3+list(piece.f[t]).index(v) for t in f))
        corner=grouped(len(faces)*3,pairs).reshape(-1,3)
        count={}
        for i,t in enumerate(faces):
            for c in range(3):
                a,b=corner[i,c],corner[i,(c+1)%3]
                count.setdefault((min(a,b),max(a,b)),[]).append((piece.f[t,c],piece.f[t,(c+1)%3]))
        euler=corner.max()+1-len(count)+len(faces)
        if euler==1: return corner
        rim=[e for e,uses in count.items() if len(uses)==1]
        loops=grouped(corner.max()+1,rim)
        place={corner[i,c]:piece.f[t,c] for i,t in enumerate(faces) for c in range(3)}
        near={}
        for (a,b),uses in count.items():
            if len(uses)!=2: continue
            p,q=piece.v[place[a]],piece.v[place[b]]
            shown=sum(piece.n[t][2] for t in piece.edges[tuple(sorted((place[a],place[b])))])/2
            cost=float(np.linalg.norm(p-q))*(1+1.6*(shown+1))
            near.setdefault(a,[]).append((b,cost)); near.setdefault(b,[]).append((a,cost))
        on_rim={v for e in rim for v in e}
        if on_rim:
            first=loops[next(iter(sorted(on_rim)))]
            start=[v for v in on_rim if loops[v]==first]
            goal={v for v in on_rim if loops[v]!=first}
        else:
            spots=np.array([piece.v[place[v]] for v in range(corner.max()+1)])
            axis=np.argmax(np.ptp(spots,axis=0))
            start,goal=[int(np.argmin(spots[:,axis]))],{int(np.argmax(spots[:,axis]))}
        best={v:0 for v in start}; came={}; queue=[(0,int(v)) for v in start]; end=None
        while queue:
            cost,v=heapq.heappop(queue)
            if v in goal: end=v; break
            if cost>best.get(v,1e9): continue
            for w,c in near.get(v,()):
                if cost+c<best.get(w,1e9): best[w]=cost+c; came[w]=v; heapq.heappush(queue,(cost+c,int(w)))
        if end is None: return None
        while end in came:
            a,b=place[end],place[came[end]]
            cut.add((min(a,b),max(a,b))); end=came[end]
    return None

def joins(piece,edge):
    """Whether both sides of an edge lie in one chart."""
    b=piece.bend(edge)
    if b is None: return False
    if abs(b)<JOIN: return True
    if piece.radius>BAR or abs(b)>math.radians(115): return False
    way=piece.v[edge[1]]-piece.v[edge[0]]
    return abs(way@piece.axis)>.8*np.linalg.norm(way)

def charts_of(piece):
    """Lists of (faces, corner numbers)."""
    inside=[e for e in piece.edges if joins(piece,e)]
    chart=grouped(len(piece.f),[tuple(piece.edges[e]) for e in inside])
    made=[]
    for c in range(chart.max()+1):
        faces=np.flatnonzero(chart==c)
        inner=[e for e in inside if chart[piece.edges[e][0]]==c]
        corner=opened(piece,faces,inner)
        if corner is not None: made.append((faces,corner)); continue
        # A shape that does not open: one chart for each direction it looks in.
        way=np.argmax(np.concatenate([piece.n[faces],-piece.n[faces]],1),1)
        part=grouped(len(faces),[(int(np.flatnonzero(faces==a)[0]),int(np.flatnonzero(faces==b)[0]))
            for a,b in (piece.edges[e] for e in inner) if way[np.flatnonzero(faces==a)[0]]==way[np.flatnonzero(faces==b)[0]]])
        for q in range(part.max()+1):
            some=faces[part==q]
            corner=opened(piece,some,[e for e in inner if all(t in set(some) for t in piece.edges[e])])
            if corner is not None: made.append((some,corner))
            else: made+=[(np.array([t]),np.array([[0,1,2]])) for t in some]
    return made

def blender_uv(charts,act):
    """Puts charts into one mesh, runs `act` on its UV layer and returns the coordinates of every face corner."""
    verts,faces,uvs=[],[],[]
    for p,f,corner,uv in charts:
        base=len(verts)
        spot={}
        for i,t in enumerate(f):
            for c in range(3): spot[int(corner[i,c])]=p.v[p.f[t,c]]
        verts+=[tuple(spot[i]) for i in range(len(spot))]
        faces+=[tuple(int(base+j) for j in row) for row in corner]
        uvs.append(uv.reshape(-1,2))
    mesh=bpy.data.meshes.new('Charts')
    mesh.from_pydata(verts,[],faces)
    layer=mesh.uv_layers.new(name='UVMap')
    layer.data.foreach_set('uv',np.concatenate(uvs).ravel().astype(np.float32))
    obj=bpy.data.objects.new('Charts',mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    act()
    bpy.ops.object.mode_set(mode='OBJECT')
    out=np.empty(len(faces)*6,np.float32)
    obj.data.uv_layers.active.data.foreach_get('uv',out)
    bpy.data.objects.remove(obj,do_unlink=True)
    out=out.reshape(-1,3,2).astype(np.float64)
    cuts=np.cumsum([len(f) for _,f,_,_ in charts])[:-1]
    return np.split(out,cuts)

def signed(uv):
    a,b=uv[:,1]-uv[:,0],uv[:,2]-uv[:,0]
    return (a[:,0]*b[:,1]-a[:,1]*b[:,0])/2

def up_of(piece):
    """Where water runs from: arms are modelled stretched out and hang down in play."""
    name,_,side=piece.joint.partition('.')
    if 'arm' in name or name=='hand': return np.array([-1. if side=='l' else 1.,0,0])
    return np.array([0,1.,0])

def upright(piece,faces,uv):
    """True size in metres, not mirrored, standing up. Returns the coordinates and which way is up in them."""
    size=signed(uv)
    if size.sum()<0: uv=uv*[-1,1]; size=-size
    uv=uv*math.sqrt(piece.area[faces].sum()/max(np.abs(size).sum(),1e-12))
    p=piece.v[piece.f[faces]]
    up=np.zeros(2)
    for q,w,a in zip(p,uv,piece.area[faces]):
        m=np.stack([w[1]-w[0],w[2]-w[0]])
        if abs(np.linalg.det(m))<1e-12: continue
        for way,share in ((up_of(piece),1),(np.array([0,0,1.]),.02)):
            up+=share*a*np.linalg.solve(m,np.array([(q[1]-q[0])@way,(q[2]-q[0])@way]))
    up=unit(up) if np.linalg.norm(up)>1e-9 else np.array([0,1.])
    flat=uv.reshape(-1,2)-uv.reshape(-1,2).mean(0)
    values,axes=np.linalg.eigh(flat.T@flat)
    long=axes[:,1]*(1 if axes[:,1]@up>=0 else -1)
    way=long if values[1]>6*max(values[0],1e-12) else up
    turn=np.array([[way[1],-way[0]],[way[0],way[1]]])
    uv=uv@turn.T
    return uv-uv.reshape(-1,2).min(0),turn@up

def unwrap(pieces,margin,sky):
    """All charts of a body: dicts with piece, faces, uv (0 to 1), size (metres per uv unit) and up.
    `sky` holds for each piece how much of the open sky every face sees."""
    todo=[(p,f,c) for p in pieces if not p.lamp for f,c in charts_of(p)]
    done=[]
    for turn in range(3):
        blank=[(p,f,c,np.zeros((len(f),3,2))) for p,f,c in todo]
        flat=blender_uv(blank,lambda: bpy.ops.uv.unwrap(method='ANGLE_BASED' if turn else 'MINIMUM_STRETCH',margin=.01))
        again=[]
        for (p,f,c),uv in zip(todo,flat):
            size=signed(uv); size=size*np.sign(size.sum() or 1)
            share=size/np.maximum(p.area[f],1e-12)
            share=share/max(np.average(share,weights=p.area[f]),1e-12)
            big=p.area[f]>p.area[f].sum()*.004
            if len(f)==1 or (share[big].min()>.45 and share[big].max()<2.2 and share.min()>0): done.append((p,f,c,uv)); continue
            if turn<2:
                # Too much stretch: cut it along the axis where its normals differ most.
                n=p.n[f]; axis=np.argmax(np.ptp(n,axis=0)); way=(n[:,axis]>np.median(n[:,axis])).astype(int)
                if way.min()==way.max(): way=(np.arange(len(f))>=len(f)//2).astype(int)
                at={t:i for i,t in enumerate(f)}
                pairs=[(at[a],at[b]) for e,t in p.edges.items() if len(t)==2 and all(x in at for x in t) for a,b in [t] if way[at[a]]==way[at[b]] and joins(p,e)]
                part=grouped(len(f),pairs)
                for q in range(part.max()+1):
                    some=f[part==q]
                    keep=set(some)
                    corner=opened(p,some,[e for e,t in p.edges.items() if len(t)==2 and all(x in keep for x in t) and joins(p,e)])
                    if corner is None: again+=[(p,np.array([t]),np.array([[0,1,2]])) for t in some]
                    else: again.append((p,some,corner))
            else:
                for t in f:
                    a,b=p.v[p.f[t,1]]-p.v[p.f[t,0]],p.v[p.f[t,2]]-p.v[p.f[t,0]]
                    x=unit(a); y=np.cross(p.n[t],x)
                    done.append((p,np.array([t]),np.array([[0,1,2]]),np.array([[[0,0],[a@x,0],[b@x,b@y]]])))
        todo=again
        if not todo: break
    charts=[]
    for p,f,c,uv in done:
        uv,up=upright(p,f,uv)
        seen=np.average(sky[p.k][f],weights=p.area[f])
        share=next((s for limit,s in HIDDEN if seen<limit),1)
        charts.append(dict(piece=p,faces=f,corner=c,metric=uv,up=up,share=share))
    # Spread out first: islands on top of each other would be taken for one.
    x=0; laid=[]
    for c in charts:
        laid.append((c['piece'],c['faces'],c['corner'],c['metric']*c['share']+[x,0])); x+=np.ptp(c['metric'][...,0])+.02
    packed=blender_uv(laid,lambda: bpy.ops.uv.pack_islands(rotate=True,rotate_method='ANY',scale=True,margin_method='FRACTION',margin=margin,shape_method='CONCAVE'))
    for c,uv in zip(charts,packed):
        c['uv']=uv
        # How the packer turned it: metric = size * turn * uv + a constant.
        a,b=(uv-uv.reshape(-1,2).mean(0)).reshape(-1,2),(c['metric']-c['metric'].reshape(-1,2).mean(0)).reshape(-1,2)
        c['turn']=math.atan2((a[:,0]*b[:,1]-a[:,1]*b[:,0]).sum(),(a*b).sum())
        c['size']=math.sqrt(c['piece'].area[c['faces']].sum()/max(signed(uv).sum(),1e-12))
    return charts
