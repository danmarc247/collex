# tileset-dark-floors Specification

## Purpose

Load floor surfaces on demand and preserve dark biome lighting on both renderers.

## Requirements

### Requirement: Per-tileset floor surface registry
A `TILESET_FLOOR` table SHALL map every entry in `TILESETS` (16 Zones and 5 Outposts) to one of the scanned 1K WebP sets in `FLOOR_SETS`, a target tint, a finish and a motif (`none`, `honeycomb`, `chalk_cells`). The three Zones of a Sector SHALL use different scans. Floor albedo SHALL normalize the scanned color map by `FloorSetAsset.mean` before applying the tint.

#### Scenario: Complete mapping across 21 tilesets
- **WHEN** `TILESET_FLOOR` is read for every key of `TILESETS`
- **THEN** all 21 tilesets resolve to a registered scan, and the three Zones of each Sector use three different scans

#### Scenario: Mean-normalized tinting
- **WHEN** a floor material is built from a dark scan such as `ph_slate` and a pale scan such as `ph_rough_concrete`
- **THEN** the stored mean of each scan matches the shipped picture, so the floor reaches the brightness of its tint within a quarter

### Requirement: On-demand floor texture loading
A level SHALL load only the floor scan of its own place, through the shared surface loader, before it is revealed. Leaving a Sector SHALL release the GPU textures of its scans.

#### Scenario: Retain and release lifecycle
- **WHEN** the player leaves a Sector whose floor scan is loaded
- **THEN** its colour, normal and ORM textures are disposed once, and the memory counters return to the values before the load

### Requirement: Chiaroscuro dark-biome lighting and solid opaque void
For tilesets with `whiteMode: false`, ambient hemisphere fill and `scene.environmentIntensity` SHALL stay low enough that unlit floor recedes into deep shadow while normal-mapped wet puddles and PCF key/local pool lights define floor relief (`DESIGN.md`, `MOOD.md` `ref-12`). Unwalkable exterior space and wall tops SHALL remain pure `#000000` matte void (`ref-77`), and `whiteMode: true` tilesets SHALL retain high-key alabaster lighting (`ref-20`).

#### Scenario: Dark vs high-key biome contrast
- **WHEN** `corroded_noir` (`whiteMode: false`) and `white_void` (`whiteMode: true`) are rendered in `LevelView`
- **THEN** `corroded_noir` uses `#000000` background with zero murky fog and lower hemisphere/environment fill than `white_void`, and `white_void` preserves high-key alabaster luminance

### Requirement: Grounded normal relief and zero waving slop
Floor materials SHALL use scanned OpenGL normal maps, ORM roughness/AO, crisp hex paving grooves, and physical wet puddle roughness (`floorMaterial.ts`). Floors SHALL remain 100% solid opaque geometry with zero animated vertex/UV wave distortion (`anti-01-waving-shader-slop`).

#### Scenario: Solid opaque floor material properties
- **WHEN** `createFloorMaterial` builds any tileset floor
- **THEN** `mat.transparent` is `false` and `mat.normalNode` incorporates the scanned normal map attenuated inside puddle masks and paint coverage

### Requirement: Resin of Amber Dew
The floor and the walls of `amber_dew` SHALL share the surface set `forge_amber_resin`, computed by a script of the project: espresso-black resin with cavities, honey-gold drops in relief and spore heads with radial filaments. The set SHALL repeat without a visible seam and SHALL NOT be larger than the scan it replaces. No other tileset SHALL load it.

Gold SHALL stay an accent on dark ground, and nothing in the dry floor SHALL move or flash.

#### Scenario: One set for floor and walls
- **WHEN** the surfaces of all tilesets are read
- **THEN** exactly `amber_dew` uses `forge_amber_resin`, for floor and walls, and it loads neither `ph_metal_plate` nor any other floor or wall set

#### Scenario: Seamless and small
- **WHEN** the three pictures of the set are measured
- **THEN** each is 1024 x 1024, the step across the outer edges is less than twice the step across the lines beside them, and together they are smaller than 400,594 bytes

#### Scenario: Gold is an accent
- **WHEN** the colour map is measured
- **THEN** golden pixels cover between 3 % and 15 % of it, and half of the map is darker than a third of its mean brightness

