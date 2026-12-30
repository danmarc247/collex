"""Plain limbs for the bodies of Sectors IV, V and the finale. Loaded after figures.py.
Each function builds the closed core of a limb; the body files hang plates, cloth and wear on it.
"""

def boot(m,sole,w=44,toe=172,heel=-72,high=62):
    """Origin at the ankle, 135 above the floor."""
    mid,half=(toe+heel)/2,(toe-heel)/2
    loft(m,[(-122,w,half,2,mid),(-86,w*.98,half*.95,2,mid-5),(-52,w*.86,half*.66,1,mid-34),(-8,w*.74,w*.98,0,-4),(high,w*.72,w*.86,0,0)],10,0,7,.8,'Boot')
    loft(sole,[(-135,w*1.06,half*1.03,2,mid),(-116,w*1.08,half*1.05,2,mid)],10,0,7,.8,'Sole')

def leg(side,cloth,shin,hinge,thigh=78,calf=50,fold=2):
    """Thigh, knee joint and shin. Ends on the lower leg."""
    on('upperleg',side)
    loft(cloth,[(52,thigh*.8,thigh*.95,-14,0),(-20,thigh,thigh*1.14,-4,0),(-190,thigh*.88,thigh,2,2),(-380,thigh*.66,thigh*.76,5,8),(-452,thigh*.62,thigh*.7,7,10)],10,fold,name='Thigh')
    on('lowerleg',side)
    lathe(hinge,(-calf*.95,0,0),(1,0,0),[(0,calf*.62),(8,calf*.8),(calf*1.9-8,calf*.8),(calf*1.9,calf*.62)],10,'Knee joint')
    loft(shin,[(-22,calf*.86,calf*.94,0,0),(-120,calf*1.02,calf*1.22,0,-12),(-260,calf*.82,calf*.92,1,-12),(-410,calf*.6,calf*.68,2,-20),(-458,calf*.62,calf*.7,3,-26)],9,name='Shin')

def upper_arm(side,cloth,hinge,r=46,fold=2):
    """Shoulder joint and upper arm. Ends on the upper arm."""
    on('upperarm',side)
    lathe(hinge,(-r,0,0),(1,0,0),[(0,r*.7),(10,r),(r*1.4,r),(r*1.7,r*.7)],10,'Shoulder joint')
    loft(cloth,[(26,r*.95,r*1.04,0,0),(-70,r,r*1.1,0,0),(-210,r*.82,r*.9,0,-4),(-314,r*.68,r*.76,0,-9)],9,fold,name='Upper arm')
