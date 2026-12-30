"""Bake local cavity shading against the complete assembly, without a runtime AO pass."""
from mathutils.bvhtree import BVHTree
def shade(objects):
    vertices=[]
    faces=[]
    for o in objects:
        k=len(vertices)
        vertices.extend(o.matrix_world@v.co for v in o.data.vertices)
        faces.extend(tuple(k+j for j in p.vertices) for p in o.data.polygons)
    bvh=BVHTree.FromPolygons(vertices,faces)
    # Low-discrepancy direction sequence, shared by every vertex.
    rays=[Vector((cos(j*2.39996)*sin(a),sin(j*2.39996)*sin(a),cos(a)))
          for j in range(40) for a in [math.acos(1-(2*j+1)/40)]]
    result=[]
    for o in objects:
        mask=''
        for v in o.data.vertices:
            normal=o.matrix_world.to_3x3()@v.normal
            origin=o.matrix_world@v.co+normal*.00045
            weight=dark=0
            for ray in rays:
                value=normal.dot(ray)
                if value<.015: continue
                weight+=value
                hit=bvh.ray_cast(origin,ray,.115)[3]
                if hit is not None: dark+=value*(1-hit/.115)
            mask+=format(round(15*dark/max(weight,.001)),'x')
        result.append(mask)
    return result
