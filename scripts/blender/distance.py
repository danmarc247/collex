"""Small-screen castings. Retain the joint pivots and primary silhouette at crowd distance."""
begin('small_helm')
tailor('Helmet',iron,[(-173,88,98,0,45),(21,161,154,0,-13),(164,78,91,0,-34)],7)
begin('small_visor')
block(ice,0,3,11,214,21,45)
begin('small_torso')
tailor('Thorax',ink,[(-215,147,127,0,0),(129,226,217,0,0),(207,145,128,0,0)],6)
pin(grip,0,233,0,86,109,'y',7)
begin('small_breast')
for s in [-1,1]:
    panel('Rib',iron,0,0,13,[(s*14,-117),(s*163,-54),(s*212,86),(s*107,128),(s*17,83)][::s],227)
for key,h,r,w in [('waist',426,131,164),('upperArm',305,56,81),('forearm',353,63,88),('thigh',306,61,97),('shin',306,58,87)]:
    begin('small_'+key)
    turned('Guard',iron,0,0,0,[(-h/2,r),(h*.17,w),(h/2,r*1.14)],'y',5)
begin('small_boot')
tailor('Tread',grip,[(0,72,131,0,44),(68,78,141,0,45),(145,58,74,0,0)],5)
begin('small_pelvis')
tailor('Pelvis',ink,[(-112,126,96,0,0),(98,184,132,0,0)],6)
begin('small_enforcerPauldron')
for s in [-1,1]:block(iron,s*229,55,0,223,131,322,0,-s*.29)
begin('small_hereticCrest')
for j in range(-1,2):block(iron,j*89,-27,0,53,446-73*abs(j),79,0,-j*.21)
begin('small_runnerCowl')
for j in [-1,1]:panel('Fin',iron,j*71,0,0,[(-49,-141),(41,-153),(9,214)],77,0,-j*.16)
begin('small_bossCrown')
for s in [-1,1]:panel('Fin',iron,0,0,0,[(s*32,0),(s*231,341),(s*111,41)][::-s],71)
begin('small_elite')
for j in range(6):
    a=j*pi/3
    x,z=577*cos(a),577*sin(a)
    h=517+141*(j%3)
    dx,dz=-sin(a)*223,cos(a)*223
    tailor('Quill',ink if j%2 else porcelain,[(h,7,9,x,z),(h+218,56,41,x+dx*.61,z+dz*.61),(h+567,4,4,x+dx,z+dz)],4)
    hose(trim,[(614*cos(t),1141+217*sin(t),614*sin(t)) for t in [a+n*.263 for n in range(4)]],12,3)
begin('small_medusa')
tailor('Umbrella',milk,[(16,391,387,0,0),(52,432,416,0,0),(209,288,277,0,0),(299,57,51,0,0)],12,9)
for i in range(6):
    x,z=cos(pi*i/3),sin(pi*i/3)
    hose(cord,[(x*79,104,z*79),(197*x,-93,197*z),(106*x,-304,106*z),(169*x,-528+42*sin(6*i),186*z)],17,3)
pin(spark,0,97,46,87,193,'z',7)
for x in [-462,462]:
    for y in [-342,342]:
        block(alarm,x*.81,y,200,189,9,9)
        block(alarm,x,y*.81,200,9,132,9)
