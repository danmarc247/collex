"""Small-screen castings. Keep the two production variants and lamp sockets.
At this scale paint, stock thickness and the negative space under furniture carry the read.
"""
def field_lod(v):
    def item(name):begin('economy_'+name+str(v))
    face=patina if v else slate
    trim=ochre if v else tin
    def legs(x,z,h):
        for a in [-x,x]:
            for b in [-z,z]:block(iron,a,h/2,b,52,h,52)
    def display(y,w,h,z):
        block(ink,0,y,z,w,h,152)
        block(lens,0,y,z+80,w-76,h-76,16)
        block(amber if v else ice,0,y-h*.33,z+91,w*.76,13,9)
    item('chair')
    legs(192,181,450)
    block(face,0,458,0,442,61,443)
    block(iron,0,611,-182,237,304,42)
    block(face,0,771,-184,438,261,64)
    block(grip,0,762,-149,368,23+v*39,11)
    refit('chair',v,True)
    item('table')
    legs(635,333,730)
    block(face,0,748,0,1400,62,790)
    block(ink,-392,486,58,469,473,608)

    if v:
        block(iron,0,939,-212,61,332,58)
        display(1124,689,374,-212)
    else:
        block(ochre,-277,928,-20,618,299,470)
        for x in [166,315,464]:block(bronze,x,868,98,96,166,96)
    refit('table',v,True)
    item('vending')
    block(grip,0,965,0,932,1922,784)
    block(bone if v else face,0,998,394,891,1786,69)
    display(1415,729,652,382)
    block(ink,0,398,431,705,255,36)
    block(ochre,0,725,445,728,359,51)
    block(ink,252,853,481,183,254,36)
    refit('vending',v,True)
for edition in range(2):field_lod(edition)
