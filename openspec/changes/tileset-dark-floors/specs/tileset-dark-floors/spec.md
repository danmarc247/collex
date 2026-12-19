## ADDED Requirements

### Requirement: Per-tileset Poly Haven floor surface registry
A `TILESET_FLOOR` table SHALL map every entry in `TILESETS` (all 21 tilesets across 5 Installments) to a `FloorSetId` in `FLOOR_SETS` (the 12 CC0 Poly Haven / scanned 1K WebP sets), scale repeat, and surface motif (`standard`, `honeycomb`, `chalk_cell`, `hairline`). Floor albedo SHALL normalize the scanned color map by `FloorSetAsset.mean` before applying the tileset tint.

#### Scenario: Complete mapping across 21 tilesets
- **WHEN** `TILESET_FLOOR` is read for every key of `TILESETS`
- **THEN** all 21 tilesets resolve to a valid `FloorSetId` in `FLOOR_SETS`, and adjacent Installment biomes use distinct physical texture sets rather than sharing one `concrete_floor` scan

#### Scenario: Mean-normalized tinting
- **WHEN** a floor material is built for `ph_slate` and `ph_terrazzo` with the same target tint
- **THEN** both normalize against `FLOOR_SETS[id].mean` so brightness does not collapse on dark scans or blow out on pale scans

### Requirement: Refcounted on-demand floor texture loading
`retainFloorSet` SHALL load only the active tileset's `color`, `normal`, and `orm` WebP maps on demand and expose a `ready` promise awaited by `LevelView.ready`. `releaseFloorSet` SHALL dispose GPU `Texture` buffers when the last user releases the set while retaining decoded image cache entries.

#### Scenario: Retain and release lifecycle
- **WHEN** a level retains `ph_hangar_concrete`, awaits `ready`, and disposes its `LevelView`
- **THEN** `releaseFloorSet('ph_hangar_concrete')` decrements the reference count to 0 and disposes its three GPU textures without throwing

### Requirement: Chiaroscuro dark-biome lighting and solid opaque void
For tilesets with `whiteMode: false`, ambient hemisphere fill and `scene.environmentIntensity` SHALL stay low enough that unlit hexes recede into deep shadow while normal-mapped wet puddles and PCF key/local pool lights define floor relief (`DESIGN.md`, `MOOD.md` `ref-12`). Unwalkable exterior space and wall tops SHALL remain pure `#000000` matte void (`ref-77`), and `whiteMode: true` tilesets SHALL retain high-key alabaster lighting (`ref-20`).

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
