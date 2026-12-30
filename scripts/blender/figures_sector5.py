"""Sector V: what is left when a signal breaks. Three bodies that walk, in the baked finish of the sculpted family.
Run blender -b -t 6 -P scripts/blender/figures_sector5.py, then figure_bake.py the same way, then
node scripts/forge-figures.mjs --skin splinter_standin void_fracture_hound meridian_enforcer. One body only: add -- splinter_standin
to both Blender commands. Its machines that fly are in figures_drones.py.

trooper   a body cut into level slices; the slices slid out behind its right shoulder and stopped there
hound     split along the back like a hull: two thick walls, and between them nothing but cords and one crack of light
enforcer  a piece of a fallen vault went through its shoulders and stayed there, taller than the body that carries it

Each has a smooth pale shell where the face should be, and white cords that still hold what came apart. Nobody is inside.
"""
from pathlib import Path
exec(Path(__file__).with_name('figures.py').read_text())
exec(Path(__file__).with_name('figures_limbs.py').read_text())
exec(Path(__file__).with_name('figures_blades.py').read_text())

# Every paint is a value of the two Zone palettes of Sector V (zonePalettes.ts) or a shade of one. The names on the left are
# those that figures_warden.py builds with.
ink=paint('Ink rubber','2c2f34',.8,.02)
inkcloth=paint('Midnight cloth','2d3441',.93,0)
porcelain=paint('Blue slate plate','4d596d',.5,.3)
chalk=paint('Ash steel','7f8a98',.5,.1)
skullcap=chalk
graphite=paint('Dull iron','4c5055',.46,.72)
gunnickel=graphite
nickel=paint('Raw steel','9fb0c6',.3,.82)
ceramic=paint('Bare ceramic','aeb6bf',.6,.02)
sinew=paint('Tensile sinew','a6a8b0',.34,.02)
amber=paint('Amber lamp','9d7844',.3,0,1)
cerulean=paint('Cerulean lamp','3f9097',.3,0,1)
# Polished parts have a twin for the crowd version, which has no map that breaks the streak of a lamp.
def gloss(name,colour,rough=.14,metal=0): return paint(name,colour,rough,metal),paint(name+' far',colour,.32,metal*.7)
def shine(pair): return pair[1 if crowd else 0]
skull=gloss('Polished ceramic','aeb6bf')
deep=gloss('Polished slate','525f74')

exec(Path(__file__).with_name('figures_warden.py').read_text())

def cords(rows,r=8):
    """White cords pulled tight between two parts. rows: (from, to, bow)."""
    for a,b,bow in rows: tendon(sinew,a,b,r,bow,4)

def layer(m,y,t,front,slide,tail,name='Slice'):
    """One level slice of a chest. front: (half width, how far it reaches forward and back). `slide` moves it. tail: (length,
    width, direction, start) of the strip that was dragged out of it behind the right shoulder; a direction of 0 is straight back.
    Returns the two outer corners of the strip."""
    w,f,b=front
    x,z=slide
    with core(): shard(m,[(x+p,y,z+q) for p,q in ((w*.35,f),(w*.92,f*.55),(w,-b*.25),(w*.6,-b),(-w*.5,-b),(-w,-b*.3),(-w,f*.3),(-w*.55,f*.9))],(0,1,0),t,5,name)
    if not tail: return None
    long,wide,way,start=tail
    d,c=Vector((-sin(way),0,-cos(way))),Vector((-cos(way),0,sin(way)))
    root=Vector((x+start,y-t*.12,z-b*.45))
    at=lambda u,v:root+d*(long*u)+c*(wide*v)
    with core(): shard(m,[at(0,-.5),at(.62,-.5),at(.66,-.18),at(1,-.24),at(.95,.5),at(.4,.5),at(.36,.62),at(0,.6)],(0,1,0),t*.76,4,name)
    return at(.95,.5)-Vector((0,t*.4,0)),at(1,-.24)-Vector((0,t*.4,0)),at(.4,.5)-Vector((0,t*.4,0))

