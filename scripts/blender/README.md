# Collex field kit

Run from the checkout root with Blender 5.3, the project Node dependencies and a full Git history. The Blender scripts write editable collections and intermediate data to `~/.cache/collex/foundry`. `forge-principals.mjs` and `forge-people.mjs` read the original bind poses and animations from commit `6ca4bb1f`. They replace the visible meshes. Keep the original rig files available.

```bash
blender -b -t 4 --python-exit-code 1 -P scripts/blender/suspension.py
blender -b -t 4 --python-exit-code 1 -P scripts/blender/atmosphere.py
blender -b -t 4 --python-exit-code 1 -P scripts/blender/field_kit.py
node scripts/forge-principals.mjs   # the bosses without `painted`: runs Blender itself; ids limit it, --packed skips Blender
# a boss with maps (`textured` in bossSpecs.ts): the line above with its id, then its bake, then once more with --packed
blender -b -P scripts/blender/figure_bake.py -- boss_01_ochre_sovereign
# a boss whose whole paint is in maps (`painted` in bossSpecs.ts): boss.py, tools in boss_bench.py, one file per body
blender -b -t 8 --python-exit-code 1 -P scripts/blender/boss.py -- colossus && node scripts/forge-boss.mjs boss_04_ink_colossus  # or wraith, boss_05_masked_wraith
for group in landmarks objects; do
  blender -b -t 4 --python-exit-code 1 -P scripts/blender/sets.py -- "$group"
done
node scripts/forge-sets.mjs landmarks wet_room_chair amber_comb_wall triptych_hinge biome_frost_gold_spire synaptic_trunk
node scripts/forge-sets.mjs objects
blender -b -t 4 --python-exit-code 1 -P scripts/blender/figures_deck.py
blender -b -t 4 --python-exit-code 1 -P scripts/blender/figures_posts.py
blender -b -t 4 --python-exit-code 1 -P scripts/blender/figure_bake.py -- crew_pell crew_solis crew_kroll crew_sump_sweeper crew_offshift_runner crew_crate_courier op_quartermaster op_optics_tech op_telemetry_archivist op_lamp_rigger op_records_clerk
node scripts/forge-people.mjs op_quartermaster op_optics_tech op_telemetry_archivist op_lamp_rigger op_records_clerk
node scripts/forge-people.mjs crew_pell crew_solis crew_kroll crew_sump_sweeper crew_offshift_runner crew_crate_courier
node scripts/build-asset-gallery.mjs
```

`sets.py -- objects` builds the street objects every Zone shares: `objects.py` runs the four lists `objects_a.py` to `objects_d.py` on the shapes of `shells.py` (cut hulls, bent sheets, straps, hoses, vents). These models carry their own soft normals, stay under 3,000 triangles and take their colours from the Zone. In a model used for `barrel_red` the largest painted area must be red or the base colour. `objects_d.py` holds the six machines and heaps of the first Zones. `print_marks.py` picks up to three open, flat faces per model for a print from the shared wear sheet (`scripts/object-wear.mjs`). `broken.py` holds dents, chunks, bent rods and rivets, `soft.py` hoses and sacks.

Author in millimetres, with +Y up and +Z forward. Keep pivots at sockets or floor contacts. The editable file spaces collections two metres apart. The exporter removes this offset, bakes cavity shading, shares triangle lists and writes coordinates in tenths of a millimetre. Rebuild the kit after editing any collection loaded by `field_kit.py`. Use the commands above for these assets. Older prop and landmark generators produce earlier versions.

## Weapons

`weapons/` holds the player's weapons, what enemies carry (`held.py`), the machines of support enemies (`rig.py`) and what lies on the floor (`drops.py`, built with `held`). One recipe per weapon builds a master (about 150,000 triangles, with cuts, cables and screws) and the model of the game (at most 2,950 triangles) from the same shapes of `bench.py`. `forge.py` bakes the master onto the model; `forge-arsenal.mjs` puts all meshes into `src/game/view/actors/arsenal/arsenal.kit` and all maps on one sheet. Each lit part needs a surface that stays visible on the model. The paint `seam` is lit in a colour that the game picks: the Sector's enemy colour, or the tier of a drop. Processor only.

