# Collex field kit

Run from the checkout root with Blender 5.3, the project Node dependencies and a full Git history. The Blender scripts write editable collections and intermediate data to `~/.cache/collex/foundry`. `forge-principals.mjs` and `forge-people.mjs` read the original bind poses and animations from commit `6ca4bb1f`. They replace the visible meshes. Keep the original rig files available.

```bash
blender -b -t 4 --python-exit-code 1 -P scripts/blender/suspension.py
blender -b -t 4 --python-exit-code 1 -P scripts/blender/atmosphere.py
blender -b -t 4 --python-exit-code 1 -P scripts/blender/field_kit.py
node scripts/forge-principals.mjs   # the six bosses: runs Blender itself; ids limit it, --packed skips Blender
for group in landmarks props objects; do
  blender -b -t 4 --python-exit-code 1 -P scripts/blender/sets.py -- "$group"
done
node scripts/forge-sets.mjs landmarks
node scripts/forge-sets.mjs props
node scripts/forge-sets.mjs objects
blender -b -t 2 --python-exit-code 1 -P scripts/blender/figures_people.py
blender -b -t 2 --python-exit-code 1 -P scripts/blender/figures_crew.py
node scripts/forge-people.mjs op_quartermaster op_optics_tech op_telemetry_archivist op_lamp_rigger op_records_clerk
node scripts/forge-people.mjs crew_pell crew_solis crew_kroll crew_sump_sweeper crew_offshift_runner crew_crate_courier
node scripts/build-asset-gallery.mjs
```

`sets.py -- objects` builds the street objects every Zone shares: `objects.py` runs the three lists `objects_a.py` to `objects_c.py` on the shapes of `shells.py` (cut hulls, bent sheets, straps, hoses, vents). These models carry their own soft normals, stay under 3,000 triangles and take their colours from the Zone. In a model used for `barrel_red` the largest painted area must be red or the base colour. `props.py` holds the six machines and rubble heaps that belong to one place. `broken.py` holds dents, chunks, bent rods and rivets, `soft.py` hoses and sacks.

Author in millimetres, with +Y up and +Z forward. Keep pivots at sockets or floor contacts. The editable file spaces collections two metres apart. The exporter removes this offset, bakes cavity shading, shares triangle lists and writes coordinates in tenths of a millimetre. Rebuild the kit after editing any collection loaded by `field_kit.py`. Use the commands above for these assets. Older prop and landmark generators produce earlier versions.

## Weapons

`weapons/` holds the player's weapons. One recipe per weapon builds a master (about 150,000 triangles, with cuts, cables and screws) and the model of the game (at most 2,950 triangles) from the same shapes of `bench.py`. `forge.py` bakes the master onto the model; `forge-arsenal.mjs` puts all meshes into `src/game/view/actors/arsenal/arsenal.kit` and all maps on one sheet. Each lit part needs a surface that stays visible on the model. Processor only.

```bash
blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/blender/weapons/look.py -- rifle /tmp hi   # quick picture
blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/blender/weapons/forge.py -- rifle 1024
node scripts/forge-arsenal.mjs
blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/blender/weapons/portrait.py -- rifle
bash scripts/blender/inventory-atlas.sh
```

## Stations, lamps and traps

`kit/` holds the parts of `foundry.kit` that are modelled on the newer bench: overlapping shells, hoses, cracked glass, chipped edges, soft normals. Each file is a group (`stations`, `gate`, `lamps`, `outposts`, `signs`, `terminal`, `rack`, `traps`, `floors`). `build.py` fits every part into its box in `footprints.json`, shades it, leaves out faces nobody sees and puts it into the kit; all other entries stay. `look.py` renders parts in the colours of a Zone, on request next to an older kit.

```bash
blender -b -t 6 --python-exit-code 1 -P scripts/blender/kit/build.py -- lamps traps
blender -b -t 6 --python-exit-code 1 -P scripts/blender/kit/look.py -- src/game/view/actors/foundry.kit /tmp/look.png noir fixture_flood trap_column
```

