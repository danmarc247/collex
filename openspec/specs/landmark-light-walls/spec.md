# landmark-light-walls Specification

## Purpose

Give the rooms of every Sector and most Outposts one or more very large backlit walls behind the rim, so the hero looks small in a dark place. This spec sets their size, placement, count, light behaviour, cost and the calm settings.

## Requirements

### Requirement: Size against the hero
A light wall SHALL be 5.0 times the hero's height tall in a sector and 6.5 times in a hub, from a named constant `HERO_HEIGHT_M` of 1.8 m: 9.0 m and 11.7 m above the floor, with its foot 2.0 m below the floor. Its width SHALL be the length of the chosen wall run minus 2.0 m, between 8 m and 18 m in a sector (22 m in a hub). It SHALL be at least 2.5 times the height of the room's own wall rim (`WALLS.height x wallHeightScale`, 2.6 to 3.4 m).

#### Scenario: Worked example, sector
- **WHEN** a sector room has a straight wall run of 14 m
- **THEN** its light wall is 12 m wide and 9.0 m tall (area 108 m2), with the top 9.0 m above the floor, the foot at -2.0 m, and the hero is one fifth of its height

#### Scenario: Limits
- **WHEN** runs of 10 m, 24 m and 40 m are given in a sector
- **THEN** the widths are 8 m, 18 m and 18 m, and in a hub 8 m, 22 m and 22 m

#### Scenario: Taller than the rim
- **WHEN** the sector light wall height is compared with the highest rim among the tilesets that have a lit or ink wall (triptych_monolith, scale 1.24, rim 2.6 x 1.24 = 3.22 m)
- **THEN** 9.0 m is at least 2.5 times 3.22 m (8.06 m)

### Requirement: Placement
The view SHALL choose light walls with a pure function of the level and its tileset, `resolveLightWalls(level, tilesetId)`, with no random draw except a tie-break from the view stream seeded by the level seed. The panel SHALL stand 1.0 m outside the outer face of the wall, centred on the run, facing into the room. Where a room has several qualifying sides, the north or west side SHALL come first, because the resting camera sees only these from the front, and then the longer run.

#### Scenario: Same level, same walls
- **WHEN** `resolveLightWalls` runs twice for `buildLevel('tenement', 7, 0)`
- **THEN** the two lists are equal, and a run with another tileset id gives the same rooms and sides (only the kind differs)

#### Scenario: Behind the rim, not in the room
- **WHEN** the footprint of each light wall is checked
- **THEN** no floor cell lies within 1.0 m of any part of it and every part lies in void or wall cells

### Requirement: Which wall runs qualify
A wall run SHALL qualify for a light wall when it is one side of a room's rectangle that is at least 10 m long measured along unbroken wall cells (cell spacing 1.073 m across, 0.93 m down), has no door, link or corridor cell in it, and has no floor cell within 3.0 m behind it. Rooms of kind start and corridor SHALL NOT carry one.

#### Scenario: Short walls do not qualify
- **WHEN** a room has only runs of 9.9 m, or its long side has a link in it
- **THEN** that side gets no light wall

#### Scenario: Start room clear
- **WHEN** any sector is built
- **THEN** no light wall belongs to the start room or a corridor

### Requirement: Count and spacing
A sector SHALL get `clamp(1 + floor(E / 10), 1, 3)` light walls, where E is the number of qualifying rooms, or fewer when rules leave fewer places, and never an error. The first wall SHALL be in the destination room (exit first, then boss, then anchor). The others SHALL stand at least 30 m (straight line) from the start and at least 40 m from every other light wall.

#### Scenario: Count examples
- **WHEN** a sector has 9, 10 and 25 qualifying rooms
- **THEN** it gets 1, 2 and 3 light walls

#### Scenario: Spacing
- **WHEN** seeds 1 to 30 are built for each sector theme
- **THEN** every pair of light walls is at least 40 m apart and every non-destination wall is at least 30 m from the start

#### Scenario: Destination first
- **WHEN** a sector has an exit room that qualifies
- **THEN** the first light wall is in the exit room

### Requirement: One wall per hub
A hub SHALL get one camera-facing (`north` or `west`) wall, preferring `north` closest to `level.start`, never `south` or `east`. If no straight interior wall qualifies, the view SHALL use a qualifying northern outer perimeter wall run (`minRun`, `clearBehind`, and `1.0 m` floor clearance). Equal rooms follow level order for determinism.

#### Scenario: Hub
- **WHEN** each of the hubs hub_foundry, hub_gallery and projection_sanctuary is built
- **THEN** it has exactly one light wall, 11.7 m tall, facing the resting camera from a north or west side