```bash
blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/blender/weapons/look.py -- rifle /tmp hi   # quick picture
blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/blender/weapons/forge.py -- rifle 1024
node scripts/forge-arsenal.mjs
blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/blender/weapons/portrait.py -- rifle
bash scripts/blender/inventory-atlas.sh
```

## Stations, lamps and traps

`kit/` holds the parts of `foundry.kit` that are modelled on the newer bench: overlapping shells, hoses, cracked glass, chipped edges, soft normals. Each file is a group (`stations`, `gate`, `lamps`, `outposts`, `signs`, `terminal`, `rack`, `traps`, `floors`, `furniture`, `street`, `devices`, `returns`, `pressings`, `canteen`, `optics`, `markers`, `lowtier`). `build.py` fits every part into its box in `footprints.json`, shades it, leaves out faces nobody sees and puts it into the kit; all other entries stay. `lowtier` cuts crates, barrels, skips, cooling units, terminals and floodlights down from the models of `sets.py -- objects`, so run that first. `look.py` renders parts in the colours of a Zone, on request next to an older kit.

```bash
blender -b -t 6 --python-exit-code 1 -P scripts/blender/kit/build.py -- lamps traps returns pressings canteen optics markers
blender -b -t 6 --python-exit-code 1 -P scripts/blender/kit/look.py -- src/game/view/actors/foundry.kit /tmp/look.png noir fixture_flood trap_column
```

The four counters of the outposts have a detailed master with Blender plug-ins and one baked picture for all: `assets-src/machines/counters.py` has the three commands. The floor devices of Sectors II and III are made the same way: `devices_foundry.py` and `devices_gallery.py`, packed by `scripts/forge-devices.mjs`. All three rows share `machine_row.py`.

The centrepieces of the Ferrofluid Forge, the Polarized Prism and the Cyanotype Vault are built the same way: `assets-src/machines/{ferrofluid_vat,prism_spire,cyanotype_arch}.py`, on the shared helpers `master.py` and `grown.py`. The computed liquid is described in `assets-src/machines/shapes/README.md`. `node scripts/forge-machine.mjs <id> <file.glb> [picture size] [strength of its light]` packs a bake; `scripts/machine-finish.mjs` makes sure that polished and matt parts stand clearly apart.

