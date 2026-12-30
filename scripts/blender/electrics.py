"""Paint and shape of light tubes for the files after this one. Lamps, posts and stations are in kit/."""
light=paint('Circuit','ffffff',.26,.04,1)
def hoop(m,r,y,d,off=0,length=2*pi,n=24):
    hose(m,[(r*sin(a),y,r*cos(a)) for a in [off+length*j/n for j in range(n+1)]],d,5)