def blank_head(cut,slip,lit,tip=.1,hollow=False):
    """A smooth shell without a face, cut level. The upper part slid aside; the gap is all it sees with. `hollow`: it slid so far
    that one looks down into the head, and there is nothing."""
    global frame
    on('head')
    carry(44,58,(.94,1.0,.98),tip)
    with core(): hull(ink,[(1770,42,62,0,44),(1850,62,92,0,28),(cut-60,72,104,0,18),*([] if hollow else [(2010,72,100,0,0)])],10,.95,'Skull')
    pale=shine(skull)
    with core(): hull(pale,[(1752,22,28,0,112),(1782,48,62,0,82),(1836,72,102,0,48),(1900,90,124,0,28),(cut-14,97,131,0,18),(cut-12,82,114,0,18),*([(cut-70,70,100,0,18)] if hollow else [])],14,.94,'Lower shell')
    level=frame
    frame=level@Matrix.Translation(Vector(slip))
    with core(): hull(pale,[(cut+14,72,100,0,16),(cut+18,97,133,0,16),(max(1984,cut+34),94,129,0,8),(2026,80,111,0,-6),(2054,50,74,0,-18),(2064,20,32,0,-26)],14,.94,'Upper shell')
    # The left temple broke away; under it the shell is thick and layered.
    with core(): shard(graphite,[(98,cut+30,30),(94,cut+30,-50),(82,2030,-60),(66,2062,-16),(84,2020,34)],(1,.2,0),14,5,'Break')
    with fine(): shard(chalk,[(104,cut+44,8),(100,cut+44,-34),(90,2016,-40),(82,2034,-10)],(1,.2,0),8,4,'Under layer')
    frame=level
    if lit: slot(lit,(-60,cut-2,132),(-14,cut,150),17,40)

def neck_plates(rows,m1,m2):
    """Plates that overlap around the neck like tiles. rows: (y, half width, half depth, z)."""
    for i,(y,w,d,z) in enumerate(rows):
        with core() if i%2==0 else fine(): shell(m1 if i%2 else m2,[(y,w,d,0,z,-2.5,2.0),(y+46,w*.9,d*.9,0,z+8,-2.3,1.8)],0,0,8,14,name='Neck plate')

