"""Writes the Material Maker graphs of the library: one candidate per material, assets-src/materials/<name>/graph.ptex.
Render one with `ailab.py run material-maker --input <graph> --size 1024`.

A graph is a list of nodes, name=(type, parameters, inputs), whose node `h` is the height, 0 deep to 1 high. The grey,
the roughness and the normal map all follow from it, plus `tone` for stains that have no relief.
"""
import json
import sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]/'assets-src/materials'
ramp=lambda *p: dict(gradient=dict(type='Gradient',interpolation=1,points=[dict(pos=x,r=v,g=v,b=v,a=1) for x,v in p]))
noise=lambda x,y,n=6,k=.55: ('perlin',dict(scale_x=x,scale_y=y,iterations=n,persistence=k),[])
fbm=lambda kind,x,y,n=4,k=.5: ('fbm2',dict(noise=kind,scale_x=x,scale_y=y,folds=0,iterations=n,persistence=k,offset=0),[])
cells=lambda x,y,r=1.: ('voronoi',dict(scale_x=x,scale_y=y,stretch_x=1,stretch_y=1,intensity=.75,randomness=r),[])
scratch=lambda l,w,n,a,r: ('scratches',dict(length=l,width=w,layers=n,waviness=.3,angle=a,randomness=r),[])
tone=lambda a,*p: ('colorize',ramp(*p),[a])
OPS=dict(add=0,sub=1,mul=2,min=13,max=14)
def op(name,a,b): return ('math',dict(op=OPS[name],clamp=True,default_in1=b if isinstance(a,float) else 0,default_in2=b if isinstance(b,float) else 0),[a,None if isinstance(b,float) else b])

GRAPHS=dict(
    forged=dict(v=cells(11,11),d=tone('v',(0,.25),(.6,.8),(1,1)),n=noise(24,24,8,.65),m=op('mul','n',.35),s=scratch(.3,.25,7,70,.12),q=op('mul','s',.25),a=op('add','d','m'),h=op('sub','a','q'),tone=noise(7,7,9,.7)),
    brushed=dict(n=('noise_anisotropic',dict(scale_x=512,scale_y=5,smoothness=1,interpolation=1),[]),m=op('mul','n',.4),s=scratch(.45,.2,8,90,.04),q=op('mul','s',.35),a=op('add','m',.4),h=op('sub','a','q'),tone=noise(12,3,7,.6)),
    painted=dict(n=noise(7,7,10,.68),c=tone('n',(0,0),(.40,.02),(.415,.45),(.45,.47),(.462,.9),(1,1)),s=scratch(.35,.3,6,12,.3),q=op('mul','s',.4),h=op('sub','c','q'),tone=noise(10,10,8,.7)),
    ceramic=dict(v=cells(7,7),e=(('voronoi'),dict(scale_x=19,scale_y=19,stretch_x=1,stretch_y=1,intensity=.75,randomness=1),[]),c=tone('v:1',(0,0),(.03,.1),(.05,1),(1,1)),f=tone('e:1',(0,.4),(.02,.6),(.035,1),(1,1)),h=op('mul','c','f'),tone=noise(6,6,8,.6)),
    bone=dict(n=noise(40,3,7,.5),m=op('mul','n',.6),p=fbm(4,46,14,2,.4),c=tone('p',(0,0),(.12,.2),(.2,1),(1,1)),a=op('add','m',.35),h=op('mul','a','c'),tone=noise(9,3,7,.6)),
    rubber=dict(x=('pattern',dict(mix=0,x_wave=5,x_scale=8,y_wave=0,y_scale=48),[]),y=('pattern',dict(mix=0,x_wave=5,x_scale=8,y_wave=4,y_scale=1),[]),m=op('mul','x',.4),k=op('mul','y',.6),a=op('add','m','k'),n=noise(60,60,5,.6),q=op('mul','n',.08),h=op('sub','a','q'),tone=noise(9,9,8,.7)),
    cloth=dict(w=('weave2',dict(columns=64,rows=64,width_x=.86,width_y=.86,stitch=1),[]),n=noise(9,6,10,.65),c=tone('n',(0,0),(.32,.05),(.36,.8),(1,1)),h=op('mul','w','c'),tone=noise(9,5,9,.68)),
    oxide=dict(n=noise(9,9,10,.72),v=fbm(3,26,26,4,.55),m=op('mul','n',.7),k=op('mul','v',.45),h=op('add','m','k'),tone=noise(14,14,9,.7)),
    slag=dict(v=cells(9,9),c=tone('v:1',(0,0),(.08,.3),(.18,.75),(1,1)),n=fbm(3,16,16,6,.6),m=op('mul','n',.5),k=op('mul','c',.6),h=op('add','m','k'),tone=noise(11,11,8,.7)),
    sinew=dict(n=noise(26,2,5,.45),x=('pattern',dict(mix=0,x_wave=4,x_scale=1,y_wave=5,y_scale=8),[]),m=op('mul','n',.75),c=tone('x',(0,0),(.70,0),(.80,.8),(1,1)),h=op('max','m','c'),tone=noise(30,4,6,.6)))
LOOK=dict(forged=(.24,.70,.72,.35),brushed=(.40,.62,.40,.25),painted=(.70,.44,.35,.65),ceramic=(.12,.60,.55,.18),bone=(.22,.60,.55,.28),rubber=(.22,.62,.75,.50),cloth=(.16,.62,.88,.80),oxide=(.24,.66,.70,.88),slag=(.16,.66,.95,.70),sinew=(.18,.66,.65,.38))

def graph(name,seed):
    nodes,links=[],[]
    def put(key,kind,parameters,inputs,k): 
        nodes.append(dict(name=key,type=kind,seed_int=seed+k,node_position=dict(x=260*(k%6),y=220*(k//6)),parameters=parameters))
        for port,source in enumerate(inputs):
            if source: a,_,o=source.partition(':'); links.append({'from':a,'from_port':int(o or 0),'to':key,'to_port':port})
    low,high,rl,rh=LOOK[name]; items=list(GRAPHS[name].items())
    items+=[('mottle',op('mul','tone',.35)),('height_part',op('mul','h',.80)),('value',op('add','height_part','mottle')),('albedo',tone('value',(0,low),(1,high))),('rough',tone('value',(0,rl),(1,rh))),
            ('normals',('normal_map',dict(param0=10,param1=.9,param2=0,param4=1),['h'])),('ao',tone('h',(0,.3),(.5,1),(1,1))),('depth',tone('h',(0,1),(1,0)))]
    for k,(key,(kind,parameters,inputs)) in enumerate(items): put(key,kind,parameters,inputs,k)
    put('Surface','material',dict(albedo_color=dict(type='Color',r=1,g=1,b=1,a=1),ao=1,depth_scale=.1,emission_energy=1,flags_transparent=False,metallic=0,normal=1,roughness=1,size=10,sss=0),['albedo',None,'rough',None,'normals','ao','depth'],len(items))
    return dict(name=f'collex_{name}',type='graph',label=f'collex {name}',parameters={},node_position=dict(x=0,y=0),nodes=nodes,connections=links)

if __name__=='__main__':
    for name in sys.argv[1:] or GRAPHS:
        folder=ROOT/name; folder.mkdir(parents=True,exist_ok=True); (folder/'graph.ptex').write_text(json.dumps(graph(name,700),indent=1)+'\n')
