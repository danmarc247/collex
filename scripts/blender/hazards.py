"""Slots that take the live telegraph colour, and plates around an axis. The traps are in kit/."""
signal=paint('Phosphor','ffffff',.47,.05,1)
def radial(m,a,x,y,z,w,h,d,b=0):
    # Rotate the plate about the device origin and bake its mounting angle.
    u,v=w/2,h/2
    rings=[(-d/2,0),(d/2,0)] if not b else [(-d/2,b),(-d/2+b,0),(d/2-b,0),(d/2,b)]
    verts=[(i*(u-r)*cos(a)+k*sin(a),j*(v-r),k*cos(a)-i*(u-r)*sin(a)) for k,r in rings for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    part('Radial shoe',m,(x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)),verts,skin(4,len(rings)))
def stations(n):
    return [i*2*pi/n for i in range(n)]
