"""What the light finds on a body: open sky per face, and occlusion per texel. Loaded by figure_bake.py."""
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def directions(count):
    j=np.arange(count)
    z=1-(2*j+1)/count
    a=j*2.399963
    r=np.sqrt(1-z*z)
    return np.stack([r*np.cos(a),r*np.sin(a),z],1)

def tree_of(pieces):
    verts,faces=[],[]
    for p in pieces:
        k=len(verts)
        verts+=[Vector(v) for v in p.v]
        faces+=[tuple(int(k+i) for i in f) for f in p.f]
    return BVHTree.FromPolygons(verts,faces)

def occlusion(tree,points,normals,count,reach,lift=.0015):
    """Share of the light within `reach` that arrives, 0 to 1, for every point."""
    rays=directions(count)
    turned=[Vector(r) for r in rays]
    facing=normals@rays.T
    out=np.empty(len(points))
    for i,(p,n) in enumerate(zip(points,normals)):
        origin=Vector(p+n*lift)
        total=dark=0.
        for j in np.flatnonzero(facing[i]>.04):
            w=facing[i,j]
            total+=w
            hit=tree.ray_cast(origin,turned[j],reach)[3]
            if hit is not None: dark+=w*(1-(hit/reach)**1.5)
        out[i]=1-dark/max(total,1e-6)
    return out

def sky_of(pieces):
    """How much of the open every face sees."""
    tree=tree_of(pieces)
    return [occlusion(tree,p.v[p.f].mean(1),p.n,48,1.2) for p in pieces]