#### Scenario: All five hubs face the resting camera
- **WHEN** all five hubs (`projection_sanctuary`, `hub_foundry`, `hub_gallery`, `hub_bleach`, `hub_collapse`) are built
- **THEN** each hub has exactly one light wall on its `north` side facing into the room with no floor cell within 1.0 m behind the rim

### Requirement: Mural in view
Every light wall (16 lit tilesets and 4 non-emissive ink tilesets) SHALL show its own Zone-graded mural in `public/assets/murals/`, generated with Ming Image 0.2 Design (`scripts/media/generate.mjs`) and graded to the palette of its Zone (`scripts/media/grade.mjs`). Lit walls SHALL fill the panel from the top of the room's wall to the top of the panel and stay dark below that; ink walls SHALL draw their non-emissive plate inside the hairline frame on the black slab with `brightness: 0`.

#### Scenario: Seven murals
- **WHEN** the mural and plate files of all 20 tilesets that carry a light wall are collected (replacing the earlier seven shared procedural murals)
- **THEN** they are 20 distinct files (16 lit murals and 4 non-emissive ink plates), each exists in `public/assets/murals/`, and each is recorded in `assets-src/SOURCES.md`

### Requirement: Kind and tint per tileset
Each tileset SHALL have exactly one entry in `LIGHT_WALLS` with its kind, tint, brightness and flicker, as in the reference table below. Above the minimal tier, the light walls of a Zone SHALL also carry the abstract neon picture of that Zone: as ink on the lit mural, or in its two hues on the black slab of a white Zone.

#### Scenario: Table is complete
- **WHEN** the table is compared with `TILESET_IDS`
- **THEN** it has the 21 ids once each, 16 light kinds (scan, plain, fall, triptych), 4 ink and 1 none, and every light entry's mural file exists

#### Scenario: High-key tilesets get ink
- **WHEN** the tilesets with `whiteMode: true` are read
- **THEN** all 4 of them have kind `ink` and none of them emits light

#### Scenario: Kind changes only constants
- **WHEN** the materials of a scan wall and a fall wall are built without the picture of a Zone
- **THEN** they use the same node graph and differ only in uniform values, so one shader program serves both

#### Scenario: Picture of the Zone on its wall
- **WHEN** the light walls of a Zone and of an outpost are built
- **THEN** the wall of the Zone carries the drawing of that Zone and the wall of the outpost carries none

#### Reference: Kind and tint per tileset

- `scan`: the mural times vertical stripes of period 0.12 m, duty 0.5, minimum brightness 0.45.
- `plain`: the mural alone.
- `fall`: the mural scrolling down at 0.35 m/s.
- `triptych`: three panels divided by two black mullions 0.3 m wide.
- `ink`: no light, a slab of `#0A0A0C` with a hairline frame 0.05 m wide, `#F4F4F6`, inset 0.4 m.
- `none`: no light wall.

| Tileset | Kind | Tint | Brightness | Flicker |
|---|---|---|---|---|
| projection_sanctuary | fall | #18E0D0 | 1.5 | steady |
| hub_foundry | scan | #E89830 | 1.4 | steady |
| hub_gallery | plain | #9C74E4 | 1.5 | steady |
| hub_bleach | ink | none | 0 | none |
| hub_collapse | triptych | #B7CDDD | 0.76 | steady |
| corroded_noir | scan | #E6E8EC | 1.3 | dropout |
| subdeck_media | plain | #5CAED8 | 1.2 | steady |
| cyanotype_vault | plain | #DCE8F5 | 1.2 | steady |
| sodium_lightbox | scan | #E4E8EC | 1.4 | dropout |
| ferrofluid_forge | fall | #C84E14 | 1.1 | steady |
| splintered_web | scan | #F0F2F5 | 1.3 | dropout |
| bloom_gallery | plain | #B088FF | 1.5 | steady |
| triptych_monolith | triptych | #F2F2F5 | 1.6 | steady |
| polarized_prism | fall | #18E0D0 | 1.4 | steady |
| white_void | ink | none | 0 | none |
| astrolabe_abyss | plain | #E6ECF4 | 1.3 | steady |
| synaptic_cortex | plain | #E4C694 | 1.2 | steady |
| schematic_vellum | ink | none | 0 | none |
| amber_dew | plain | #C87D1A | 1.2 | steady |
| frost_monolith | ink | none | 0 | none |
| wet_room_finale | none | none | 0 | none |

`wet_room_finale` has none because the finale landmark of `six-boss-archetypes` fills that role.

