# Collex field kit

Run from the checkout root with Blender 5.3, the project Node dependencies and a full Git history. The Blender scripts write editable collections and intermediate data to `~/.cache/collex/foundry`. The two skin compilers read the original bind poses and animations from commit `6ca4bb1f`. They replace the visible meshes. Keep the original rig files available.

```bash
blender -b -t 4 --python-exit-code 1 -P scripts/blender/suspension.py
blender -b -t 4 --python-exit-code 1 -P scripts/blender/atmosphere.py
blender -b -t 4 --python-exit-code 1 -P scripts/blender/field_kit.py
blender -b -t 4 --python-exit-code 1 -P scripts/blender/enemies.py
node scripts/forge-enemy-kits.mjs
node scripts/forge-enemy-kits.mjs --compact
blender -b -t 4 --python-exit-code 1 -P scripts/blender/principals.py
node scripts/forge-principals.mjs
for group in landmarks props stations operators; do
  blender -b -t 4 --python-exit-code 1 -P scripts/blender/sets.py -- "$group"
done
node scripts/forge-sets.mjs landmarks
node scripts/forge-sets.mjs props
node scripts/forge-stations.mjs stations
node scripts/forge-stations.mjs operators
node scripts/build-asset-gallery.mjs
```

Author in millimetres, with +Y up and +Z forward. Keep pivots at sockets or floor contacts. The editable file spaces collections two metres apart. The exporter removes this offset, bakes cavity shading, shares triangle lists and writes coordinates in tenths of a millimetre. Rebuild the kit after editing any collection loaded by `field_kit.py`. Use the commands above for these assets. Older prop and landmark generators produce earlier versions.

## Surface plates and films

The shipped WebP, GLB and WebM files are sufficient to play. Regenerating the art transfers requires the original AILAB study files. See [asset provenance](../../assets-src/SOURCES.md). The shared Material Maker map stores tangent normal XY in red and green and linear roughness in blue. The press map stores oxide, chips and stencil coverage. Rebuild the counters and operators after editing either map.

The sculpture compiler also emits a mid-tier version with a 1024-pixel map set. High and Ultra use a more detailed mesh with 2048-pixel base colour and 1024-pixel normal and metallic-roughness maps. The original masters remain in the foundry directory.

With the original PNG studies 12401 through 12407 and the two TRELLIS.2 source GLBs in the cache, use FFmpeg with libvpx and the following commands. The first three projection loops are inputs to the five composites.

```bash
art="$HOME/.cache/collex/foundry"
node scripts/forge-field-finish.mjs "$art"
node scripts/forge-projections.mjs
node scripts/forge-transmissions.mjs "$art"
for study in 12408 12409; do
  blender -b -t 4 --python-exit-code 1 -P scripts/blender/reliquary.py -- "$study"
done
node scripts/forge-reliquary.mjs "$art/12408-finished.glb" public/assets/field/witness.glb
node scripts/forge-reliquary.mjs "$art/12409-finished.glb" public/assets/field/trace.glb
node scripts/build-asset-gallery.mjs
```

For inspection, open `field-kit.blend` from the cache or run `studio.py` against it with collection names after `--`. Check the in-game turntable and equipped pose as well. Studio lights can hide a clipped socket or an overbright indicator.