The four counters of the outposts have a detailed master with Blender plug-ins and one baked picture for all: `assets-src/machines/counters.py` has the three commands.

## Loose parts on the floor

`litter.py` models the small parts that lie about in the Zones and writes `src/game/view/level/litter/litter.kit`. Add `-- sheet` for a contact sheet in `~/.cache/collex/litter`. Which part lies where is in `litterTable.data.ts`.

```bash
blender -b -t 4 --python-exit-code 1 -P scripts/blender/litter.py
```

## Towers around a Zone

`towers.py` models the parts of the towers and the great mass and writes `public/assets/towers/parts.glb`. Which Zone uses which parts, how dense and how high, is in `src/game/view/level/towers/towerTable.ts`.

```bash
blender -b -t 4 --python-exit-code 1 -P scripts/blender/towers.py
```

## Minor enemies

The bodies of the minor enemies are built like the bosses: closed pieces in Blender, each with a paint of its own, hung on the shared skeleton in lean proportions. One file per Sector.

```bash
blender -b -t 2 --python-exit-code 1 -P scripts/blender/figures_sector1.py            # all of the Sector
blender -b -t 2 --python-exit-code 1 -P scripts/blender/figures_sector1.py -- noir_drone
node scripts/forge-figures.mjs noir_standin noir_drone
blender -b -t 2 --python-exit-code 1 -P scripts/blender/figures_noir.py             # a body with baked maps
blender -b -t 2 --python-exit-code 1 -P scripts/blender/figure_bake.py -- noir_runner noir_heretic noir_enforcer
node scripts/forge-figures.mjs --skin noir_runner noir_heretic noir_enforcer
node scripts/asset-lint.mjs public/assets/enemies/parts/noir_runner.glb figure
```

| File                                        | Job                                                                                                   |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `src/game/view/actors/leanProportions.json` | Every bone place, hip and head height. Game, bench and exporter read it.                              |
| `src/game/view/actors/leanRig.ts`           | Moves the clips onto these proportions once at load: hip height, stride, planted boots.               |
| `figures.py`                                | The bench: tools, shading, hidden sides removed, crowd version.                                       |
| `figures_sector1.py`                        | The trooper and the drone of Sector I.                                                                |
| `figures_noir.py`                           | The three soldiers of Sector I in midnight paint. Bake them, then export with `--skin`.               |
| `figures_sector2.py`                        | The five bodies of Sector II: burnt iron, slag, one hot seam. The hound keeps the short skeleton.     |
| `figures_sector3.py`                        | The five bodies of Sector III: black lacquer, broken slabs, shards with a ground edge.                |
| `figures_edge.py`                           | Keeled wedges, ribs, talons, roofs of armour, broken fragments and light seams for Sectors I to III.  |
| `figures_limbs.py`                          | Boots, legs and arms that several Sectors share.                                                      |
| `figures_blades.py`                         | Hard heads, masks, slits, torn plates, ribs, claws and blades for Sectors IV, V and the finale.       |
| `figures_sector4.py`                        | The five bodies of Sector IV: worn enamel over ink, needles and cut lines.                            |
| `figures_warden.py`                         | Shells, optics, cables and the ivory trooper of Sector IV. Bake it, then export with `--skin`.        |
| `figures_sector5.py`                        | The five bodies of Sector V: torn ring and bare sinew. The hound keeps the short skeleton.            |
| `figures_finale.py`                         | The three roles of the finale: white over black with one red cut.                                     |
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