def standin(key):
    """The slices of its chest did not fall. They hang where the picture stopped."""
    figure(key)
    on('hips')
    with core(): loft(ink,[(946,40,48,0,-4),(1004,88,72,0,-4),(1086,88,70,0,-8),(1190,52,46,0,-14)],9)
    with core(): shell(porcelain,[(928,44,92,0,2,-.10,.10),(1010,98,98,0,2,-.42,.42),(1084,118,92,0,-2,-1.0,1.0),(1122,112,84,0,-4,-1.2,1.2)],0,0,8,17,name='Pelvis')
    with fine():
        for s in (-1,1): lathe(graphite,(s*98,1050,-12),(s,0,0),[(0,42),(20,40),(13,18)],8,'Hip bearing')
    ribbons(inkcloth,[(1096,104,80,-4),(930,136,110,-16),(720,160,136,-36)],(2.5,3.2,3.9),(84,96,80),(.9,1.25,1.05))
    on('spine')
    with core(): loft(ink,[(1160,48,42,0,-18),(1290,38,36,0,-22),(1440,58,46,0,-18)],8)
    for i in range(4):
        with core() if i%2==0 else fine(): lathe(nickel if i==2 else graphite,(0,1184+i*62,-20),(0,1,0),[(0,38),(8,58),(28,58),(38,38)],8,'Vertebra')
    with core(): cords([((54,1150,24),(66,1470,30),(-22,0,10)),((-50,1150,30),(-74,1470,20),(20,0,14))],8)
    with fine(): cords([((20,1150,52),(-24,1460,66),(18,0,12)),((-20,1150,50),(34,1460,60),(-10,0,10))],7)
    on('chest')
    with core(): loft(ink,[(1410,50,40,0,-14),(1520,78,56,0,-16),(1680,92,60,0,-22),(1770,66,50,0,-28)],9,name='Core')
    # Seven slices with dark between them. A strip was dragged out of five, lowest ones furthest, so that every one is seen from above.
    slices=((1446,34,(92,84,80),(22,-4),None,graphite),
        (1500,34,(114,102,94),(-16,8),(860,150,.86,-30),porcelain),
        (1556,34,(130,112,102),(28,-10),(480,124,.86,-70),chalk),
        (1614,36,(142,118,106),(-24,4),(690,158,.86,10),porcelain),
        (1674,36,(150,116,108),(24,-6),(330,130,.86,-60),graphite),
        (1732,36,(138,98,102),(-22,0),(430,138,.86,-6),chalk),
        (1786,30,(104,72,86),(14,-8),None,graphite))
    rims=[layer(m,y,t,f,q,l) for y,t,f,q,l,m in slices]
    # Raw ends of the longest ones.
    for k in (1,3):
        a,b,_=rims[k]
        d=(a-_).normalized()
        with core(): blade(nickel,[a.lerp(b,.5)-d*50,a.lerp(b,.6)+d*50,a.lerp(b,.9)+d*130],[54,40,3],18,d.cross(Vector((0,1,0))),'Raw end')
        with fine(): blade(graphite,[a-d*30,a+d*74],[30,3],12,d.cross(Vector((0,1,0))),'Raw end')
    # The one light: the torn edge of one strip.
    a,b,c=rims[3]
    ember(amber,[c+Vector((0,14,0)),a+Vector((0,14,0)),b+Vector((0,14,0))],((.02,.30),(.40,.46),(.56,.97)),18)
    # Cords from strip to strip, straight like strings.
    with core(): cords([(rims[3][1],rims[1][1],(0,0,0)),(rims[5][1],rims[3][1]-(a-c)*.45,(0,0,0))],7)
    with fine():
        for y in (1462,1576,1692): rod(nickel,(50,y,70),(50,y+40,76),7,7,5)
    with core(): loft(ink,[(1720,58,56,0,-30),(1790,48,54,0,-8),(1836,46,56,0,12)],8,name='Neck')
    neck_plates(((1802,84,86,-14),(1840,72,78,4)),porcelain,graphite)
    loom(ink,graphite,[(40,1900,-60),(66,1850,-140),(40,1740,-120)],2,13,(16,-8,6))
    blank_head(1946,(-52,4,-48),None,.10,True)
    slot(amber,(16,1908,152),(58,1916,134),13,20)
    for side in (1,-1):
        upper_arm(side,ink,graphite,38,0)
        shoulder(porcelain if side>0 else graphite,.8,9)
        with core(): shell(chalk if side<0 else porcelain,[(-280,44,52,2,-6,-.4,1.9),(-216,52,58,2,-2,-.7,2.2),(-150,48,54,2,0,-.5,2.0)],0,0,6,13,name='Upper shell')
        on('lowerarm',side)
        pin(graphite,0,0,0,32,82,'x',8,'Elbow')
        with core(): loft(ink,[(20,32,34,0,0),(-120,36,40,0,0),(-300,26,30,0,0),(-370,24,30,0,0)],8,name='Forearm')
        if side<0:
            # One long pane of raw steel; the arm is only what holds it.
            with core():
                blade(ceramic,[(28,150,-70),(40,-40,-44),(34,-330,0),(4,-680,46),(-20,-860,70)],[8,84,112,80,3],34,(0,.12,1),'Long blade')
                blade(porcelain,[(46,40,-60),(54,-160,-30),(46,-380,10)],[30,74,12],44,(0,.12,1),'Clamp')
            with fine():
                for y in (-60,-220): lathe(nickel,(62,y,-34+y*-.08),(1,0,0),[(0,16),(12,16),(12,8)],6,'Bolt')
            cords([((-16,-20,30),(10,-330,34),(-14,0,14))],7)
        else:
            gauntlet(porcelain,.84)
            talons(graphite,ink,-360,270,3,28,26)
    for side in (1,-1):
        hock_leg(side,porcelain if side>0 else graphite,porcelain if side<0 else chalk,graphite,nickel,58,36)
        claw_foot(side,ink,graphite,27,184)

