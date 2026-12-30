"""The shared bench of the six bosses. They are built like the minor enemies (figures.py), so that they belong to one family:
the same tools, the same units, the same shading. Loaded by principals.py, before the file of each boss.

Units: thousandths of a figure 2,170 high, +Y up, +Z forward, as in figures.py. Every boss has a skeleton of its own size;
`SCALE` turns these units into its millimetres when the body is written. So a line that fits an enemy fits a boss.
The skeleton (names and places of the bones, clips) comes from the source file and is never changed here.

on(bone)          torso and head: coordinates of the whole standing figure
on(bone, 1|-1)    limbs: the joint is the origin, the limb hangs down, x points away from the body
hard.<tool>       the tools of figures_blades.py, which share some names with those of figures_edge.py
"""
from types import SimpleNamespace
here=Path(__file__).parent
exec((here/'figures.py').read_text())

LIMIT=6000
# Per boss: millimetres per unit, then x of shoulder, elbow and hip joint in millimetres (left side).
SKELETON={
    'boss_01_ochre_sovereign':(1.788,449,866,1123,385),
    'boss_02_cobalt_leviathan':(1.975,364,701,909,312),
    'boss_03_chrome_dreadnought':(1.860,363,701,909,311),
    'boss_04_ink_colossus':(1.825,397,765,991,340),
    'boss_05_masked_wraith':(1.711,318,612,794,272),
    'boss_06_pale_sovereign':(1.935,291,561,728,249),
}
# Height of the finished body in millimetres. The game scales a boss to its height in bossSpecs.ts, so a longer horn would shrink it.
CROWN={'boss_01_ochre_sovereign':3837,'boss_02_cobalt_leviathan':4102,'boss_03_chrome_dreadnought':3791,
    'boss_04_ink_colossus':3835,'boss_05_masked_wraith':3517,'boss_06_pale_sovereign':4026}
# Heights of the joints are the same share of every skeleton.
JOINT_Y=dict(shoulder=1642,upperarm=1558,lowerarm=1200,upperleg=990,lowerleg=505)
BONES=dict(hips='Hips',spine='Spine',chest='Chest',head='Head',shoulder='Shoulder',upperarm='Arm',lowerarm='ForeArm',
    upperleg='UpLeg',lowerleg='Leg',foot='Leg')

def seg(n,least=4):
    """A boss is seen larger than an enemy, so its round parts keep all their corners."""
    return max(least,n)

def principal(key):
    """Starts the body of a boss."""
    global body,places
    scale,clavicle,arm,elbow,leg=SKELETON[key]
    at=dict(shoulder=clavicle,upperarm=arm,lowerarm=elbow,upperleg=leg,lowerleg=leg)
    places={b:(x/scale,JOINT_Y[b],0) for b,x in at.items()}
    body=bodies[(key,False)]=dict(flies=False,short=None,pieces=[],joints={})

def on(bone,side=0):
    """`shoulder` moves with the collar bone but is drawn in the coordinates of the standing figure, mirrored on the right."""
    global frame,flip,joint
    flip=side<0
    joint=bone if side==0 else bone+('.l' if side>0 else '.r')
    body['joints'].setdefault(joint,None)
    frame=Matrix.Identity(4)
    if bone=='upperarm':
        # The tools draw an upper arm of 330 that hangs straight down; here it leans out to the elbow.
        way=Vector(places['lowerarm'])-Vector(places['upperarm'])
        frame=Matrix.Translation(places['upperarm'])@Matrix.Rotation(math.atan2(way.x,-way.y),4,'Z')@Matrix.Scale(way.length/330,4,(0,1,0))
    elif bone=='lowerarm': frame=Matrix.Translation(places['lowerarm'])@Matrix.Rotation(.07,4,'Z')
    elif bone=='upperleg': frame=Matrix.Translation(places['upperleg'])
    elif bone=='lowerleg':
        # Knee to ankle is shorter than on an enemy.
        frame=Matrix.Translation(places['lowerleg'])@Matrix.Scale(.82,4,(0,1,0))
    elif bone=='foot': frame=Matrix.Translation((places['lowerleg'][0],135,-19))
    if flip: frame=Matrix.Scale(-1,4,(1,0,0))@frame

exec((here/'figures_limbs.py').read_text())
_tools=dict(globals())
exec((here/'figures_blades.py').read_text(),_tools)
hard=SimpleNamespace(**{k:_tools[k] for k in ('blade','shard','wedge','on_wedge','mask','torn','cage','backbone','tendon',
    'piston','talons','raptor_leg','claw_foot','heavy_leg','ribbons','gorget','slit','pauldron')})
exec((here/'figures_edge.py').read_text())

# Calm shells, optics and cables of the sculpted family (figures_warden.py). Its hull() is another one than ours.
exec((here/'figures_warden.py').read_text(),_tools)
calm=SimpleNamespace(**{k:_tools[k] for k in ('hull','lens','loom','cord','breast','gauntlet','shoulder','thigh_shell','shin_shell','slot')})

def tilt(angle,y,z):
    """Everything drawn after it on this bone leans back by `angle` about the line across the body at (y, z)."""
    global frame
    here_=Matrix.Translation((0,y,z))
    frame=frame@here_@Matrix.Rotation(-angle,4,'X')@here_.inverted()

