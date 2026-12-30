"""Model the location-specific castings. Run with -- landmarks or -- objects."""
import sys
from pathlib import Path
exec(Path(__file__).with_name('workshop.py').read_text())
exec(Path(__file__).with_name('soft.py').read_text())
exec(Path(__file__).with_name('occlusion.py').read_text())
exec(Path(__file__).with_name('print_marks.py').read_text())
batch=sys.argv[-1]
concrete=paint('Precast','655f59',.85,.04)
pearl=paint('Paper','dddedd',.63,.19)
gold=paint('Alloy','b18b4e',.31,.72)
blue=paint('Phthalo','1d394e',.46,.36)
alarm=paint('Alert','ff2442',.2,.09,1.36)
milk=paint('Backlight','d4f4ff',.31,.05,1.15)
teal=paint('Indicator','18e0d0',.25,.1,1.68)
wood=paint('Laminate','89674b',.72,.05)
def ring(m,x,y,z,r,w,lo=0,hi=2*pi,n=24,tilt=0):
    hose(m,[(x+r*cos(a),y+r*sin(a)*cos(tilt),z+r*sin(a)*sin(tilt)) for a in [lo+(hi-lo)*i/n for i in range(n+1)]],w,6)
def flange(m,x,y,z,r,d):
    turned('Inspection port',m,x,y,z,[(-d*.5,r*.84),(-d*.3,r),(d*.38,r),(d*.5,r*.92)],'z',16)
    pin(grip,x,y,z+d*.52,r*.81,d*.11,'z',16)
    for i in range(8):
        a=i*pi/4
        pin(tin,x+.86*r*sin(a),y+.86*r*cos(a),z+d*.6,r*.056,r*.086,'z',6)
def tag(x,y,z,w):
    block(bone,x,y,z,w,w*.39,6)
    for j in range(11):block(ink,x+w*(j*.055-.41),y,z+4,w*.012*(1+j%3),w*(.3 if j%3 else .22),3)
    block(red,x+.31*w,y,z+4,w*.21,w*.28,4)
def plinth(w,d):
    block(grip,0,66,0,w,132,d,18)
    block(iron,0,144,0,w*.91,33,d*.92,7)
    for x in [-w*.37,w*.37]:
        for z in [-d*.37,d*.37]:pin(tin,x,168,z,21,32,'y',6)
def cable(x,y,z,d,n=4):
    for j in range(n):
        hose([grip,ink,bronze,iron][j%4],[(x+34*j,y,z),(x+40*j,y-d*.58,z+54),(x+54*j+32,y-d-43*j,z+87),(x+174+j*49,y-d*.93-44*j,z+137),(x+213+j*59,y-d*.47,z+34)],13-j*.7)
def tube(m,a,b,r):hose(m,[a,b],r,7)
def spike(m,x,y,z,w,h,bend):
    tailor('Spall',m,[(y,w*.83,w,x,z),(y+h*.19,w,w*.86,x+bend*.32,z),(y+h*.77,w*.68,w*.59,x+bend*.82,z+57),(y+h,w*.08,w*.06,x+bend,z+35)],5)
def vane(m,x,y,z,w,h,t):
    panel('Vane',m,x,y,z,[(-w*.5,-h*.5),(w*.23,-h*.48),(w*.5,h*.21),(w*.2,h*.5),(-w*.45,h*.31)],w*.34,w*.06,t)

groups={}
def section(key,bone):
    global binding
    binding=(key,bone)
binding=('body','Root')
raw=part
def part(*args,**kw):
    raw(*args,**kw)
    groups[models[collection.name][-1]]=binding
exec(Path(__file__).with_name('broken.py').read_text())
exec(Path(__file__).with_name(batch+'.py').read_text())
bpy.context.view_layer.update()
output={}
for i,(key,objects) in enumerate(models.items()):
    layers={}
    shades=shade(objects)
    marks=printed(key,objects,shades) if batch=='objects' else {}
    for o,sh in zip(objects,shades):
        mat=o.material_slots[0].material
        label,bone_name=groups[o]
        vertices=layers.setdefault(label,[])
        o.data.calc_loop_triangles()
        soft=corner_normals(o.data) if batch=='objects' else None
        for t in o.data.loop_triangles:
            n=basis.transposed()@o.matrix_world.to_3x3()@t.normal
            axis=max(range(3),key=lambda k:abs(n[k]))
            mark=marks.get((o,t.polygon_index))
            for v in t.vertices:
                p=basis.transposed()@(o.matrix_world@o.data.vertices[v].co)-Vector((2*i,0,0))
                ao=1-.048*int(sh[v],16)
                uv=mark(basis.transposed()@(o.matrix_world@o.data.vertices[v].co)) if mark else (p.z if axis==0 else p.x,p.z if axis==1 else p.y)
                row=[*[round(x,5) for x in p],list(mats).index(mat.name),round(ao,3),*[round(x,5) for x in uv],bone_name]
                vertices.append(row+[round(x,3) for x in basis.transposed()@o.matrix_world.to_3x3()@soft(t,v)] if soft else row)
    output[key]=layers
    count=sum(len(a)//3 for a in layers.values())
    print(key,count)
palette=[[m['rgb'],round(m.roughness,3),round(m.metallic,3),m['light']] for m in mats.values()]
(cache/(batch+'.json')).write_text(json.dumps(dict(output=output,palette=palette),separators=(',',':')))
bpy.ops.wm.save_as_mainfile(filepath=str(cache/(batch+'.blend')),compress=True)
