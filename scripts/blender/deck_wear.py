"""Sheared coolant return and loose service loop. Face into the room along +Z."""
fault_glass = paint('Aged phosphor','ffc487',.29,.08,1.35)
fault_ice = paint('Spent cathode','87d7cc',.23,.09,1.2)
for v in range(2):
    begin('service_drop'+str(v))
    hand = 1 if v else -1
    def line(m, points, bore):
        hose(m,[(x*hand,y,z) for x,y,z in points],bore,6)
    # A missing clamp leaves the jacket bent and the inner copper line exposed.
    for x in [-315,315]:
        block(iron,x,1110,-66,72,322,108)
        block(zinc,x,1180,6,56,126,56)
    line(oxide if v else zinc,[(-440,1175,10),(-196,1175,10),(-129,1128,23),(-115,1034,37),(-72,963,50)],43)
    pin(ink,-hand*225,1175,10,57,38,'x',7)
    line(brass,[(-77,972,51),(-36,920,48),(-35,886,61)],18)
    line(iron,[(440,1175,10),(218,1175,10),(168,1134,16),(101,905,35),(118,787 if v else 625,56)],48)
    pin(oxide if not v else ceramic,hand*253,1175,10,61,42,'x',7)
    line(rubber,[(-332,1092,15),(-272,542,50),(-180,355+138*v,89),(-58,310+138*v,105),(70,378+138*v,92),(312,1066,17)],16)
    block(ink,0,1331,-15,708,78,88)
    for i in range(6):
        mat = (fault_ice if v else fault_glass) if i not in (2,3+v) else lens
        block(mat,hand*(i*110-275),1330,32,93,30,18,0,.13 if i==2 else 0)
    # Lifted triangulated corners and a split face plate, below the boot sole.
    for j,(x,z) in enumerate([(-210,95),(-51,150),(188,83)]):
        part('Spall',[iron,ceramic,bronze][j],(x,0,z),[(-69,8,-52),(-46,9,83),(72,22+8*j,24),(100,7,-38)],[(0,1,2),(0,2,3)])