#### Scenario: Drops shine, resin does not
- **WHEN** the roughness of the set is measured
- **THEN** the golden drops are smoother than the dry resin by at least 0.2

#### Scenario: The floor stands still
- **WHEN** the dry floor material of `amber_dew` is examined
- **THEN** its colour, roughness, relief and light depend on no time value

#### Scenario: Warnings stay readable
- **WHEN** an attack marker is drawn on the measured colours of the resin floor
- **THEN** its outline keeps the contrast that markers have on every other floor

#### Scenario: No extra draw calls
- **WHEN** the same view of Amber Dew is drawn with the terrazzo and with the resin
- **THEN** the number of draw calls and triangles is equal

### Requirement: Drafting vellum of Schematic Vellum and Outpost IV
The floor and the walls of `schematic_vellum` and `hub_bleach` SHALL share the surface set `forge_drafting_vellum`, computed by a script of the project: white paper grain, thin graphite geometry, and crimson and cyan projection arcs in relief. The set SHALL repeat without a visible seam and SHALL NOT be larger than the scan it replaces. No other tileset SHALL load it.

#### Scenario: One set for floor and walls
- **WHEN** the surfaces of all tilesets are read
- **THEN** exactly `schematic_vellum` and `hub_bleach` use `forge_drafting_vellum`, each for floor and walls

#### Scenario: Seamless and small
- **WHEN** the three pictures of the set are measured
- **THEN** each is 1024 x 1024, the mean step across the outer edges is at most 2 of 255 levels larger than between the pixels beside them, and together they are smaller than 575,502 bytes

### Requirement: The drawing never looks like an attack
Attack warnings are filled shapes with a rim of at least 10 cm. Coloured ink on the vellum SHALL therefore only be strokes thinner than 3 cm and SHALL cover at most 1 % of the sheet. The sheet SHALL stay white, so that dark figures and figures struck to dark ink stand out.

#### Scenario: Arcs are no warnings
- **WHEN** the coloured pixels of the colour map are measured
- **THEN** they cover at most 1 % of the sheet, and no coloured spot is 5 pixels (3 cm) wide and high

#### Scenario: Warnings stay readable
- **WHEN** an attack marker is drawn on the measured colours of the vellum floor and of its crimson ink
- **THEN** its outline keeps a contrast of at least 3 to 1

#### Scenario: The sheet stays white
- **WHEN** the colour map is measured
- **THEN** its darkest hundredth is ink, and nine tenths of it are within a tenth of its mean brightness

### Requirement: Crystal of Polarized Prism
The floor and the walls of `polarized_prism` SHALL share the computed surface set `forge_prism_crystal`: ruby crystal plates, blistered dark glass and edges in turquoise and amber. The set SHALL repeat without a visible seam and SHALL NOT be larger than the scans it replaces.

#### Scenario: One set for floor and walls
- **WHEN** the surfaces of all tilesets are read
- **THEN** `polarized_prism` uses `forge_prism_crystal` for floor and walls, and no other tileset uses it

#### Scenario: Seamless and small
- **WHEN** the four pictures of the set are measured
- **THEN** each is 1024 x 1024, the step across the outer edges is less than 3 times the step across the lines beside them (a picture that does not repeat measures above 5), and together they are smaller than 706,214 bytes

### Requirement: Chevrons of Polarized Prism
Single wall faces of `polarized_prism` SHALL carry a dim chevron, turquoise with an amber point. It SHALL stand still, and the floor SHALL NOT carry one, because glowing marks on the floor announce attacks.

#### Scenario: Chevrons only on walls
- **WHEN** the floor and wall materials of `polarized_prism` are built
- **THEN** the chevron mask feeds the light of the wall and does not appear in the floor

#### Scenario: Chevrons stand still
- **WHEN** the light of the wall material is examined
- **THEN** it depends on no time value, so nothing flashes or moves

#### Scenario: Warnings stay readable
- **WHEN** an attack marker is drawn on the measured colours of the crystal floor
- **THEN** its outline keeps the contrast that markers have on every other floor

#### Scenario: The mask is loaded and released with the set
- **WHEN** the set is loaded and its Sector is left
- **THEN** all four textures count towards the memory of the Sector and are disposed once