def beam(m,points,w,h,up,name='Rib'):
    """A thick beam along a line with blunt corners: eight sides, `h` along `up`. w and h: one number per point."""
    p=list(map(Vector,points)); up=Vector(up); v=[]
    for k,q in enumerate(p):
        along=(p[min(k+1,len(p)-1)]-p[max(0,k-1)]).normalized()
        s=(up-along*up.dot(along)).normalized(); o=along.cross(s)
        a,b=w[k]/2,h[k]/2
        v+=[tuple(q+o*x+s*y) for x,y in (((-a,b),(a,b),(a,-b),(-a,-b)) if crowd else ((-a,b*.6),(-a*.6,b),(a*.6,b),(a,b*.6),(a,-b*.6),(a*.6,-b),(-a*.6,-b),(-a,-b*.6)))]
    part(name,m,(0,0,0),v,skin(4 if crowd else 8,len(p)))

def vault(at,r,lean,yaw):
    """A place on the fallen rib: angle from straight up, over the left shoulder, to straight down; `off` away from its middle line."""
    turn=Matrix.Rotation(yaw,3,'Y')@Matrix.Rotation(lean,3,'X')
    return lambda a,off=0,z=0:Vector(at)+turn@Vector(((r+off)*sin(a),(r+off)*cos(a),z))

