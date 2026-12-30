"""Sector IV, the Ink Colossus: made of every line that was crossed out. Black strokes stand side by side as a coat, two long ones
run across the body and strike it through. One cracked white mask with a cyan cut. Loaded by principals.py.
"""
def colossus(key):
    # Values of the Zone palettes of Sector IV: ink, dark nickel, chalk. One cyan cut.
    ink_=paint('Wet ink','222326',.22,.2)
    dry=paint('Dry ink','2b2c31',.8,.05)
    violet_=paint('Violet ink','2f2b35',.7,.05)
    soot=paint('Ink rubber','18191b',.88,.02)
    nickel=paint('Dark nickel','6d7480',.42,.7)
    chalk=paint('Cracked chalk','dcdddf',.5,.02)
    seam_=paint('Cyan cut','3b83a6',.3,0,1)
    tones=(dry,ink_,violet_,dry,violet_,ink_)
    principal(key)
    carcass(soot,dry,violet_,1.24,1.2,4)
    column(nickel,[(0,1460,-128),(0,1550,-134),(0,1640,-138)],(34,40),dry,110)

    def stroke(m,x,z,lo,hi,w,t=26,lean=0,turn=0,slant=60,edge=False):
        """One line of ink: a narrow plank, both ends cut slanting. `turn`: which way its face looks."""
        c,s=cos(turn),sin(turn)
        at=lambda u,y:(x+u*c+(y-1500)*lean,y,z-u*s)
        points=[at(-w/2,lo+slant),at(w/2,lo),at(w/2,hi),at(-w/2,hi-slant)]
        shard(m,points,t,'Stroke')
        if edge: blade(nickel,[points[1],tuple((Vector(points[1])+Vector(points[2]))/2),points[2]],[4,8,4],t*1.15,(c,0,-s),'Bare edge')
    # Behind: tall strokes, a torn skyline above the shoulders.
    on('chest')
    for i,(x,lo,hi,w,l) in enumerate(((-330,1180,1760,74,.10),(-250,1020,1900,82,.06),(-164,1120,2010,88,.03),(-76,960,1880,80,0),(18,1060,2036,86,-.02),(112,980,1930,84,-.03),(204,1090,2040,82,-.05),(290,1160,1840,76,-.09),(364,1300,1700,60,-.14))):
        stroke(tones[i%6],x,-190-(i%3)*26,lo,hi,w,28,l,0,(70,-60,90)[i%3],i in (2,4,6))
    # In front the strokes hang from the shoulders and leave the middle open.
    for i,(x,z,lo,hi,w,turn,l) in enumerate(((74,150,1390,1800,70,.35,.02),(146,140,1240,1850,74,.5,.03),(222,104,1330,1820,76,.8,.05),(290,50,1200,1780,72,1.1,.06),
        (-66,150,1440,1780,66,-.35,-.02),(-138,142,1290,1840,76,-.5,-.03),(-216,106,1180,1800,74,-.8,-.05),(-286,54,1300,1770,72,-1.1,-.06))):
        stroke(tones[(i+1)%6],x,z,lo,hi,w,24,l,turn,(60,-50,80,40)[i%4],i in (1,5))
    # Struck through: two bars that do not end at the body.
    for a,b,w,m in (((-560,1950,-150),(420,1090,190),64,ink_),((600,1890,-190),(-430,1270,170),50,dry)):
        a,b=Vector(a),Vector(b)
        # They pass outside the chest, so each one bends once at the shoulder.
        k=a.lerp(b,.42)+Vector((0,40,150))
        blade(m,[tuple(a),tuple(a.lerp(k,.6)+Vector((0,14,20))),tuple(k),tuple(k.lerp(b,.6)+Vector((0,0,40))),tuple(b)],[10,w,w*1.1,w,6],34,(.5,.8,.2),'Strike')
    on('hips')
    for i,(a,l,w) in enumerate(((.52,520,86),(.95,760,92),(1.42,640,84),(1.9,820,92),(2.35,700,88),(2.8,880,96),(3.3,760,90),(3.75,850,94),(4.2,660,86),(4.68,800,90),(5.15,600,84),(5.6,720,86))):
        s,c=sin(a),cos(a)
        o=Vector((166*s,1170,122*c-20)); d=Vector((s*.13,-1,c*.13-.02)).normalized(); u=Vector((c,0,-s))
        p=[o-u*w/2+Vector((0,30,0)),o+u*w/2-Vector((0,10,0)),o+d*l+u*w/2,o+d*(l-(90 if i%2 else -50))-u*w/2]
        shard(tones[i%6],[tuple(q) for q in p],24,'Stroke')
        if i in (1,6,9): blade(nickel,[tuple(p[1]),tuple((p[1]+p[2])/2),tuple(p[2])],[4,8,4],27,tuple(u),'Bare edge')

    on('head')
    sink(10,60)
    skull=[(1730,14,170,30),(1800,56,196,-40),(1890,82,182,-90),(1980,72,140,-110),(2050,36,70,-104)]
    hard.wedge(soot,skull,'Skull')
    # A mask with nobody behind it: chalk, cracked into three, one piece is missing.
    hard.mask(chalk,skull,[(1744,.12),(1800,.98),(1858,1.02),(1874,.1)],12,16,8)
    hard.mask(chalk,skull,[(1886,.1),(1874,1.04),(1980,1),(2040,.8),(2046,.12)],15,16,8)
    hard.mask(chalk,skull,[(1846,-.12),(1868,-1.03),(1980,-1),(2026,-.7),(1996,-.12)],12,16,8)
    hard.mask(dry,skull,[(1744,-.12),(1800,-.98),(1850,-1.02),(1826,-.12)],8,16,4)
    blade(seam_,[(-30,1836,198),(-26,1890,204),(-26,1950,190),(-24,1984,170)],[3,15,12,2],24,(1,0,0),'Cut')
    for i,(x,z,lo,hi) in enumerate(((-128,-10,1720,2000),(-104,-96,1760,2040),(-20,-150,1760,2060),(84,-130,1740,2084),(134,-30,1700,1960))): stroke(tones[i],x,z,lo,hi,62,20,0,(-1.2,-.5,0,.4,1.2)[i],(40,-50,60,50,-40)[i])

    for side in (1,-1):
        yoke(side,soot,None,58,150,1650)
        on('shoulder',side)
        # Epaulettes of strokes that lie across the shoulder and jut out.
        for j,(m,y,l,z) in enumerate(((ink_,1790,330,60),(dry,1750,400,-20),(violet_,1700,350,-110),(ink_,1660,300,100))):
            l*=1 if side>0 else (.8,1.1,.9,1.15)[j]
            blade(m,[(150,y+24,z*.6),(150+l*.5,y+20,z),(150+l,y-60-j*14,z*1.3),(180+l*1.1,y-110-j*20,z*1.4)],[70,86,78,8],26,(0,.25,1),'Stroke')
        shoulder_arm(side,soot,dry,54)
        for j,(x,z,w) in enumerate(((52,20,58),(40,-46,54),(24,66,50))): shard(tones[j],[(x,40-j*20,z-w/2),(x,10-j*20,z+w/2),(x+4,-320+j*30,z+w/2),(x+4,-370+j*50,z-w/2)],20,'Stroke')
        on('lowerarm',side)
        pin(nickel,0,0,0,38,104,'x',10,'Elbow')
        horn(soot,[(0,10,0),(6,-150,6),(0,-330,0)],[44,48,32],8,'Forearm')
        # Hands of strokes: planks that thin out to needles. The left arm reaches the shin.
        k=1.18 if side>0 else .92
        for j,(x,z,l,w) in enumerate(((44,-50,560,60),(54,6,700,66),(40,60,620,58),(-30,34,470,48),(-34,-30,520,46))):
            blade(tones[(j+(side<0))%6],[(x,70-j*24,z),(x*1.05,-180,z*1.1),(x*.9,-l*k*.72,z*1.35+20),(x*.3,-l*k,z*1.5+60)],[w*.8,w,w*.7,3],22,(0,0,1),'Stroke')
        blade(nickel,[(66,-140,40),(62,-430*k,42),(20,-690*k,66)],[4,9,2],14,(0,0,1),'Bare edge')
    for side in (1,-1):
        limb_leg(side,soot,soot,nickel,84,58)
        for j,(x,z,w) in enumerate(((58,50,66),(-20,86,70),(74,-40,60))): shard(tones[j+1],[(x-w/2,20,z),(x+w/2,-20,z-10),(x+w/2-6,-380-j*24,z-4),(x-w/2,-430+j*20,z)],22,'Stroke')
        on('lowerleg',side)
        for j,(x,z,w,hi) in enumerate(((4,74,70,120),(56,20,62,60),(-52,16,58,30),(20,-86,66,90))): shard(tones[j+(side>0)],[(x-w/2,hi-40,z),(x+w/2,hi,z),(x*.8+w/2,-440,z*.86),(x*.8-w/2,-400,z*.86)],24,'Stroke')
        on('foot',side)
        sabaton(dry,nickel,62,214,-96,70)
