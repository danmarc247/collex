"""The machines that fly or creep, one lead shape each, in the baked finish of the sculpted family.
Run blender -b -t 6 -P scripts/blender/figures_drones.py, then figure_bake.py the same way, then
node scripts/forge-figures.mjs --skin sodium_arc_drone. The drone of Sector I shares its skull with the soldiers there
and is in figures_noir.py.

The arc drone is a fork: two long rails that no longer match, and what burns in the gap between them.
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())
exec(Path(__file__).with_name('figures_limbs.py').read_text())
exec(Path(__file__).with_name('figures_blades.py').read_text())

# Every paint is a value of the Zone palettes of Sector II (zonePalettes.ts) or a shade of one.
ink=cinder=paint('Soot rubber','2a2623',.82,.02)
iron=paint('Corroded plate','6e5444',.66,.25)
shelled=paint('Verdigris shell','6c7873',.5,.15)
pale=paint('Pale patina','a09a8d',.55,.1)
fused=gunnickel=paint('Fused iron','6b6259',.44,.75)
ground=nickel=paint('Ground steel','a39d90',.34,.85)
# The long shell and the lens are polished: a lamp runs along them when the machine moves. Far away only a little smoother.
smooth=paint('Polished verdigris','75827d',.15,0)
smooth_far=paint('Polished verdigris far','75827d',.32,0)
sodium=paint('Sodium seam','d69a50',.3,0,1)

exec(Path(__file__).with_name('figures_warden.py').read_text())

def rail(m,rows,name='Rail'):
    """A beam along z with six corners. rows: (z, x, y, half width, half height, how far the top leans in)."""
    v=[]
    for z,x,y,w,h,k in rows:
        for a,b in ((-w,0),(-w*.7+k,h),(w*.7+k,h),(w,0),(w*.6,-h),(-w*.6,-h)): v.append((x+a,y+b,z))
    part(name,m,(0,0,0),v,skin(6,len(rows)))

def arc_drone(key):
    """Millimetres of the world, the floor at 0."""
    figure(key,True)
    on_node('body',(0,1330,0),stiff=True)
    # The whole rail: a long straight slab, cut off at an angle in front, a shell over fused iron.
    with core():
        rail(cinder,[(-560,168,-30,44,70,0),(-300,168,-34,58,84,0),(300,160,-34,56,80,0),(610,150,-30,36,52,0)],'Rail core')
        rail(smooth_far if crowd else smooth,[(-610,196,60,52,34,-20),(-380,198,52,82,58,-26),(130,192,48,82,56,-26),(170,192,44,76,50,-26)],'Rail shell')
        rail(iron,[(196,190,40,74,48,-24),(520,178,30,66,40,-20),(640,150,22,40,28,-8),(760,112,8,5,6,0)],'Rail shell')
    # The other one was sheared off half way and hangs a little.
    with core():
        rail(cinder,[(-500,-168,-40,44,70,0),(-260,-168,-52,58,84,0),(60,-172,-78,54,74,0),(190,-176,-96,40,50,0)],'Rail core')
        rail(iron,[(-640,-196,76,46,30,22),(-420,-200,50,84,58,28),(-60,-202,14,84,56,28),(30,-204,2,74,48,24)],'Rail shell')
        for x,y,l,w in ((-250,-14,170,46),(-204,-6,300,40),(-160,-30,110,36)): blade(iron if x!=-204 else fused,[(x,y+26,0),(x*1.01,y,l*.55),(x*.99,y-34,l*1.15)],[w*1.7,w*1.2,3],26,(1,.2,0),'Break')
    # A pale leaf bolted over the break of the shell, another one torn up behind.
    with core():
        shard(pale,[(258,92,-250),(172,122,-280),(150,118,-60),(196,112,20),(262,84,-90)],(.25,1,0),20,14,'Leaf')
        blade(pale,[(-236,80,-330),(-262,190,-480),(-250,330,-640)],[190,150,4],22,(0,.8,.6),'Torn leaf')
        blade(fused,[(-170,70,-380),(-176,170,-500),(-168,250,-590)],[120,90,4],20,(0,.8,.6),'Torn leaf')
    # Between them a stack of insulators; in front of it nothing but the gap.
    with core(): rod(cinder,(0,-34,-600),(0,-34,-90),58,52,8)
    for i in range(6):
        with core() if i%2==0 else fine(): lathe(fused if i!=4 else pale,(0,-34,-580+i*78),(0,0,1),[(0,66),(10,104-i*3),(26,104-i*3),(44,66)],12,'Insulator')
    with core():
        for z in (-470,-190): blade(iron,[(-190,-70,z),(0,-104,z+20),(190,-70,z)],[90,120,90],60,(0,.2,1),'Yoke')
    lathe(ground,(0,-34,-92),(0,0,1),[(0,60),(20,60),(44,30),(120,16),(150,3)],8,'Electrode')
    # What burns: an uneven line on the inner edge of each rail, and one spark that found its way across.
    def line(points,lit,w): ember(sodium,points,lit,w)
    line([(98,8,-60),(96,14,240),(108,6,480),(118,-2,640)],((0,.34),(.39,.43),(.52,.97)),28)
    line([(-108,-26,-110),(-112,-46,60),(-126,-62,180)],((.05,.55),(.74,.95)),24)
    line([(286,50,-420),(286,46,130),(282,30,240),(256,20,500)],((.02,.30),(.36,.39),(.66,.94)),15)
    with fine():
        cable(cinder,[(96,-20,300),(20,-110,280),(-80,-150,230),(-160,-120,180)],12,4)
        for z in (40,190,400): lathe(ground,(108,-14,z),(-1,0,0),[(0,18),(22,18),(22,28),(32,28),(32,12)],7,'Contact')
        for i in range(7): blade(ground if i==3 else fused,[(262,50,250+i*30),(224,92-i*2,250+i*30),(150,90-i*2,250+i*30)],[14,20,12],18,(0,0,1),'Cooling rib')
        for i in range(5): blade(fused,[(-284,46-i*4,-330+i*40),(-226,108-i*5,-330+i*40),(-150,108-i*5,-330+i*40)],[14,20,12],20,(0,0,1),'Cooling rib')
    bared(cinder,[(236,104,-20),(272,62,30),(246,92,96),(196,106,70)],(.4,.9,0),6)
    for s in (-1,1): loom(cinder,fused,[(s*120,-110,-420),(s*70,-210,-280),(s*130,-120,-90)],3 if s>0 else 2,16,(s*14,-10,0))
    # Below the yoke: a dark lens in a square housing, and the torn plate that covered it.
    with core(): hull(iron,[(-250,60,80,0,-320),(-210,104,150,0,-320),(-120,120,190,0,-320),(-60,90,150,0,-320)],9,.7,'Housing')
    lens(fused,cinder,(0,-170,-150),(0,-.3,1),66,34,14)
    with core(): torn(iron,[(-300,112,176,0,-330),(-200,136,204,0,-326),(-130,142,212,0,-326)],.9,5.6,(80,10,60,150,20,110,30),7,18,name='Skirt')
    # Two straight electrodes hang under it, long and short like the rails, and one dead line.
    for j,(x,z,l,m) in enumerate(((78,-300,800,shelled),(-78,-330,470,iron))):
        on_node(f'prong{j+1}',(x,1130,z),0,dict(type='swing',axis=[1,0,0],speed=round(1.1+.23*j,2),amplitude=.07))
        pin(fused,0,0,0,40,90,'x',8,'Hinge')
        with core():
            hull(m,[(-l*.46,22,30,0,0),(-l*.40,40,52,0,0),(-60,44,56,0,0),(26,30,38,0,0)],8,.7,'Sleeve')
            blade(ground if j==0 else fused,[(0,-l*.42,0),(0,-l*.7,0),(0,-l,-10)],[58,46,3],26,(0,0,1),'Prong')
        with fine():
            for k in range(3): lathe(fused,(0,-l*.45-k*30,0),(0,-1,0),[(0,30),(6,46),(16,46),(22,30)],8,'Insulator')
            cord(cinder,(-34,0,30),(-20,-l*.44,34),11,(-24,0,40))
    on_node('line',(0,1120,-430),0,dict(type='swing',axis=[1,0,0],speed=1.63,amplitude=.14))
    with core(): cable(cinder,[(0,20,0),(16,-160,-20),(-10,-330,10),(10,-500,-24)],19,4)
    with fine():
        for k in (-1,1): rod(ground,(10,-494,-24),(10+k*20,-548-k*8,-30),6,2,4)

publish(dict(sodium_arc_drone=arc_drone))
