# Material library

Tiling materials for the bodies of enemies and Outpost people, later for props and walls. They hold **no colour**: the piece that wears a material brings its colour from the palette of its Zone.
`materials.json` lists what is ready. Each folder has a `made.json` with tool, seed, candidates and receipts.
`notCompared` in it names a route that never ran because the graphics card was busy: `brushed` and `bone` have had no rival yet, `forged` only one.

## Files of a material

1024 x 1024 px, lossless WebP, three channels. **All of them are linear data**: load them as Non-Color, never as sRGB.

| File | Meaning |
|---|---|
| `grey.webp` | Factor for the colour of the piece. Mean 0.5, so `colour * 2 * grey` keeps the palette. |
| `roughness.webp` | Roughness, 0 to 1. |
| `normal.webp` | Tangent normals, **Y up** (OpenGL, as three.js and Blender expect): green points up the picture. |
| `cavity.webp` | Hollows, cracks and dirt, 0 to 1. Use it for occlusion and for the `ink` of the palette. |
| `wear.webp` | Bare material on top, 0 to 1. Show the `metal` of the palette there and make it metallic. All black where a material has none (ceramic, bone, cloth). |

- **Real size:** every tile covers 0.30 m, `reliefMillimetres` says how deep it is. The grain runs up and down the picture (brushing, tendons, hoses, growth lines).
- `metal` is the metalness of the material itself, before `wear`.
- `sinew` and `rubber` have large relief of 12 to 13 mm. On thin limbs turn the normals down or use only the cavity.

## Making them again

```bash
python3 -B scripts/materials/build.py forged assets-src/materials/forged   # one material, about 40 s, needs numpy and OpenImageIO
python3 -B scripts/materials/library.py                                    # candidates and materials.json
python3 -B scripts/materials/graphs.py                                     # the Material Maker graphs (graph.ptex)
python3 -B scripts/materials/look.py out.png "forged=assets-src/materials/forged"   # lit pictures
blender -b -t 4 --python-exit-code 1 -P scripts/materials/bodies.py -- out.png 72   # all of them on a torso, limb and plate
```

`DRAFT=1` builds at half size for a quick look. The seeds are fixed, so a build gives the same maps again.
