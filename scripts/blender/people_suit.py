"""The deck suit: one worn pressure suit for all people of the Outposts, on top of people_bench.py.

Rubberised coverall, bellows at the joints, a chest shell with a neck ring, a sealed helmet. Nobody shows a face. Each
job changes the helmet, a few shells and carries one clear tool; the rest is the same suit, patched in other places.
The people are baked like the enemies (figure_bake.py), so screws, seams, folds and chips lie in the maps.
"""
exec(Path(__file__).with_name('figures_blades.py').read_text())
exec(Path(__file__).with_name('figures_warden.py').read_text())

# Values of the palette of Outpost-04 (`projection_sanctuary` in zonePalettes.ts) or a shade of one.
ink=paint('Suit rubber','2b3036',.8,.02)
# At the stations of Outposts II to V the coverall takes the colour of the Sector.
inkcloth=dye('Suit cloth','4a5157',.94,0)
sector=dye('Sector plate','59626a',.5,.12)
graphite=paint('Suit plate','4a5157',.5,.3)
porcelain=paint('Suit shell','757e86',.44,.1)
chalk=paint('Pale suit shell','9aa3ab',.5,.06)
gunnickel=paint('Worn steel','5d656c',.42,.8)
nickel=paint('Chipped steel','9aa3ab',.34,.85)
rosy=paint('Rose stencil','8a4459',.6,.05)
visor=paint('Black visor','2b3036',.16,.1)
teal=paint('Suit light','2fcabd',.3,0,.55)
# One light per person, from the same palette: its lamp, its rose, its pale metal.
roselight=paint('Rose light','a9506c',.3,0,.8)
coldlight=paint('Pale light','9aa3ab',.3,0,.7)
# Two or three hard shells per person are polished, so that a lamp travels over them when the person moves. The far version
# has no maps that break the streak and stays a little rougher.
def gloss(name,colour): return paint(name,colour,.135,0),paint(name+' far',colour,.32,0)
def shine(pair): return pair[1 if crowd else 0]
smooth=gloss('Polished suit plate','4a5157')
smooth_shell=gloss('Polished suit shell','757e86')
smooth_chalk=gloss('Polished pale shell','9aa3ab')

def gear(at,parent='chest'):
    """What is made next hangs from the point `at` and swings a little late (people/sway.ts). One such part per person."""
    body['gear']=dict(at=list(at),on=parent)
    on('gear')

def strap(m,at,length,w=44,back=-30,t=12):
    """A loose webbing end with a steel tongue."""
    x,y,z=at
    with core(): ribbon(m,[(x,y,z),(x+6,y-length*.5,z+back),(x-8,y-length,z+back*.6)],[w,w,w*.9],t,(1,0,0),'Loose strap')
    with fine(): block(gunnickel,x-8,y-length-14,z+back*.6,w*1.1,34,t+8,4,0,'Tongue')

def suit_leg(side,k=1,plate=graphite,cap=porcelain,patch=None):
    """Loose coverall, a bellows above and below the knee cap, a tall boot. Nothing crosses hip or knee."""
    on('upperleg',side)
    with core(): loft(inkcloth,[(62,72*k,88*k,-18,-2),(-20,92*k,110*k,-6,0),(-130,92*k,108*k,0,2),(-250,88*k,102*k,2,4),(-352,84*k,98*k,4,7),(-392,60*k,70*k,5,8),(-474,56*k,64*k,7,10)],11,3,5,name='Thigh')
    with core(): shell(plate,[(-300,86*k,100*k,6,8,.2,1.7),(-210,97*k,113*k,5,4,-.1,2.1),(-90,99*k,115*k,2,0,.1,2.0)],0,0,6,15,name='Thigh plate')
    if patch: shell(patch,[(-330,90*k,104*k,3,6,-.62,.1),(-236,95*k,109*k,2,4,-.7,.02)],0,0,3,8,name='Patch')
    on('lowerleg',side)
    with core(): loft(ink,[(46,54*k,62*k,0,2),(-20,60*k,68*k,0,0),(-90,56*k,66*k,0,-6),(-150,58*k,70*k,0,-12)],9,name='Knee bellows')
    with core(): hull(cap,[(-86,34*k,24*k,0,44*k),(-30,56*k,40*k,0,42*k),(34,54*k,36*k,0,40*k),(66,30*k,18*k,0,38*k)],9,.8,'Knee cap')
    with core(): loft(inkcloth,[(-100,72*k,84*k,0,-8),(-180,84*k,98*k,0,-14),(-262,80*k,94*k,1,-18),(-284,62*k,72*k,1,-18)],10,3,5,name='Shin')
    # The boot: a shaft with a hard front, a blunt toe, a thick sole.
    with core():
        loft(ink,[(-585,48*k,122,3,30),(-548,47*k,116,3,26),(-508,44*k,82,3,2),(-462,44*k,56*k,3,-20),(-300,60*k,68*k,1,-20),(-262,66*k,74*k,1,-19),(-240,60*k,68*k,1,-19)],10,box=.86,name='Boot')
        loft(gunnickel,[(-598,54*k,130,3,30),(-574,56*k,133,3,30)],10,box=.8,name='Sole')
        shell(plate,[(-486,48*k,64*k,2,-14,-1.0,1.0),(-380,60*k,74*k,1,-18,-1.25,1.25),(-280,66*k,80*k,1,-18,-.9,.9)],0,0,6,13,name='Shin plate')
    with fine(): hull(plate,[(-572,48*k,46,3,112),(-540,44*k,42,3,106),(-520,28*k,26,3,92)],8,.8,'Toe cap')

