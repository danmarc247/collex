# prop-scatter Specification

## Purpose

Scatter decorative props in seeded clusters while keeping combat lanes, reserved areas and rendering budgets intact.

## Requirements

### Requirement: One adapter, one pinned package
Sector prop placement SHALL use `@homie-rocks/scatter` pinned to the exact version `0.1.0` in `package.json`, imported only by `src/sim/level/scatterAdapter.ts`. The adapter SHALL export three types used by the generator: a register of claimed discs, a route (polyline with a half-width) and a spacing index. `src/sim` SHALL still import neither `three` nor the DOM.

#### Scenario: Single import site
- **WHEN** the source tree is searched for the string `@homie-rocks/scatter`
- **THEN** it is found in `package.json`, in the lock file and in `src/sim/level/scatterAdapter.ts` and nowhere else

#### Scenario: Adapter contract
- **WHEN** the contract test claims a disc of radius 1.0 m at (10, 10), then asks whether a prop of radius 0.4 m at (11.2, 10) is blocked
- **THEN** it is blocked (distance 1.2 is less than 1.0 + 0.4), and a prop at (11.5, 10) is not blocked

#### Scenario: Route keep-out
- **WHEN** a route runs from (10, 10) to (40, 10) with half-width 2.4 m and a prop of radius 0.4 m is asked at (25, 12.7) and at (25, 13.0)
- **THEN** the first is blocked (2.7 is less than 2.4 + 0.4 = 2.8) and the second is not (3.0 is not less than 2.8)

### Requirement: Deterministic and isolated
Scatter SHALL use the level's existing `decoration` random stream and nothing else, so that the same theme, seed and depth give the same props byte for byte, and any change to the `spawns`, `lights` or `layout` streams SHALL NOT change the props. Scatter SHALL NOT call `Math.random()`, `Date.now()` or read frame time.

#### Scenario: Repeat build
- **WHEN** `buildLevel('tenement', 7, 0)` is built twice
- **THEN** the two `props` arrays are equal, element for element, including `yaw`

#### Scenario: Stream isolation
- **WHEN** the enemy placement step is replaced by a no-op in a test and `buildLevel('foundry', 11, 2)` is built
- **THEN** its `props` equal those of the normal build

#### Scenario: Golden hashes
- **WHEN** the level golden file is checked
- **THEN** every sector entry holds a new hash, and the hub entries and the reference level entry are unchanged

### Requirement: Density by tileset
Scatter SHALL read four numbers for the tileset of the sector (the same rule as `sectorTileset` in `src/sim/enemies/tilesets.ts`): `wallDensity`, `islandCells`, `looseChance` and `solidShareCap`, with the meanings and values of the reference below. The room kind SHALL scale `wallDensity`. The 5 hub tilesets have no row: hubs are authored maps and run no scatter.

#### Scenario: Table is complete
- **WHEN** the density table is read
- **THEN** it has one row for each of the 16 sector tilesets and none for hubs, every `wallDensity` is between 0.05 and 0.40 and every `solidShareCap` is between 0.08 and 0.26

#### Scenario: Worked example, corroded_noir combat room
- **WHEN** a combat room of 120 floor cells with 60 wall-side cells is decorated in a corroded_noir sector
- **THEN** it gets round(60 x 0.34 x 1.00) = 20 wall clutter props, floor(120 / 40) = 3 islands, and up to floor(120 / 30) = 4 loose spots of which about 0.55 are kept

#### Scenario: Same room, elite kind
- **WHEN** the same 60 wall-side cells belong to an elite room
- **THEN** wall clutter is round(60 x 0.34 x 0.50) = 10

#### Scenario: Stark tilesets are sparse
- **WHEN** 20 seeds are built for white_void and 20 for corroded_noir
- **THEN** the mean props per 100 floor cells of white_void is less than 40 per cent of that of corroded_noir

#### Reference: Density by tileset

| Tileset | wallDensity | islandCells | looseChance | solidShareCap |
|---|---|---|---|---|
| corroded_noir | 0.34 | 40 | 0.55 | 0.25 |
| subdeck_media | 0.30 | 45 | 0.45 | 0.24 |
| cyanotype_vault | 0.20 | 55 | 0.30 | 0.20 |
| sodium_lightbox | 0.24 | 50 | 0.30 | 0.22 |
| ferrofluid_forge | 0.36 | 38 | 0.50 | 0.26 |
| amber_dew | 0.26 | 48 | 0.35 | 0.22 |
| bloom_gallery | 0.12 | 80 | 0.10 | 0.12 |
| triptych_monolith | 0.08 | 90 | 0.05 | 0.10 |
| polarized_prism | 0.14 | 70 | 0.15 | 0.14 |
| white_void | 0.10 | 85 | 0.08 | 0.10 |
| schematic_vellum | 0.14 | 75 | 0.10 | 0.12 |
| frost_monolith | 0.14 | 70 | 0.12 | 0.14 |
| splintered_web | 0.12 | 80 | 0.10 | 0.12 |
| astrolabe_abyss | 0.10 | 85 | 0.08 | 0.10 |
| synaptic_cortex | 0.16 | 65 | 0.18 | 0.16 |
| wet_room_finale | 0.06 | 95 | 0.04 | 0.08 |

