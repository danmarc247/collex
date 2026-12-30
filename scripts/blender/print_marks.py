"""Where a model carries print: up to three large, open, flat faces. The place is written into the uvs, and the game
prints from its shared wear sheet (src/game/view/level/harmony/objectWear.ts holds the same numbers)."""
PRINT_FROM,PRINT_SQUARE,PRINT_COUNT=16,8,16
PRINT_SIZES=[.16*1.38**k for k in range(5)]
PAINTED={'Phosphate','Phthalo','Parkerised','Vitroceramic','Oxide','Lacquer'}
def printed(key,objects,shades):
    """{(object, polygon): function from game position to uv}"""
    found=[]
    turn=basis.transposed()
    for o,sh in zip(objects,shades):
        if o.material_slots[0].material.name not in PAINTED:continue
        move=turn@o.matrix_world.to_3x3()
        for f in o.data.polygons:
            n=move@f.normal
            axis=max(range(3),key=lambda k:abs(n[k]))
            if abs(n[axis])<.9 or (axis==1 and n.y<0) or (axis==2 and n.z<0):continue
            if sum(int(sh[v],16) for v in f.vertices)/len(f.vertices)>4.5:continue
            # Right and up as somebody sees them who stands in front of the face.
            right={0:Vector((0,0,-1 if n.x>0 else 1)),1:Vector((1,0,0)),2:Vector((1,0,0))}[axis]
            up=Vector((0,0,-1)) if axis==1 else Vector((0,1,0))
            at=[turn@(o.matrix_world@o.data.vertices[v].co) for v in f.vertices]
            a,b=[p.dot(right) for p in at],[p.dot(up) for p in at]
            w,h=max(a)-min(a),max(b)-min(b)
            # A face that is mostly corner holds no print.
            if min(w,h)<.18 or f.area<.6*w*h:continue
            found.append((f.area*(1.5 if axis==2 else 1),o,f.index,right,up,(max(a)+min(a))/2,(max(b)+min(b))/2,min(w,h),(axis,n[axis]>0)))
    found.sort(key=lambda r:-r[0])
    out,sides={},set()
    seed=sum((k+1)*ord(c) for k,c in enumerate(key))
    for _,o,index,right,up,u,v,edge,side in found:
        if side in sides or len(sides)==3:continue
        sides.add(side)
        size=max([k for k,s in enumerate(PRINT_SIZES) if s<edge*.86],default=0)
        cell=(seed+5*len(sides))%PRINT_COUNT
        base=(PRINT_FROM+PRINT_SQUARE*(cell+.5),PRINT_SQUARE*(size+.5))
        out[o,index]=lambda p,right=right,up=up,u=u,v=v,base=base:(base[0]+p.dot(right)-u,base[1]+p.dot(up)-v)
    return out