### Requirement: Light behaviour
A lit wall SHALL emit `mix(mural, luma(mural) x tint, 0.5) x brightness` as emissive colour, the tint scaled to luminance 1, with a slow breath of plus or minus 4 per cent at 0.25 Hz. A light wall SHALL add no real light, no shadow and no light-pool slot.

#### Scenario: Brightness feeds bloom
- **WHEN** the colour of a corroded_noir light wall at full mural white is computed
- **THEN** its linear luminance is 1.3, which is above the bloom threshold 0.96, and a mid grey mural pixel of 0.5 gives about 0.65

### Requirement: Flicker and motion
A wall with flicker `dropout` SHALL, in each slot of 0.25 s of simulation time, drop to 15 per cent of its brightness when a hash of the slot number and the wall's index is below 0.015 (about one dropout in 17 s). Breath, scroll and dropout SHALL run on the frozen-when-reduced-motion clock (`airTime`), so that reduced motion shows a steady wall. With reduced motion or reduced flashing there SHALL be no dropouts.

#### Scenario: Dropout rate
- **WHEN** 600 slots (150 s) are evaluated for a dropout wall
- **THEN** between 5 and 14 of them are dropouts, the same slots on every run, and none of a steady wall

#### Scenario: Reduced flashing
- **WHEN** reduced flashing is on
- **THEN** a dropout wall never falls below 95 per cent of its brightness

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and 10 s pass
- **THEN** the brightness, scroll offset and dropout state of every light wall are unchanged

### Requirement: Floor spill
A lit wall SHALL cast a floor spill: one additive quad along its foot, the wall's width plus 2 m wide and 6 m deep into the room, `tint x 0.18` at the wall falling to 0 at 6 m with a squared falloff.

#### Scenario: Spill size
- **WHEN** a 12 m wide wall is lit
- **THEN** its spill quad is 14 m wide and 6 m deep and its alpha at 3 m from the wall is 0.18 x (1 - 3/6)^2 = 0.045

### Requirement: Cost and tiers
All light walls of a level SHALL be one merged mesh with one material and one mural texture (1024 by 1024), and the spills SHALL be one batched quad draw: at most 2 added draw calls per level and at most 40 triangles per wall (120 in a sector). The minimal tier SHALL draw the wall without motion and without the spill (1 added draw call). The total draw calls of the level view test SHALL stay at 110 or fewer.

#### Scenario: Draw calls and triangles
- **WHEN** the fixed-camera level view test renders a sector with 3 light walls at the low tier
- **THEN** draw calls are at most 2 higher than without them, and the light wall triangles are at most 120

#### Scenario: Both renderers
- **WHEN** the level view test runs with `?forceWebGL=1` and on WebGPU
- **THEN** both show the wall and the counts above hold

### Requirement: Seen from behind and released
Every face of a light wall SHALL be single-sided, facing the room, so that the wall draws nothing when the camera is behind it.

#### Scenario: Invisible from behind
- **WHEN** the camera is placed behind a light wall looking along its facing direction
- **THEN** no pixel of the frame shows the wall's mural

### Requirement: Never between the camera and the fight
While the player stands behind the plane of a light wall, the wall SHALL lie in the ground, so that it covers neither the player nor the fight around them. It SHALL sink smoothly over the first 3 m behind the plane.

#### Scenario: Player behind the wall
- **WHEN** the player stands on the floor behind a light wall and the camera is in front of it
- **THEN** no pixel of the frame shows the wall

### Requirement: Debug list
Debug → LIVE STATE SHALL list the landmark and each light wall of the level with its room, side, width and kind.

#### Scenario: List of the level
- **WHEN** the list is opened in a level with light walls
- **THEN** it has one line for the landmark and one line per light wall

### Requirement: Mural memory
Light walls SHALL add no more than one texture per level, and the mural texture SHALL be released when the level is disposed.

#### Scenario: Memory returns
- **WHEN** a level with light walls is disposed
- **THEN** `renderer.info.memory.textures` returns to the value before the level was built

### Requirement: Light walls do not touch the game
A light wall SHALL exist only in the view. It SHALL NOT appear in `Level`, in the simulation, in navigation or on the minimap, and it SHALL NOT change the pure black of the wall rims and of the 1.0 m of void between the rim and the panel (ref-77).

#### Scenario: Level hash unchanged
- **WHEN** the level golden hashes are compared before and after this change
- **THEN** they are identical

#### Scenario: Black stays around the terrain
- **WHEN** a capture is taken of a room with a light wall and the pixels of the wall rims and of the gap are read
- **THEN** without the bloom pass the rim tops are `#000000` within 2 of 255 on dark tilesets, and with the bloom of the panel they stay within 12 of 255
- **AND** the gap between rim and panel shows no emissive colour other than the spill on the floor