def enforcer(key):
    """It was standing under the vault when the vault came down. The rib is one long curve, twice as broad as the chest."""
    figure(key)
    on('hips')
    with core(): loft(ink,[(946,58,62,0,0),(1016,112,94,0,-2),(1110,112,92,0,-4),(1214,76,64,0,-10)],10)
    with core(): shell(porcelain,[(908,60,118,0,2,-.14,.14),(1004,132,124,0,2,-.5,.5),(1088,152,116,0,0,-1.0,1.0),(1134,144,106,0,-2,-1.2,1.2)],0,0,8,21,name='Pelvis')
    torn(graphite,[(930,176,132,0,-6),(1046,174,130,0,-6),(1128,154,118,0,-6)],.95,2.6,(80,14,110,30,64),6,18,name='Tasset')
    ribbons(inkcloth,[(1110,114,92,-4),(930,156,124,-14),(690,180,154,-34)],(2.8,3.5,4.1),(110,116,90),(1,1.2,.8))
    with core(): loft(ink,[(1180,66,56,0,-12),(1300,56,50,0,-16),(1440,94,72,0,-14)],9)
    for i,m in enumerate((graphite,porcelain,graphite)):
        with core() if i!=1 else fine(): shell(m,[(1160+i*76,72+i*8,78+i*6,0,-6,-1.2,.5),(1204+i*76,86+i*8,86+i*6,0,-8,-1.5,.8),(1250+i*76,88+i*10,84+i*7,0,-8,-1.4,.6)],0,0,5,15,name='Belly plate')
    piston(graphite,nickel,(100,1150,-10),(140,1470,-20),17)
    with core(): cords([((-60,1150,44),(-120,1470,40),(14,0,20)),((70,1160,40),(110,1450,56),(-10,0,24))],10)
    on('chest')
    with core(): loft(ink,[(1400,100,78,0,-12),(1520,148,102,0,-16),(1660,172,108,0,-24),(1770,122,88,0,-30)],11,name='Core')
    cage(graphite,[(1440,1484,132,108,-14),(1508,1562,154,120,-16)],16,.14,2.5)
    with core():
        shell(porcelain,[(1590,176,130,0,-16,.10,1.3),(1700,190,128,0,-22,.06,1.35),(1784,136,100,0,-28,.22,1.0)],0,0,7,24,name='Breast')
        shell(chalk,[(1636,190,136,0,-16,-1.35,-.10),(1716,184,126,0,-22,-1.3,-.06),(1784,136,100,0,-28,-1.0,-.22)],0,0,7,24,name='Breast')
        shell(graphite,[(1450,146,112,0,-18,2.3,4.0),(1600,180,130,0,-26,2.1,4.2),(1750,150,102,0,-32,2.2,4.1)],0,0,8,20,name='Back')
    # The rib. It rises behind the left hip, stands out past the shoulder and ends broken over the head.
    at=vault((40,1610,-250),610,.16,-.20)
    line=[at(a) for a in (2.72,2.3,1.85,1.4,.95,.5,.06,-.30)]
    with core(): beam(porcelain,line,[96,150,176,190,190,180,164,120],[120,190,226,240,236,214,186,130],(0,0,1),'Vault rib')
    # Outer lining: long plates, one of them gone. The inner side is one polished strip.
    def lining(m,a0,a1,off,wide,t,n=4,name='Lining'):
        k=[a0+(a1-a0)*j/(n-1) for j in range(n)]
        v=[tuple(at(a,off+d,z)) for a in k for d,z in ((0,-wide/2),(t,-wide/2*.8),(t,wide/2*.8),(0,wide/2))]
        with core(): part(name,m,(0,0,0),v,skin(4,n))
    lining(graphite,2.5,1.72,92,210,30)
    lining(chalk,1.62,.92,96,226,36)
    lining(graphite,.36,-.12,86,186,28,3)
    lining(shine(deep),2.2,.62,-112,120,24,5)
    with fine():
        for a in (2.36,1.9,1.5,1.1,.74,.22): rod(nickel,at(a,60,-116),at(a,60,116),15,15,6)
        for a in (.84,.70,.58): beam(graphite,[at(a,96,-88),at(a,96,88)],[16,16],[22,22],(0,1,0),'Rung')
    # Broken ends: splinters that follow the curve.
    with core():
        blade(nickel,[at(-.24,40),at(-.46,54),at(-.70,20)],[120,84,3],40,(0,0,1),'Raw end')
        blade(porcelain,[at(-.22,-40,30),at(-.40,-56,44),at(-.52,-90,50)],[90,60,3],34,(0,0,1),'Raw end')
        blade(nickel,[at(2.66,30,-10),at(2.86,46,-20),at(3.02,20,-20)],[90,64,3],32,(0,0,1),'Raw end')
    ember(amber,[at(a,72,100) for a in (.92,.7,.5,.3,.1,-.1,-.26)],((.0,.30),(.38,.44),(.52,.97)),22)
    # Where it went through, the shoulder flowed around it.
    with core(): pour(shine(deep),[[(150,1760,-80,66),(260,1790,-160,66),(390,1800,-230,72),(500,1790,-250,60)],[(70,1720,-140,60),(160,1560,-210,48),(280,1380,-270,46),(410,1240,-280,40)],[(-20,1770,-110,46),(-90,1730,-120,30)]],230,'Fused')
    with core(): cords([((-120,1730,-110),at(-.12,-70),(0,0,0)),((-150,1640,-110),at(.12,-90,-30),(0,0,0))],10)
    with fine(): cords([((-60,1770,-120),at(.3,-100),(0,0,0)),((-130,1540,-120),at(2.5,-96),(0,0,0))],9)
    with core(): loft(ink,[(1700,92,80,0,-28),(1770,72,74,0,-2),(1826,58,66,0,28)],9,name='Neck')
    neck_plates(((1790,128,118,-16),(1836,104,104,6)),graphite,porcelain)
    # The head is bent forward under the weight.
    blank_head(1916,(20,0,8),amber,.26)
    for side in (1,-1):
        upper_arm(side,ink,graphite,52,0)
        shoulder(porcelain if side>0 else chalk,1.12,10)
        with core(): shell(graphite if side>0 else porcelain,[(-296,56,64,2,-6,-.5,2.0),(-222,68,76,2,-4,-.8,2.3),(-150,62,72,2,0,-.6,2.1)],0,0,6,16,name='Upper shell')
        on('lowerarm',side)
        pin(graphite,0,0,0,46,112,'x',9,'Elbow')
        with core(): loft(ink,[(20,44,48,0,0),(-120,52,58,0,0),(-300,40,46,0,0),(-360,38,46,0,0)],9,name='Forearm')
        if side<0:
            # A broken-off length of the same rib grew onto this arm: a crusher, no blade.
            with core():
                beam(porcelain,[(70,110,-130),(84,-60,-70),(76,-300,-10),(40,-560,10)],[90,128,150,140],[130,190,220,190],(0,0,1),'Rib piece')
                blade(nickel,[(30,-520,-50),(10,-680,-60),(0,-790,-40)],[90,64,3],36,(0,0,1),'Raw end')
                blade(nickel,[(56,-520,50),(50,-640,70),(30,-720,90)],[84,56,3],34,(0,0,1),'Raw end')
            with core(): shard(chalk,[(152,30,-150),(160,40,20),(158,-260,90),(156,-420,60),(154,-330,-60),(156,-300,-110)],(1,0,0),20,10,'Lining')
            with core(): pour(shine(deep),[[(10,-40,20,60),(30,-160,20,66),(24,-300,20,56),(10,-380,10,36)]],90,'Fused')
        else:
            gauntlet(porcelain,1.2)
            with fine(): piston(graphite,nickel,(-24,-30,-44),(-16,-330,-30),12)
            talons(graphite,ink,-350,280,3,40,38)
    for side in (1,-1):
        on('upperleg',side)
        with core(): loft(ink,[(56,76,88,-10,0),(-40,90,104,0,0),(-200,74,84,3,4),(-390,54,62,6,10),(-456,54,60,7,12)],9,name='Thigh')
        thigh_shell(porcelain if side<0 else graphite,1.12)
        on('lowerleg',side)
        with core(): loft(ink,[(44,50,54,0,2),(-30,56,62,0,0),(-150,60,72,0,-22),(-320,44,50,1,-28),(-462,44,50,3,-24)],9,name='Shin')
        lathe(graphite,(-66,0,0),(1,0,0),[(0,54),(132,54)],9,'Knee joint')
        shin_shell(porcelain if side>0 else graphite,chalk,1.34)
        on('foot',side)
        with core(): loft(ink,[(-135,68,126,2,36),(-92,62,118,2,30),(-50,52,80,1,4),(66,46,54,0,0)],8,box=.8,name='Boot')
        for x in (-40,0,40):
            with core(): blade(graphite,[(x,-66,96),(x*1.08,-82,162),(x*1.16,-130,200)],[36,34,10],40,(1,0,0),'Toe')

