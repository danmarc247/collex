alarm=paint('Alarm','ff2442',.24,.15,1.8)
# The bell, trailing strips, light and tracking brackets retain separate motion flags.
milk=paint('Bell','ddeaf2',.36,.1,.33)
vein=paint('Vein','b2ccdd',.27,.1,.48)
cord=paint('Filament','c8e4ff',.45,.12,.43)
spark=paint('Nucleus','ffffff',.1,.1,1.6)
begin('medusa')
tailor('Umbrella',milk,[(16,391,387,0,0),(52,432,416,0,0),(161,369,346,0,0),(228,279,267,0,0),(281,139,145,0,0),(299,57,51,0,0)],24,9)
for i in range(12):
    a=pi*i/6
    x,z=cos(a),sin(a)
    hose(vein,[(98*x,294,98*z),(266*x,242,266*z),(373*x,163,373*z),(433*x,63,433*z),(392*x,-8,392*z)],9,4)
    if i%2:continue
    hose(cord,[(x*79,133,z*79),(162*x,41,162*z),(199*x,-93,199*z),(142*x,-227,142*z),(106*x,-304,106*z),(158*x,-456,158*z),(169*x,-528+42*sin(3*i),186*z)],14,5)
pin(spark,0,97,46,87,193,'z',12)
for x in [-462,462]:
    for y in [-342,342]:
        block(alarm,x*.81,y,200,189,9,9)
        block(alarm,x,y*.81,200,9,132,9)
