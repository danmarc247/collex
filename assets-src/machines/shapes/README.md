# Dense shapes of the centrepieces

The recipes in `assets-src/machines` read these files from `~/.cache/collex/machines/shapes`. Our own sources, computed on this machine.

| File | Source | How |
|---|---|---|
| `forge_burst.obj` | `forge_burst.json` | SPlisHSPlasH runs the scene for .42 s: a pool and three jets that meet. splashsurf turns moment 10 into a surface: `reconstruct ParticleData_Fluid_10.vtk -r=.019 -l=2.4 -c=.45 -t=.5 --mesh-smoothing-weights=on --mesh-smoothing-iters=20 --normals=on -o forge_burst.obj` |

`scripts/blender/grown.py` loads them, drops the pool and loose drops, and makes the coarse skin of the game model.