The centrepieces of nine more places use the same steps, one recipe each in `assets-src/machines/`; bent plates, broken rings and torn cable ends come from `landmark_shapes.py`. Each recipe names its plug-ins in its first lines. `BAKE_SIZE=1280` is enough for a 640 px picture and more than twice as fast.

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
blender -b -t 2 --python-exit-code 1 -P scripts/blender/figures_sector3.py            # all of the Sector
blender -b -t 2 --python-exit-code 1 -P scripts/blender/figures_sector3.py -- optic_stalker
node scripts/forge-figures.mjs optic_stalker
blender -b -t 2 --python-exit-code 1 -P scripts/blender/figures_noir.py             # a body with baked maps
blender -b -t 2 --python-exit-code 1 -P scripts/blender/figure_bake.py -- noir_runner noir_standin noir_drone
node scripts/forge-figures.mjs --skin noir_runner noir_standin noir_drone
node scripts/asset-lint.mjs public/assets/enemies/parts/noir_runner.glb figure
```

| File                                        | Job                                                                                                      |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `src/game/view/actors/leanProportions.json` | Every bone place, hip and head height. Game, bench and exporter read it.                                 |
| `src/game/view/actors/leanRig.ts`           | Moves the clips onto these proportions once at load: hip height, stride, planted boots.                  |
| `figures.py`                                | The bench: tools, shading, hidden sides removed, crowd version.                                          |
| `figures_drones.py`                         | The four flying machines of Sectors II, III and V. Bake them, then export with `--skin`.                 |
| `figures_noir.py`                           | The four soldiers and the drone of Sector I in midnight paint. Baked, export with `--skin`.              |
| `figures_slag.py`                           | The four walkers of Sector II, fused by frozen metal. Bake, then export with `--skin`.                   |
| `figures_sector3.py`                        | Three walkers of Sector III: black lacquer, broken slabs, shards with a ground edge.                     |
| `figures_panes.py`                          | Sector III in stacked glass, so far the usher. `pane` cuts a slice, `late` lets it trail. With `--skin`. |
| `figures_edge.py`                           | Keeled wedges, ribs, talons, roofs of armour, broken fragments and light seams for Sectors I to III.     |
| `figures_limbs.py`                          | Boots, legs and arms that several Sectors share.                                                         |
| `figures_blades.py`                         | Hard heads, masks, slits, torn plates, ribs, claws and blades for Sectors IV, V and the finale.          |
| `figures_sector4.py`                        | The five bodies of Sector IV: worn enamel over ink, needles and cut lines.                               |
| `figures_warden.py`                         | Shells, optics, cables and the ivory trooper of Sector IV. Bake it, then export with `--skin`.           |
| `figures_sector5.py`                        | The three walkers of Sector V, with baked maps: sliced trooper, split hound, enforcer under a vault rib. |
| `figures_finale.py`                         | The three roles of the finale: white over black with one red cut.                                        |
| `scripts/forge-figures.mjs`                 | Writes `enemies/parts/<id>.glb` (at most 3,500 triangles) and `enemies/crowd/<id>.glb` (at most 700).    |
| `src/game/view/actors/pieceSurface.ts`      | The one material: colour, roughness, metal and light per vertex.                                         |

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

1. Copy the head of `figures_slag.py` into `figures_sector<n>.py`, with paints of its own.
2. Keep the ids of `SECTOR_KITS` in `src/game/view/actors/kits/table.ts`, or enter the new ones. Take each rebuilt id out of `STOCK_KITS` in the same file: this moves the enemy to the lean skeleton, its gait and the class `figure`. The hounds run on all fours with clips for the short skeleton and stay in the list. Start them with `figure(id, short=('runner', 'anim_hound'))`.
3. Run the tests. `minorFigureFiles` and `enemyKits` (unit) read the files, `minorFigures`, `enemyKits` and `actorReview` (browser) measure proportions, outlines, draw calls and foot sliding. They take the ids from the table. A new Sector needs its line in the `Sector` lists of those tests.
4. Look at it: `VITE_REVIEW_SHOTS=<dir>` with `tests/browser/minorFigures.browser.test.ts` writes the outlines, with `actorReview` the figures at 8, 20 and 40 m. The jump _Sector I crew_ under Debug → REVIEW puts all five around the player.

## People of the Outposts

`figures_deck.py` holds the six who walk about in Outpost-04 and, with their hands at work, Pell, Solis and Kroll at their stations; `figures_posts.py` holds Marguerite and Philippa. All wear the deck suit of `people_suit.py`: coverall, bellows, shells, sealed helmet. From the camera of the game each is told by one shape larger than the body that nobody else has, one lamp and one colour, and two or three polished shells (`shine(smooth…)`) that catch the lamps in movement. `scripts/forge-people.mjs` writes one skinned mesh per person (at most 3,500 triangles) in metres, 1.76 m high. Each also has 1024 px baked maps on a sheet (`crew_maps.webp`, `op_*_maps.webp`) and a far version of at most 700 triangles (`far/*.glb`).

- Who they are is in LORE.md, section 4. They are people at work: vessels, lenses, cable, cases, files. No faces, no weapons.
- `gear(at, parent)` starts what hangs from the suit at that point. It becomes the joint `Gear` and swings a little late (`src/game/view/actors/people/sway.ts`). Head and forearms turn too, so a hose ends at the neck ring, never at the helmet.
- `arm(side, hand)` builds an arm where it works and finds the elbow. `hold(side, at)` is the frame of what the hand holds; it moves with the forearm.
- A paint made with `dye()` takes the colour of the Sector (`stationPalette.ts`), lamps take its light. Shells and tools stay as painted. Paler cloth stays paler.
- Which person has which station in which Outpost: `HUB_STATION_ASSETS` in `stationModels.ts`. The work itself is in `operatorMotion.ts`.
- The crew has no clips. Hips, knees and shoulders turn in one piece each (`hubNpcView/stride.ts`), so nothing may cross them.
- Look at them with the five jumps _people-outpost-one_ to _-five_ under Debug → REVIEW, and in the MODELS tab.

## Surface plates and films

The shipped WebP, GLB and WebM files are sufficient to play. Regenerating the art transfers requires the original AILAB study files. See [asset provenance](../../assets-src/SOURCES.md). The shared Material Maker map stores tangent normal XY in red and green and linear roughness in blue. The press map stores oxide, chips and stencil coverage.

The two hanging shells share one mesh on all tiers: maps of 1024 pixels on High and Ultra, 768 on the lighter tiers.

With the original PNG studies 12401 through 12407 in the cache, use FFmpeg with libvpx and the following commands. The first three projection loops are inputs to the five composites.

```bash
art="$HOME/.cache/collex/foundry"
node scripts/forge-field-finish.mjs "$art"
node scripts/forge-projections.mjs
node scripts/forge-transmissions.mjs "$art"
for figure in witness trace; do
  blender -b -t 6 --factory-startup --python-exit-code 1 -P scripts/blender/weapons/forge.py -- "hanging.$figure" 1024
done
node scripts/forge-reliquary.mjs
node scripts/build-asset-gallery.mjs
```

For inspection, open `field-kit.blend` from the cache or run `studio.py` against it with collection names after `--`. Check the in-game turntable and equipped pose as well. Studio lights can hide a clipped socket or an overbright indicator.

## K-04, the player

`hero.py` builds the player from smooth surfaces (`hero_body.py`), so one design gives the figure of play, the portrait of the character screen and a master with real relief. The maps are read from the same surfaces; only the occlusion is rendered.

```bash
blender -b -t 8 --python-exit-code 1 -P scripts/blender/hero.py -- game portrait_30
node scripts/forge-hero.mjs portrait_30
```

Everything lands in `~/.cache/collex/hero` first. K-04 wears a pressure suit with straps and zips, never plate armour. `hero_vest.py` builds the chest equipment on the same torso and puts it into `foundry.kit`. `hero_vest_icon.py` draws its picture for the bag (`inventory-atlas.sh`).

The Wet Room receiver needs OpenSCAD on PATH. The Blender recipe reads the ASCII STL from a temporary directory, converts millimetres to game axes and packs the frame and pads together. To inspect the part separately, run the local AILAB command `make openscad OUT --input assets-src/machines/rain_chair.scad` with a fresh output directory. The old sector mural exporter is retired. Pass the IDs to `forge-sets.mjs landmarks` to avoid overwriting newer baked models, especially the ventilation shaft.

### Repacking texture detail

The landmark packer uses AILAB's local `oiiotool` on PATH. It filters the original six Blender channels in a temporary directory before packing. Use the default 1024 px size. Keep the existing emissive strength of 1.5 for the Cyanotype arch and 2 for the prism spire. The crew sheets can be regenerated independently of the meshes with `node scripts/forge-people.mjs --maps-only crew_pell op_quartermaster op_optics_tech op_telemetry_archivist op_lamp_rigger op_records_clerk`. One crew name regenerates the entire crew sheet. Run `node scripts/build-asset-gallery.mjs` after packaging.
