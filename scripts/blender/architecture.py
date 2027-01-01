"""Inner glowing cores. The outer casings are built by kit/optics.py."""
begin('d1_mCore')
for j in range(5):block(violet,0,749*(j-2),0,241,731,917,31)
for s in [-1,1]:block(violet,s*141,0,0,24,3722,877)
begin('d6_tube')
for s in [-1,1]:pin(light,0,0,99*s,36,1779,'x',7)