1. Decide the outline first, from above, in black. Two roles of a Zone must differ in a quarter of their joint area; those of Sector I reach a half. Width at the shoulder, spines and shards behind the body and a heavy arm count most, small parts nothing. An enemy must look like something you back away from: no hat, no costume, no prop.
2. At least five surfaces, one small lamp, one heavy side. Two thirds of the body near black, one mid tone, bare metal only along edges. `figureEdge` (unit) measures the head: crown not wider than the cheeks, shoulders at least 2.4 heads wide, light at most a quarter of the head.
3. Paints are cold, used and mostly matte: steel, slate, olive grey, soot, roughness 0.6 and more, steel as the only shine. A brown figure disappears on a brown floor, and black cloth is a hole: keep the darkest paint at or above `2a2e33`. Wear and the rim light come from `PIECE_LOOK`, for all bodies at once.
4. The lamp is a narrow slit or two or three uneven points in a hue of the Zone palette, never a round lens. It stands 20 to 30 proud of the face, or the brow hides it from the game camera. Nothing else glows.
5. The build shows the rank: the trooper with one weapon grown into an arm, the runner thin and swept back, the enforcer a slab with a sunken head, the heretic tall with open ribs and something that breaks out of its back. High collars let the head sit low, because the head bone itself may not move.
6. Cover each joint from both sides with a ball or an overlap. The clips bend knees by more than 90 degrees.
7. The sole is 135 below the ankle and shows no gap to the floor. Take `boot()` or `sabaton()` as a start.

### Another Sector

1. Copy the head of `figures_sector1.py` into `figures_sector<n>.py`, with paints of its own.
2. Keep the ids of `SECTOR_KITS` in `src/game/view/actors/kits/table.ts`, or enter the new ones. Take each rebuilt id out of `STOCK_KITS` in the same file: this moves the enemy to the lean skeleton, its gait and the class `figure`. The hounds run on all fours with clips for the short skeleton and stay in the list. Start them with `figure(id, short=('runner', 'anim_hound'))`.
3. Run the tests. `minorFigureFiles` and `enemyKits` (unit) read the files, `minorFigures`, `enemyKits` and `actorReview` (browser) measure proportions, outlines, draw calls and foot sliding. They take the ids from the table. A new Sector needs its line in the `Sector` lists of those tests.
4. Look at it: `VITE_REVIEW_SHOTS=<dir>` with `tests/browser/minorFigures.browser.test.ts` writes the outlines, with `actorReview` the figures at 8, 20 and 40 m. The jump _Sector I crew_ under Debug → REVIEW puts all five around the player.

## People of the Outposts

`figures_people.py` holds the five operators at the stations, `figures_crew.py` the six who walk about in Outpost-04. Both stand on `people_bench.py`: garments, heads, hats and hands on top of the bench above, in the same units. `scripts/forge-people.mjs` writes one skinned mesh per person (at most 3,500 triangles, no texture) in metres, 1.76 m high.

- Who they are is in LORE.md, section 4. They are people at work: coats, aprons, headsets, cable, hand lamps. No armour, no weapons.
- `arm(side, hand)` builds an arm where it works and finds the elbow. `hold(side, at)` is the frame of what the hand holds; it moves with the forearm.
- A paint made with `dye()` takes the colour of the Sector (`stationPalette.ts`), lamps take its light. Skin, hair, tools and paper stay as painted. Paler coats stay paler.
- Which person has which station in which Outpost: `HUB_STATION_ASSETS` in `stationModels.ts`. The work itself is in `operatorMotion.ts`.
- The crew has no clips. Hips, knees and shoulders turn in one piece each (`hubNpcView/stride.ts`), so nothing may cross them.
- Look at them with the five jumps _people-outpost-one_ to _-five_ under Debug → REVIEW, and in the MODELS tab.

## Surface plates and films

The shipped WebP, GLB and WebM files are sufficient to play. Regenerating the art transfers requires the original AILAB study files. See [asset provenance](../../assets-src/SOURCES.md). The shared Material Maker map stores tangent normal XY in red and green and linear roughness in blue. The press map stores oxide, chips and stencil coverage.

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

## K-04, the player

`hero.py` builds the player from smooth surfaces (`hero_body.py`), so one design gives the figure of play, the portrait of the character screen and a master with real relief. The maps are read from the same surfaces; only the occlusion is rendered.

```bash
blender -b -t 8 --python-exit-code 1 -P scripts/blender/hero.py -- game portrait_30
node scripts/forge-hero.mjs portrait_30
```

Everything lands in `~/.cache/collex/hero` first. K-04 wears a pressure suit with straps and zips, never plate armour.
