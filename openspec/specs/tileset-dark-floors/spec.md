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

### Requirement: Draw-call and WebGL 2 fallback budgets
Wiring per-tileset floor sets and chiaroscuro lighting SHALL keep the reference level view (`tests/browser/levelView.browser.test.ts`) at or below `110` draw calls, within per-tier `GAME.md` budgets (`150` low / `300` mid / `600` high), and boot cleanly with `?forceWebGL=1`.

#### Scenario: Reference level draw-call budget
- **WHEN** the reference `LevelView` renders with the wired `TILESET_FLOOR` and chiaroscuro lighting under `?forceWebGL=1`
- **THEN** total draw calls stay at or below `110` with zero runtime errors and zero shader timeouts