def suit_body(k=1,belly=0,front=porcelain,low=0,back=graphite):
    """Pelvis, a waist of rings, and the chest shell with the ring that holds the helmet."""
    on('hips')
    with core(): loft(inkcloth,[(968,84*k,74,0,0),(1020,132*k,104+belly*.4,0,0),(1090,162*k,126+belly*.7,0,belly*.2),(1190,136*k,106+belly*.8,0,belly*.3)],12,3,name='Seat')
    with core(): shell(graphite,[(1010,142*k,114+belly*.5,0,2,-.4,.4),(1072,166*k,134+belly*.7,0,belly*.2,-.62,.62),(1120,162*k,132+belly*.8,0,belly*.25,-.7,.7)],0,0,5,14,name='Apron plate')
    with core(): loft(gunnickel,[(1130,160*k,126+belly*.85,0,belly*.25),(1166,156*k,124+belly*.85,0,belly*.28)],12,name='Belt ring')
    on('spine')
    with core(): loft(ink,[(1150,138*k,104+belly*.8,0,belly*.3),(1192,158*k,122+belly,0,belly*.35),(1220,142*k,106+belly*.9,0,belly*.35),(1266,160*k,124+belly,0,belly*.35),(1294,142*k,106+belly*.8,0,belly*.3),(1336,160*k,122+belly*.8,0,belly*.3),(1364,144*k,106+belly*.5,0,belly*.2),(1450,146*k,102,0,0)],11,name='Waist bellows')
    on('chest')
    with core(): loft(inkcloth,[(1392,138*k,98,0,0),(1500,166*k,114,0,-6),(1640,186*k,120,0,-14),(1726,160*k,100,0,-20),(1772,104*k,80,0,-18)],12,3,name='Coverall')
    # The shell is cut away under one arm, and its lower rim is not level.
    with core(): shell(front,[(1424+low,120*k,118+belly*.4,0,6,-.75,.85),(1500,166*k,136+belly*.3,0,4,-1.05,1.2),(1620,190*k,140,0,-6,-1.15,1.25),(1706,172*k,122,0,-14,-1.0,1.05),(1750,130*k,102,0,-14,-.8,.8)],0,0,9,20,name='Chest shell')
    with core(): shell(back,[(1470,164*k,118,0,-10,2.05,4.23),(1610,190*k,132,0,-18,1.95,4.33),(1730,158*k,108,0,-22,2.1,4.18)],0,0,7,18,name='Back')
    with core(): lathe(gunnickel,(0,1748,-14),(0,1,.10),[(-10,112),(6,126),(34,126),(48,108)],14,'Neck ring')
    with core(): loft(ink,[(1756,92,88,0,-10),(1800,82,82,0,-4),(1850,74,78,0,2)],9,name='Neck bellows')

def suit_arm(side,k=1,cap=porcelain,cuff=graphite,patch=None):
    on_arm('upperarm',side)
    with core(): loft(inkcloth,[(62,40*k,50*k,-18,0),(24,60*k,66*k,-4,0),(-90,62*k,68*k,0,0),(-220,56*k,62*k,0,0),(-300,52*k,58*k,0,0),(-352,44*k,50*k,0,0)],9,3,5,name='Sleeve')
    with core(): hull(cap,[(-128*k,40*k,60*k,40*k,0,0,0),(-70*k,74*k,86*k,22*k,0,-4,-16*k),(16,86*k,92*k,8*k,0,0,8),(66*k,64*k,68*k,-6*k,0,0,18*k),(88*k,22*k,26*k,-26*k,0,0,6)],10,.84,'Shoulder')
    if patch: shell(patch,[(-262,64*k,70*k,0,0,.3,1.9),(-176,68*k,74*k,0,0,.2,2.0)],0,0,4,8,name='Patch')
    on_arm('lowerarm',side)
    with core(): loft(ink,[(30,46*k,50*k,0,0),(-14,56*k,60*k,0,0),(-52,48*k,52*k,0,0),(-86,56*k,60*k,0,0),(-120,48*k,52*k,0,0)],9,name='Elbow bellows')
    with core(): hull(cuff,[(-108,50*k,54*k,0,0),(-140,60*k,64*k,2,0),(-236,54*k,58*k,0,0),(-280,58*k,62*k,0,0),(-296,48*k,52*k,0,0)],10,.86,'Cuff')
    with core(): loft(ink,[(-286,40*k,48*k,0,0),(-330,30*k,48*k,0,0),(-366,22*k,44*k,-4,0)],8,box=.8,name='Glove')
    for j in range(3): 
        z=(j-1)*28
        with core() if j==1 else fine(): ribbon(ink,[(8,-352,z),(2,-398,z),(-24,-420,z),(-44,-398,z)],[26,25,23,18],22,(0,0,1),'Finger')
    with fine(): ribbon(ink,[(-8,-312,40),(-24,-352,52),(-42,-382,38)],[24,22,16],20,(0,0,1),'Thumb')