def hound(key):
    """Split along the spine, and still running. In this standing pose up is forward: the back lies at -z, the belly at +z."""
    figure(key,short=('rig_medium','anim_hound'))
    on('hips')
    with core(): loft(ink,[(330,46,44,0,-26),(430,84,82,0,-28),(560,86,88,0,-24),(640,70,70,0,-20)],8,name='Pelvis')
    for s in (-1,1):
        with core(): shell(porcelain if s>0 else chalk,[(396,98,104,0,-30,*sorted((s*.9,s*2.7))),(500,120,118,0,-30,*sorted((s*.8,s*2.8))),(612,102,106,0,-26,*sorted((s*1.0,s*2.7)))],0,0,6,17,name='Hip shell')
    # No tail of joints: two torn ends of the same crack, side by side.
    with core():
        blade(nickel,[(30,400,-110),(56,280,-220),(70,150,-300),(64,50,-344)],[60,70,40,3],20,(1,0,0),'Torn end')
        blade(porcelain,[(-34,400,-110),(-64,290,-210),(-84,180,-270)],[56,56,3],20,(1,0,0),'Torn end')
    on('chest')
    with core(): loft(ink,[(540,56,54,0,-20),(700,66,62,0,-14),(900,88,82,0,-8),(1100,104,98,0,-6),(1240,78,80,0,-6)],8,name='Core')
    cage(graphite,[(650,690,108,104,-10),(748,790,124,116,-10),(846,892,140,126,-10),(946,992,152,132,-10)],15,.3,2.2)
    # The two halves of its back stand straight up like the walls of a split hull, sheared off square and not at the same places.
    def half(m,side,rows,t):
        """rows: (y, x at the foot, z at the foot, x at the rim, z at the rim)."""
        rows=rows[::2] if crowd and len(rows)>6 else rows
        v=[tuple(Vector(q)) for y,a,b,c,d in rows for q in ((side*a,y,b),(side*c,y,d),(side*(c+t*.8),y,d+6),(side*(c+t*1.5),y,(b+d)/2),(side*(a+t*1.2),y,b+50))]
        part('Half of the back',m,(0,0,0),v,skin(5,len(rows)))
    with core():
        half(porcelain,1,[(250,60,-120,74,-250),(420,62,-84,84,-270),(425,62,-84,88,-330),(700,64,-66,96,-346),(960,66,-60,104,-352),(965,66,-60,100,-300),(1180,64,-60,96,-306),(1300,60,-70,84,-290)],46)
        half(chalk,-1,[(520,60,-74,86,-250),(660,62,-66,94,-262),(664,62,-66,82,-170),(860,64,-60,86,-176),(864,64,-60,100,-316),(1120,66,-60,104,-330),(1240,62,-66,92,-324)],46)
    # A bare edge along each rim, as far as it is whole; where the walls were sheared off, the layers stand out.
    with core():
        blade(ceramic,[(112,440,-338),(120,700,-354),(126,950,-360)],[26,34,26],22,(1,0,0),'Bare edge')
        blade(ceramic,[(-122,880,-324),(-126,1120,-338),(-114,1230,-332)],[24,32,20],22,(1,0,0),'Bare edge')
        blade(nickel,[(96,290,-170),(104,200,-194),(100,130,-206)],[90,64,3],20,(0,0,1),'Torn end')
        blade(porcelain,[(84,280,-230),(90,190,-262)],[50,3],18,(0,0,1),'Torn end')
        blade(nickel,[(-104,560,-200),(-112,440,-236),(-108,370,-250)],[84,56,3],20,(0,0,1),'Torn end')
    with fine():
        for q in (690,740,790): blade(graphite,[(-94,q,-150),(-100,q+8,-236)],[18,8],12,(0,1,0),'Bared strut')
    # Outside, shell over shell towards the belly.
    with core():
        shell(chalk,[(960,170,146,0,-14,.8,2.0),(1080,180,150,0,-12,.7,2.1),(1210,134,118,0,-10,.8,1.9)],0,0,6,18,name='Shoulder shell')
        shell(porcelain,[(1000,172,146,0,-14,-2.0,-.7),(1110,176,146,0,-12,-2.1,-.6),(1216,130,114,0,-10,-1.9,-.8)],0,0,6,18,name='Shoulder shell')
    # The light lies at the bottom of the crack, and cords cross it.
    ember(cerulean,[(6,560,-80),(-10,700,-92),(12,840,-104),(-8,980,-112),(10,1110,-110),(0,1230,-92)],((.02,.30),(.36,.42),(.48,.80),(.87,.98)),30)
    with core(): cords([((88,610,-300),(-86,580,-230),(0,0,14)),((98,1050,-280),(-100,1010,-300),(0,0,14)),((92,1200,-270),(-96,1170,-300),(0,14,10))],9)
    with fine(): cords([((90,760,-300),(-84,720,-150),(0,0,8)),((92,820,-310),(-86,850,-160),(0,0,8)),((84,480,-250),(-70,540,-150),(0,0,8))],7)
    with core(): loft(ink,[(1200,68,68,0,-6),(1300,56,62,0,6),(1390,50,58,0,12)],8,name='Neck')
    for i,(q,r) in enumerate(((1232,104),(1284,90),(1332,78))):
        with core() if i!=1 else fine(): shell(porcelain if i%2 else graphite,[(q,r,r*1.02,0,0,1.0,5.2),(q+42,r*.86,r*.9,0,4,1.1,5.1)],0,0,8,13,name='Neck plate')
    # A long shell without a face. It split too, and the halves stand a finger apart.
    on('head')
    with core(): hull(ink,[(1352,44,90,0,30),(1404,64,140,0,44),(1462,62,136,0,34),(1506,36,92,0,8)],10,.95,'Skull')
    pale=shine(skull)
    with core():
        hull(pale,[(1398,30,170,50,72,0,0),(1430,46,206,52,66),(1476,46,196,50,46),(1518,34,140,42,18),(1540,12,70,34,-6)],11,.95,'Left shell')
        hull(porcelain,[(1398,28,150,-52,46),(1430,44,176,-54,42),(1476,44,164,-52,28),(1514,32,118,-44,6),(1534,12,60,-36,-14)],10,.95,'Right shell')
        blade(chalk,[(-54,1440,190),(-40,1430,262),(-22,1418,316)],[60,38,3],24,(0,1,0),'Raw end')
        # The jaw is one bare bar.
        blade(graphite,[(66,1370,-10),(50,1326,120),(16,1312,236)],[56,46,10],34,(0,1,.2),'Jaw')
        blade(graphite,[(-66,1370,-10),(-50,1326,110),(-16,1316,190)],[56,42,8],34,(0,1,.2),'Jaw')
    with core(): blade(porcelain,[(70,1500,0),(104,1530,-120),(120,1520,-250)],[70,56,3],22,(0,1,0),'Swept plate')
    with fine(): blade(graphite,[(-74,1494,0),(-104,1510,-90),(-112,1500,-170)],[60,44,3],20,(0,1,0),'Swept plate')
    ember(cerulean,[(-2,1536,-30),(0,1524,70),(0,1478,170)],((.1,.52),(.64,.9)),15)
    for side in (1,-1):
        on('upperarm',side)
        pin(graphite,0,0,0,52,122,'x',8,'Shoulder joint')
        with core(): loft(ink,[(30,54,56,0,0),(-120,48,52,4,0),(-250,36,40,0,4)],7,name='Upper leg')
        with core(): shell(porcelain if side<0 else graphite,[(-206,48,60,0,0,.6,2.4),(-90,76,88,0,0,-.1,3.0),(70,80,92,0,0,.2,2.9)],0,0,6,17,name='Shoulder plate')
        with fine(): piston(graphite,nickel,(-36,-10,52),(-28,-232,42),13)
        on('lowerarm',side)
        with core(): pin(graphite,0,0,0,38,100,'z',7,'Elbow')
        with core(): loft(ink,[(14,38,42,0,0),(-160,33,37,6,0),(-396,26,28,8,0)],7,name='Fore leg')
        with core(): shell(porcelain if side>0 else chalk,[(-340,38,46,6,0,-.4,2.4),(-190,50,58,6,0,-.9,2.8),(-20,50,58,2,0,-.6,2.6)],0,0,6,15,name='Fore shell')
        with core(): blade(nickel,[(36,-10,-30),(80,90,-80),(80,220,-150)],[56,44,3],18,(0,.4,1),'Elbow spur')
        with core(): block(ink,34,-418,0,112,56,100,14,0,'Paw')
        for z in (-34,0,34):
            with core(): blade(graphite,[(70,-414,z),(130,-408,z*1.3),(186,-448,z*1.5)],[32,30,3],24,(0,0,1),'Claw')
        on('upperleg',side)
        with core(): loft(ink,[(60,68,72,-6,0),(-60,64,70,0,6),(-236,38,42,0,10)],8,name='Haunch')
        with core(): shell(porcelain if side>0 else graphite,[(-200,48,58,0,8,-.2,2.3),(-70,78,88,0,4,-.5,2.7),(60,74,82,-4,0,0,2.4),(104,40,46,-8,0,.4,2.0)],0,0,7,18,name='Haunch shell')
        with fine(): piston(graphite,nickel,(30,20,-86),(16,-236,-58),15)
        on('lowerleg',side)
        pin(graphite,0,0,0,35,94,'x',7,'Knee')
        with core(): loft(ink,[(6,38,40,0,0),(-120,32,34,0,-14),(-244,30,32,0,-6)],7,name='Hind leg')
        with core() if side>0 else fine(): shell(porcelain,[(-220,40,44,0,-6,-1.2,1.2),(-120,48,52,0,-12,-1.4,1.4),(-30,46,50,0,0,-1.0,1.0)],0,0,6,14,name='Shin shell')
        # What touches the floor stays in the crowd version, or its stride slides.
        with core(): block(ink,0,-262,22,102,60,140,14,0,'Hind paw')
        for x in (-34,0,34):
            with core(): blade(graphite,[(x,-262,80),(x*1.2,-258,134),(x*1.3,-289,180)],[30,28,3],22,(1,0,0),'Claw')

publish(dict(splinter_standin=standin,void_fracture_hound=hound,meridian_enforcer=enforcer))
