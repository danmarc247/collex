"""One empty receiver. The head reads like the circular openings in the arena."""
import subprocess
import tempfile


def receiver():
    # Match the locally generated AILAB OpenSCAD part. Keep Blender's scene
    # free of intermediate objects and weld identical corners for shading.
    source = Path(__file__).resolve().parents[2] / 'assets-src/machines/rain_chair.scad'
    with tempfile.TemporaryDirectory() as tmp:
        stl = Path(tmp) / 'receiver.stl'
        subprocess.run(['openscad', '--export-format', 'asciistl', '-o', str(stl), str(source)], check=True)
        indices = {}
        faces = []
        for line in stl.read_text().splitlines():
            tokens = line.split()
            if tokens[:1] == ['outer']:
                tri = []
            elif tokens[:1] == ['vertex']:
                x, y, z = map(float, tokens[1:])
                point = (1.25*x, 1.35*(z-150), -1.17*y-236)
                tri.append(indices.setdefault(point, len(indices)))
            elif tokens[:1] == ['endloop']:
                faces.append(tuple(tri))
        part('Bent receiver', iron, (0,0,0), list(indices), faces)


receiver()
for s in [-1,1]:
    x = s*376
    pin(tin, x, 1595, -344, 34, 1960)
    for y in (724, 1684, 2230):
        pin(grip, x, y, -344, 52, 94)
        pin(brass, x, y+34, -344, 54, 13)
    # Pivots, cut cuffs and the lights still on in the empty armrests.
    pin(ink, x, 585, 330, 83, 92, 'x', 12)
    pin(tin, x+s*47, 585, 330, 54, 14, 'x', 10)
    block(bone, x, 886, 60, 113, 42, 396, 12)
    block(alarm, x, 885, 262, 76, 11, 12)
    hose(ink, [(x,625,323),(s*488,482,242),(s*481,340,-133),(x,481,-249)], 19, 6)
    tube(iron, (x,610,-206), (x,974,-344), 30)
    tube(tin, (x,2176,-344), (s*513,2386,-344), 24)
for i in range(4):
    block(bone,0,628+i*12,-51+90*i,659,57,78,11)
for i in range(4):
    block(pearl,0,1500+i*156,-307,713,131,129,24)
ring(iron,0,2080,-363,593,39,-.48,pi+.48,24)
ring(tin,0,2080,-360,520,14,.34,pi-.34,18)
ring(alarm,0,2080,-336,588,11,.93,2.1,10)
for i in range(9):
    a=.15+i*(pi-.3)/8
    block(ink,556*cos(a),2080+556*sin(a),-354,115,41,97,6,a)
block(iron,0,1990,-359,191,364,63,12)
block(grip,0,2104,-283,417,193,113,31)
block(alarm,0,2107,-224,237,17,14)
cable(-216,1876,-424,1138,4)