def helm(m=porcelain,crown=porcelain,wide=1,deep=1,top=0):
    """The sealed helmet all others start from: a low dome over a dark inner shell, wider than a head and pushed a
    little forward. `top` raises the dome."""
    on('head')
    with core(): hull(ink,[(1808,70*wide,76*deep,0,10),(1862,98*wide,108*deep,0,14),(1950,106*wide,122*deep,0,12),(2010,100*wide,118*deep,0,8)],11,.94,'Inner helmet')
    with core(): hull(crown,[(1966,116*wide,134*deep,0,8,26,-24),(2024+top*.6,118*wide,136*deep,0,4,14,-6),(2074+top*.9,102*wide,120*deep,0,-2),(2108+top,70*wide,86*deep,0,-6),(2122+top,26*wide,34*deep,0,-8)],14,.95,'Helmet')
    with core(): shell(m,[(1818,96*wide,104*deep,0,2,1.7,4.58),(1890,116*wide,130*deep,0,6,1.45,4.83),(1990,118*wide,136*deep,0,6,1.5,4.78)],0,0,8,14,name='Nape')

def filters(m,s,at,axis,r=34,l=60):
    """A round canister on a hose fitting."""
    with core(): lathe(m,at,axis,[(0,r*.72),(10,r),(l,r),(l+6,r*.8)],10,'Filter')
    with fine(): lathe(gunnickel,Vector(at)+Vector(axis).normalized()*(l+2),axis,[(0,r*.66),(8,r*.5)],8,'Grille')

def slate(m,w,h,back=graphite,lines=4,lit=True):
    """A thick reading plate in the frame of hold(): a dark pane in a worn frame, one line still lit."""
    with core(): block(back,0,0,0,w,h,24,8,0,'Slate')
    with core(): block(visor,0,4,13,w*.82,h*.76,5,2,0,'Pane')
    with fine():
        for j in range(lines): block(m,-w*.1+(j%3)*9,h*.24-j*h*.13,17,w*(.5-.09*(j%3)),6,4,0,0,'Line')
        block(gunnickel,w*.36,-h*.4,15,w*.18,16,12,3,0,'Clasp')
    if lit: ember(teal,[(-w*.32,-h*.24,17),(w*.3,-h*.24,17)],((0,.45),(.6,.75)),7)

def torn_cable(m,points,r=12):
    """A line that ends in the open: its core stands out of the sleeve."""
    cable(m,points,r,4,1)
    a,b=Vector(points[-2]),Vector(points[-1])
    d=(b-a).normalized()
    with fine():
        for k in (-1,1): rod(nickel,b-d*4,b+d*r*2.6+Vector((k*r*.7,k*r*.3,0)),r*.3,r*.16,4)

def tank(m,x,y0,y1,z,r,cap=gunnickel):
    with core(): lathe(m,(x,y0,z),(0,1,0),[(0,r*.55),(18,r*.9),(34,r),(y1-y0-46,r),(y1-y0-18,r*.82),(y1-y0,r*.4)],11,'Vessel')
    with fine():
        lathe(cap,(x,y1-4,z),(0,1,0),[(0,r*.3),(26,r*.3),(32,r*.44),(46,r*.44)],7,'Valve')

def publish_deck(recipes):
    """Full and crowd version of each person, as figure-<id>.json for figure_bake.py and scripts/forge-people.mjs."""
    global crowd
    import sys
    only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for key in only or recipes:
        made={}
        for crowd in (False,True):
            recipes[key](key)
            arms={('left' if s>0 else 'right'):[[p.x*s,p.y,p.z] for p in pts] for s,pts in body['arms'].items()}
            made['crowd' if crowd else 'parts']=cast((key,crowd),700 if crowd else LIMIT)
            hung=body.get('gear')
        (cache/f'figure-{key}.json').write_text(json.dumps(dict(made,arms=arms,gear=hung,dyed=sorted(dyed)),separators=(',',':')))
