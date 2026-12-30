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

## Minor enemies

The bodies of the minor enemies are built like the bosses: closed pieces in Blender, each with a paint of its own, hung on the shared skeleton in lean proportions. One file per Sector.

```bash
blender -b -t 4 --python-exit-code 1 -P scripts/blender/figures_sector1.py            # all of the Sector
blender -b -t 2 --python-exit-code 1 -P scripts/blender/figures_sector1.py -- noir_runner
node scripts/forge-figures.mjs noir_standin noir_runner noir_enforcer noir_heretic noir_drone
node scripts/asset-lint.mjs public/assets/enemies/parts/noir_runner.glb figure
```

| File                                        | Job                                                                                                   |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `src/game/view/actors/leanProportions.json` | Every bone place, hip and head height. Game, bench and exporter read it.                              |
| `src/game/view/actors/leanRig.ts`           | Moves the clips onto these proportions once at load: hip height, stride, planted boots.               |
| `figures.py`                                | The bench: tools, shading, hidden sides removed, crowd version.                                       |
| `figures_sector1.py`                        | Paints and the five bodies of Sector I.                                                               |
| `scripts/forge-figures.mjs`                 | Writes `enemies/parts/<id>.glb` (at most 3,500 triangles) and `enemies/crowd/<id>.glb` (at most 700). |
| `src/game/view/actors/pieceSurface.ts`      | The one material: colour, roughness, metal and light per vertex.                                      |

### The bench

Units are thousandths of a skeleton unit; a figure is 2,170 high with the hip joint at 1,075. `figure(id)` starts a body and `figure(id, flies=True)` one that flies.

- `on('chest')`: torso and head, in coordinates of the whole standing figure.
- `on('lowerarm', 1)` or `-1`: a limb. The joint is the origin, the limb hangs down, +x points away from the body. The same lines build both sides, so make the sides differ on purpose.
- `on_node(name, pivot, yaw, motion)`: a moving part of a flying enemy (`kits/motion.ts`).
- Volumes: `loft` (rings), `lathe`, `rod`, `cable`, and `panel` from `workshop.py`. Skins: `shell` (curved plate), `ribbon` (cloth). `fingers` makes a hand.
- `with core():` the crowd version never drops these pieces. Neck, waist and whatever carries the outline belong here.
- `with fine():` the crowd version leaves these out.
- `paint(name, colour, roughness, metal, light)`: a surface. Only lamps have `light`.

### Rules for a body

1. Decide the outline first, from above, in black. Two roles of a Zone must differ in a quarter of their joint area; those of Sector I reach a half. Width at the shoulder, cloth behind the body and headgear count most, small parts nothing.
2. At least five surfaces, one small lamp, one side unlike the other.
3. Paints are cold, used and mostly matte: steel, slate, olive grey, soot, roughness 0.6 and more, steel as the only shine. A brown figure disappears on a brown floor, and black cloth is a hole: keep the darkest paint at or above `2a2e33`. Wear and the rim light come from `PIECE_LOOK`, for all bodies at once.
4. The lamp is a slit or lens in a hue of the Zone palette. It stands 20 to 30 proud of the face, or the brow hides it from the game camera. Nothing else glows.
5. Equipment shows the rank: the trooper sparse with one strap, the runner stripped down, the enforcer broad with plates, webbing and tank, the heretic with cloth and hoses. High collars let the head sit low, because the head bone itself may not move.
6. Cover each joint from both sides with a ball or an overlap. The clips bend knees by more than 90 degrees.
7. The sole is 135 below the ankle and shows no gap to the floor. Take `boot()` as a start.

### Another Sector

1. Copy the head of `figures_sector1.py` into `figures_sector<n>.py`, with paints of its own.
2. Keep the ids of `SECTOR_KITS` in `src/game/view/actors/kits/table.ts`, or enter the new ones. Take each rebuilt id out of `STOCK_KITS` in the same file: this moves the enemy to the lean skeleton, its gait and the class `figure`. The hounds run on all fours with clips for the short skeleton and stay in the list.
3. Remove the old recipe from `enemies.py` and `forge-enemy-kits.mjs`.
4. Run the tests. `minorFigureFiles` and `enemyKits` (unit) read the files, `minorFigures`, `enemyKits` and `actorReview` (browser) measure proportions, outlines, draw calls and foot sliding. They take the ids from the table. A new Sector needs its line in the `Sector` lists of those tests.
5. Look at it: `VITE_REVIEW_SHOTS=<dir>` with `tests/browser/minorFigures.browser.test.ts` writes the outlines, with `actorReview` the figures at 8, 20 and 40 m. The jump _Sector I crew_ under Debug → REVIEW puts all five around the player.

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