| Number | Meaning |
|---|---|
| `wallDensity` | fraction of wall-side cells that get clutter |
| `islandCells` | floor cells of a room per island, rooms of 80 cells or more only |
| `looseChance` | chance that each of `floor(area / 30)` loose spots gets litter |
| `solidShareCap` | largest share of a room's floor cells that solid props may cover |

Scale of `wallDensity` by room kind: start 0.25, corridor 0.15, combat 1.00, elite 0.50, boss 0.35, exit 0.40, vendor 0.70, anchor 0 (stamped templates carry their own props).

### Requirement: Keep-outs in metres
Scatter SHALL refuse a prop whose disc (radius 0.4 m for small, 0.7 m for solid props taller than 1.2 m) overlaps: the route from start to exit, as a polyline through the room centres of the route with half-width 2.4 m; any other link, half-width 1.6 m; a station, 3.0 m (vendor 3.5 m); the start, 6.0 m; and the exit, 5.0 m. The existing connectivity check (`canBlock`) SHALL also still apply to every solid prop.

#### Scenario: Route stays open
- **WHEN** every sector of seeds 1 to 30 is built
- **THEN** no prop centre lies within 2.4 m of the route polyline, and a disc of the player's collision radius can walk from start to exit without touching a solid prop

#### Scenario: Start and exit clear
- **WHEN** any sector is built
- **THEN** no solid prop centre lies within 6.0 m of the start or 5.0 m of the exit

#### Scenario: Stations clear
- **WHEN** a sector with a vendor station is built
- **THEN** no prop centre lies within 3.5 m of the vendor and 3.0 m of any other station

### Requirement: Spacing between props
Scatter SHALL keep a centre spacing of at least 1.1 m between solid props and at least 0.7 m otherwise.

#### Scenario: Spacing
- **WHEN** the props of a sector are compared two by two
- **THEN** no two solid props are closer than 1.1 m and no pair of any kind is closer than 0.7 m

### Requirement: Room keeps floor for fights
After scatter, every combat, elite and boss room SHALL keep at least 55 per cent of its floor cells free of props, and solid props SHALL cover at most the tileset's `solidShareCap` of its floor cells, so that the enemy placement step that runs after it finds its pack sites.

#### Scenario: Free floor
- **WHEN** seeds 1 to 30 are built for each of 3 themes (tenement, foundry, stacks)
- **THEN** every combat, elite and boss room has at least 55 per cent free floor cells

#### Scenario: Solid share
- **WHEN** a ferrofluid_forge sector is built
- **THEN** no room has more than 26 per cent of its floor covered by solid props, and with the cap 0.10 of triptych_monolith no room there has more than 10 per cent

### Requirement: Wall clutter in banks
Clutter along a wall run SHALL be placed in banks (runs of consecutive props) of 2 to 5 cells, separated by gaps of 2 to 6 cells drawn from the stream, until the room's wall clutter count of the tileset table is met, instead of one random choice per cell.

#### Scenario: Rhythm
- **WHEN** a wall run of at least 16 cells in a room with `wallDensity` of at least 0.2 is read
- **THEN** no bank is longer than 5 cells and no gap longer than 8 cells (6, plus 2 where a corner or door cuts the run)

#### Scenario: Count met
- **WHEN** a room has 60 wall-side cells and an effective density of 0.34
- **THEN** it holds 20 clutter props, or fewer only when the keep-outs left no free cell, and a test names that case

### Requirement: Prop budget per sector
A sector SHALL hold at most `min(1200, floor(0.12 x floor cells))` props, and at least 300 when it has 2500 or more floor cells. When the count is over the limit, scatter SHALL drop props in this order until it fits: loose litter, then island props, then wall clutter; inside a class, the prop placed last first. Camera posts, telescreens and red barrels (the 4 to 8 quota) SHALL be trimmed last.

#### Scenario: Limit formula
- **WHEN** a sector has 6000 floor cells
- **THEN** its prop limit is min(1200, 720) = 720

#### Scenario: Small level trimmed
- **WHEN** a test level with 400 floor cells would receive 90 props
- **THEN** the limit is 48, the result has 48 props, the loose litter is gone first and every red barrel of the quota is still there

#### Scenario: Frame cost
- **WHEN** the fixed camera of the level view test renders a sector at the low tier
- **THEN** draw calls stay at 110 or fewer (the existing limit), props add at most one draw call per prop kind in use per pass (colour and shadow separately, both included in the 110 total), no more than 8 kinds are in use per tileset, and the prop triangles in view stay at 120000 or fewer

### Requirement: Free yaw for litter
A non-solid prop (rubble, cable_spool, chair, office_chair) SHALL carry an optional `yaw` in radians, one of 16 steps (multiples of pi / 8) drawn from the stream, and the props view SHALL use it instead of the quarter turn `rot` when it is present. Solid props SHALL carry no `yaw`. The change SHALL add no draw call and no material.

#### Scenario: Yaw only on litter
- **WHEN** the props of a sector are read
- **THEN** every prop with a `yaw` is non-solid, every `yaw` is a multiple of pi / 8 below 2 pi, and no solid prop has one

#### Scenario: Drawn rotated
- **WHEN** a rubble prop has `yaw` 3 pi / 8
- **THEN** its instance matrix rotates it by 3 pi / 8 about the vertical axis, and the instanced mesh count of the level is unchanged

#### Scenario: Old levels still load
- **WHEN** a saved level without any `yaw` is loaded
- **THEN** it passes the schema and draws with `rot` as before