def slices(m,rows,w,d,z=0,t=46,n=8,gap=14,lit=(),name='Slice',x=0):
    """A slab, bent a little, cut across into slices that slid along it like a torn picture. rows, from below: (bottom, top,
    from, to, slide, slant[, push]), `from` and `to` as angles (0 front, + towards +x). `slant`: how much higher the cut lies at the
    end. `push`: how far the slice stands out behind the others. `x`, `z`: middle of the bend. `m`: one paint per slice. `lit`: (slice, from, to, paint), shares of the cut above it that still burn."""
    def at(q,y,deep=0,out=0): return Vector((x+(w-deep+out)*sin(q),y,z+(d-deep+out)*cos(q)))
    for i,(low,high,a,b,slide,slant,*push) in enumerate(rows):
        out=push[0] if push else 0
        under=rows[i-1][5] if i else 0
        v=[]
        for j in range(n+1):
            f=j/n
            q=a+slide+(b-a)*f
            # The ends are broken: the upper corner stands back on one side, the lower one on the other.
            up,down=(.05 if j==0 else 0)-(.02 if j==n else 0),(.06 if j==n else 0)*-1
            v+=[at(q+down,low+gap/2+under*(f-.5),0,out),at(q+up,high-gap/2+slant*(f-.5),0,out),at(q+up,high-gap/2+slant*(f-.5),t,out),at(q+down,low+gap/2+under*(f-.5),t,out)]
        part(name,m[i],(0,0,0),v,skin(4,n+1))
    for i,f0,f1,burns in lit:
        low,high,a,b,slide,slant,*push=rows[i]
        out=push[0] if push else 0
        hose(burns,[at(a+slide+(b-a)*(f0+(f1-f0)*k/4),high+slant*(f0+(f1-f0)*k/4-.5),t*.3,out) for k in range(5)],gap*.5,4)

def yoke(side,flesh,plate=None,r=58,inner=130,y=1640):
    """From the trunk to the shoulder joint, which stands far out on a boss: a tapered beam and a plate over it."""
    on('shoulder',side)
    x=places['upperarm'][0]
    horn(flesh,[(inner,y,-30),((inner+x)/2,y+14,-24),(x+10,JOINT_Y['upperarm']+14,0)],[r*1.35,r*1.15,r],8,'Yoke')
    if plate: tent(plate,(inner,y+r*1.5,-20),(x+r*.9,JOINT_Y['upperarm']+r*1.45,-10),(inner,y+r*.5,r*1.5),(x+r*.6,JOINT_Y['upperarm']+r*.2,r*1.35),(inner,y+r*.5,-r*1.9),(x+r*.6,JOINT_Y['upperarm']+r*.2,-r*1.5),'Yoke plate')

def edged(m,edge,points,t,out,name='Slab',w=16):
    """A slab with any flat outline and bare metal along the edges named in `out` (index of their first corner)."""
    shard(m,points,t,name)
    p=list(map(Vector,points))
    normal=sum((p[i].cross(p[(i+1)%len(p)]) for i in range(len(p))),Vector()).normalized()
    for i in out:
        a,b=p[i],p[(i+1)%len(p)]
        blade(edge,[tuple(a),tuple(a.lerp(b,.5)),tuple(b)],[w*.5,w,w*.5],t*1.2,tuple(normal.cross(b-a)),'Bare edge')

def torn_cable(m,core_,points,r=12):
    """A cable that ends in the open: three bare strands stand out of the jacket."""
    cable(m,points,r,6,3)
    a,b=Vector(points[-2]),Vector(points[-1])
    d=(b-a).normalized()
    s=d.orthogonal().normalized()
    for k in range(3):
        q=Matrix.Rotation(k*2.1,3,d)@s
        horn(core_,[tuple(b-d*r),tuple(b+d*r*1.6+q*r*.7),tuple(b+d*r*3+q*r*2)],[r*.3,r*.26,1],4,'Strand')

def publish(recipes):
    """Builds the bodies, keeps an editable copy, bakes the shading and writes one file. `-- <id>` builds only that one."""
    import sys
    only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for i,key in enumerate(only or recipes):
        recipes[key](key)
        folder=bpy.data.collections.new(key)
        bpy.context.scene.collection.children.link(folder)
        for obj,mat,_,_ in bodies[(key,False)]['pieces']:
            obj.data.materials.append(mat)
            bpy.context.scene.collection.objects.unlink(obj)
            folder.objects.link(obj)
            obj.location.x=2.4*i
    bpy.ops.wm.save_as_mainfile(filepath=str(cache/'principals.blend'),compress=True)
    wrong=[]
    for key in only or recipes:
        for obj,*_ in bodies[(key,False)]['pieces']: obj.location.x=0
        made=cast((key,False),LIMIT)
        k=SKELETON[key][0]
        # In the units of the minor enemies, for figure_bake.py. Bodies without a bake keep their plain corners.
        (cache/f'figure-{key}.json').write_text(json.dumps(dict(parts=made,scale=k),separators=(',',':')))
        for p in made['pieces']:
            bone,_,side=p['joint'].partition('.')
            p['joint']=BONES[bone]+({'l':'_L','r':'_R'}[side] if side else '')
            p['pos']=[round(v*k,5) for v in p['pos']]
        high=max(v for p in made['pieces'] for v in p['pos'][1::3])
        low=min(v for p in made['pieces'] for v in p['pos'][1::3])
        wide=max(abs(v) for p in made['pieces'] for v in p['pos'][0::3])
        print(f'{key}: top {high*1000:.0f} (wanted {CROWN[key]}), sole {low*1000:.0f}, reaches {wide/k*1000:.0f} units to the side')
        (cache/f'principal-{key}.json').write_text(json.dumps(made,separators=(',',':')))
        if abs(high*1000/CROWN[key]-1)>.02: wrong.append(f'{key} is {high*1000:.0f} high, not {CROWN[key]}')
    assert not wrong,'The game would draw these in another size: '+'; '.join(wrong)
