"""Sector V, the Masked Wraith: four in one coat. Two arms swing, three more hang on the same shoulders and come in late. They could
not agree on a face, so four pieces of four masks stand around an empty hood. Loaded by principals.py.
"""
def wraith(key):
    # Values of the Zone palettes of Sector V, or the same hue lighter or darker. One amber ember.
    coat=paint('Coat cloth','363b42',.95,0)
    blue=paint('Midnight cloth','323e54',.94,0)
    ashen=paint('Ash cloth','34383d',.95,0)
    soot=paint('Rubber','17181b',.86,.02)
    steel=paint('Blue steel','5d7393',.5,.5)
    slate=paint('Slate plate','6a7078',.6,.3)
    wet=paint('Wet steel','4a5058',.24,.7)
    pale_=paint('Bare steel','a6a8b0',.4,.8)
    glaze=paint('Grey glaze','aeb6bf',.5,.04)
    sinew=paint('Dry sinew','5d656e',.7,.1)
    seam_=paint('Amber ember','b98d50',.3,0,1)
    principal(key)
    carcass(soot,slate,sinew,.92,1.0,6,skip=((1,1),(4,-1)))
    column(pale_,[(0,1460,-112),(0,1540,-122),(0,1620,-130),(0,1700,-130)],(26,34),slate,110)
    on('hips')
    # The coat: long tails with gaps, open in front, longest behind.
    rows=[(1180,92,74,-10),(900,170,146,-34),(600,232,214,-66),(300,276,272,-100),(110,300,310,-130)]
    n=(.62,.98,1.34,1.72,2.1,2.5,2.9,3.3,3.72,4.1,4.5,4.9,5.28,5.64)
    hard.ribbons(coat,rows,n,(70,88,92,86,104,96,110,104,98,100,90,94,84,66),(.56,.84,.7,.96,.8,1,.9,1,.82,.98,.72,.9,.66,.5),lambda j:(blue,coat,ashen,coat,blue)[j%5],10)
    with fine():
        for a,l in ((.3,520),(1.5,700),(4.6,640),(5.95,460)): cable(sinew,[(96*sin(a),1150,76*cos(a)),(150*sin(a),1150-l*.5,130*cos(a)-20),(170*sin(a),1150-l,170*cos(a)-40)],8,5,2)
    on('chest')
    # Four shoulders in one coat: broken plates, each at its own height.
    for s,m,h in ((1,steel,0),(-1,slate,-46)): shard(m,[(s*14,1716+h*.4,82),(s*120,1770+h,46),(s*212,1690+h,16),(s*140,1560+h,76),(s*30,1540+h,100)],18,'Breastplate')
    pauldron(1,(slate,steel),120,1930,300,220,150,(-30,90),90,pale_)
    pauldron(-1,(steel,slate),120,1872,280,190,150,(40,76),10,pale_)
    for i,(x,y,d,l,w,m) in enumerate(((90,1760,(.62,.62,-.5),420,92,steel),(150,1680,(.96,.14,-.4),520,96,slate),(-100,1740,(-.86,.4,-.5),560,96,slate),(-140,1640,(-.98,-.14,-.36),400,84,steel))):
        fragment(m,(x,y,-150),d,l,w,18,(0,.5,-1),i+1,pale_ if i%2 else None)
    for a,l,w,m in ((2.3,560,130,blue),(2.75,820,150,coat),(3.2,700,140,ashen),(3.65,860,150,coat),(4.05,520,120,blue)):
        s,c=sin(a),cos(a)
        blade(m,[(110*s,1830,90*c-30),(230*s,1700,170*c-40),(280*s,1800-l*.6,230*c-60),(290*s,1800-l,260*c-90)],[w*.8,w,w*.8,5],11,(c,0,-s),'Mantle')
    # The hood: high walls around nothing.
    for pts,m in (([(40,1760,110),(150,1790,40),(172,1980,-40),(130,2046,-90),(92,1900,60)],coat),([(-40,1760,110),(-92,1880,60),(-124,1990,-80),(-166,1930,-30),(-146,1790,40)],blue),([(-130,1780,-120),(-140,1950,-120),(-20,2030,-170),(120,2000,-130),(130,1780,-120)],ashen)): shard(m,pts,18,'Hood')

    on('head')
    sink(14,44)
    hull(soot,[[(x*70,1770,40+z*50) for x,z in ((-1,-.6),(0,-1),(1,-.6),(.8,.6),(0,1),(-.8,.6))],[(x*66,1960,10+z*56) for x,z in ((-1,-.6),(0,-1),(1,-.6),(.8,.6),(0,1),(-.8,.6))],[(x*30,2010,-20+z*30) for x,z in ((-1,-.6),(0,-1),(1,-.6),(.8,.6),(0,1),(-.8,.6))]],'Hollow')
    # Four pieces of four masks. They stand off the hollow, at four distances and four angles.
    shard(glaze,[(12,1896,150),(78,1900,104),(96,1960,60),(60,2030,30),(18,2010,80)],14,'Mask piece')
    shard(slate,[(-6,1902,132),(-20,2036,56),(-70,2010,26),(-92,1940,70)],14,'Mask piece')
    shard(sinew,[(20,1752,150),(80,1800,110),(92,1870,96),(24,1872,162)],14,'Mask piece')
    shard(pale_,[(-14,1700,160),(-10,1868,172),(-66,1874,122),(-84,1800,100),(-46,1730,130)],14,'Mask piece')
    blade(seam_,[(-70,1888,106),(-30,1886,140),(8,1884,148),(38,1886,128)],[3,13,16,3],20,(0,1,0),'Ember')
    for x,y,z,b in ((90,1930,70,(130,1890,20)),(-84,1840,86,(-124,1870,10))): rod(pale_,(x,y,z),b,5,5,5)

    def needles(m,y,length,count=3,w=16):
        for j in range(count):
            z=(j-(count-1)/2)*w*1.9
            horn(m,[(2,y,z),(16,y-length*.34,z*1.4),(4,y-length*.7,z*1.7+20),(-30,y-length*(1-.1*abs(j-1)),z*1.8+70)],[w*.55,w*.6,w*.4,1.4],5,'Needle')
    for side in (1,-1):
        yoke(side,soot,None,40,100,1640)
        shoulder_arm(side,soot,wet,42)
        for x,z,l,m in ((44,-20,330,coat),(20,50,260,blue)): blade(m,[(x*.4,50,z),(x,-90,z*1.1),(x*1.3,-90-l,z*1.5)],[96,104,5],11,(0,0,1) if x>30 else (1,0,0),'Sleeve')
        on('lowerarm',side)
        pin(wet,0,0,0,30,84,'x',9,'Elbow')
        horn(soot,[(4,6,0),(10,-130,4),(4,-330,0)],[32,38,24],7,'Forearm')
        shell(steel if side>0 else slate,[(-270,40,48,0,0,.5,2.6),(-120,54,62,0,0,.1,3.0),(30,56,66,0,0,.6,2.5)],0,1,6,13,True,'Vambrace')
        horn(sinew,[(-26,-10,-20),(-34,-160,-26),(-14,-310,-6)],[12,9,10],5,'Forearm bone')
        if side>0:
            # The left hand is one long splinter.
            blade(steel,[(10,-250,-20),(20,-460,0),(12,-760,50),(-10,-960,110)],[34,70,54,3],20,(0,.1,1),'Splinter')
            blade(pale_,[(14,-440,34),(14,-740,78),(-10,-950,112)],[4,12,2],14,(0,.1,1),'Ground edge')
        else: needles(pale_,-326,360,4)
    # The arms of the others. They hang on the collar bones: they follow, a little later than the two in front.
    def late(side,root,elbow,wrist,tip,r,m,cloth_):
        on('shoulder',side)
        pin(wet,*root,r*1.15,r*2.2,'z',8,'Joint')
        horn(soot,[root,tuple(Vector(root).lerp(Vector(elbow),.5)+Vector((0,14,0))),elbow],[r,r*1.1,r*.75],7,'Late arm')
        lathe(wet,tuple(Vector(elbow)-Vector((0,0,r))),(0,0,1),[(0,r*.7),(r*.3,r),(r*1.7,r),(r*2,r*.7)],9,'Joint')
        horn(soot,[elbow,tuple(Vector(elbow).lerp(Vector(wrist),.5)+Vector((10,0,0))),wrist],[r*.8,r*.95,r*.6],7,'Late arm')
        a,b=Vector(elbow),Vector(wrist)
        blade(m,[tuple(a+Vector((r*1.1,30,0))),tuple(a.lerp(b,.5)+Vector((r*1.4,0,10))),tuple(b+Vector((r,0,0)))],[r*1.2,r*1.9,r*.5],12,(0,.4,1),'Arm plate')
        if cloth_: blade(cloth_,[root,tuple(Vector(root).lerp(Vector(elbow),.6)+Vector((0,-70,-20))),tuple(Vector(elbow)+Vector((10,-300,-60)))],[80,110,4],10,(.6,0,.8),'Sleeve')
        for j in range(3):
            t=Vector(tip)+Vector((0,(j-1)*26,(j-1)*30))
            horn(pale_ if j!=1 else m,[wrist,tuple(b.lerp(t,.45)+Vector((14,16,(j-1)*12))),tuple(t)],[r*.36,r*.34,1.4],5,'Needle')
    late(1,(200,1600,-70),(470,1450,70),(520,1290,330),(430,1130,520),32,steel,blue)
    late(-1,(190,1680,-80),(560,1720,-90),(690,1470,110),(690,1210,250),34,slate,coat)
    late(-1,(180,1500,-50),(380,1290,90),(330,1190,330),(210,1090,500),27,wet,ashen)
    for side in (1,-1):
        limb_leg(side,soot,soot,wet,60,42)
        cuisse(slate if side>0 else steel,62)
        on('lowerleg',side)
        greave(steel if side>0 else slate,pale_,44,120)
        on('foot',side)
        sabaton(slate,pale_,46,196,-74,66)
