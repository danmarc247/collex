# six-boss-archetypes Specification

## Purpose

Every boss of the campaign has a body of its own that is recognised at a glance, and the End Boss warns of each attack before it strikes. This spec sets the shapes, the warnings and the last arena.

## Requirements

### Requirement: Six distinct Sector boss archetypes
`TILESET_ECOLOGIES` SHALL assign each Zone boss across Sectors I–V to one of 6 distinct boss visual archetypes (`ref-55` Ochre-Gold Biomechanical Sovereign, `ref-56` Cobalt Mechanical Leviathan, `ref-57` Chrome Swept-Fin Dreadnought, `ref-58` High-Voltage Ink Colossus, `ref-59` Four-Armed Masked Wraith, `ref-60` Pale Monochrome Sovereign), each with unique shared geometry and TSL material response matching its Sector palette.

#### Scenario: All six archetypes represented in ecology registry
- **WHEN** `TILESET_ECOLOGIES` is queried across all 16 Zone tilesets
- **THEN** all 6 boss archetype identifiers appear in the registry and no two distinct archetypes return identical silhouette geometry

#### Scenario: Boss character geometry and draw-call budget
- **WHEN** any of the 6 boss archetypes is spawned in `ActorsView`
- **THEN** its added mesh subtree uses at most 8,000 triangles and shares cached geometries and materials with zero per-spawn GPU buffer leaks on disposal

### Requirement: End Boss silhouette and deterministic multi-phase combat pattern
The Sector V Finale boss (`THE PALE SOVEREIGN`, `ref-65` & `ref-66`) SHALL render as a dark-chrome biomechanical colossus with crimson pinpoint optics and cyan flare crest, and SHALL execute a deterministic `1/60 s` fixed-step telegraph cycle combining multi-ribbon cleave sweeps, concentric halo charge rings, piercing lance beams, and branching ground lightning fissures.

#### Scenario: Deterministic End Boss telegraph sequence
- **WHEN** two identical simulations run the End Boss encounter with the same seed and player inputs for 600 fixed steps (`10 s`)
- **THEN** both simulations emit identical boss telegraph types, timings, hit coordinates, and `snapshot()` states

#### Scenario: Ground lightning fissure and lance telegraph readability
- **WHEN** the End Boss enters its lance beam or ground fissure wind-up phase
- **THEN** a visible `TelegraphLayer` warning geometry renders along the exact impact trajectory before damage resolves

### Requirement: Sunlit split-monolith Finale chamber
The last arena (`wet_room_finale`, `ref-71`) SHALL open onto daylight as a backdrop behind its dark, flooded floor and the chair: split concrete slabs with round, crimson-rimmed openings, and behind them a painted view of water, shore, sunlit sky and still birds. The backdrop SHALL stand on every quality tier, in no other place, and outside the walkable floor.

#### Scenario: Backdrop belongs to the last arena
- **WHEN** the arena is drawn on the low tier and then left
- **THEN** the backdrop was there, its geometry is freed, and no other place has one

### Requirement: The Finale backdrop leaves the fight as it is
The backdrop of the last arena SHALL NOT change the light on the floor, the fight, its marks or their contrast. Parts between the camera and the arena SHALL sink out of view. The backdrop SHALL NOT blink or flash, and SHALL stand still with reduced motion.

#### Scenario: Daylight behind an unchanged floor
- **WHEN** the arena is drawn on the mid tier with `?forceWebGL=1`, from the chair and from eight places near its wall, with and without the backdrop
- **THEN** daylight shows beyond the floor, no pixel of the walkable floor differs by more than 2 of 255 steps, and the backdrop adds two draw calls within the tier budget

#### Scenario: Calm light
- **WHEN** the backdrop is drawn twice, one second apart
- **THEN** without edge smoothing no pixel differs by more than 8 of 255 steps, with it at most 20 pixels of a 480 × 270 picture do, and none differs at all with reduced motion

### Requirement: Pure hard sci-fi presentation
All boss names, telegraph identifiers, UI callouts, and Finale chamber descriptions across all 6 archetypes SHALL use 100% hard science-fiction terminology with zero theatrical or film-set words and zero names of other games.

#### Scenario: Terminology audit on boss specs and strings
- **WHEN** the boss ecology entries and boss UI callout strings are matched against forbidden theatrical and external franchise terms
- **THEN** zero matches occur

### Requirement: Sector-specific boss transitions
Sector III and IV bosses SHALL use their own stage transitions at 75, 50 and 25 percent health, except the Sector IV capstone at 50 and 25 percent. The three attack cadence tiers in Sectors III and IV SHALL change at 50 and 25 percent. The finale SHALL retain 75 and 40 percent. Bosses with bespoke transitions SHALL skip the default 66 and 33 percent phase shifts.

#### Scenario: One phase system per fight
- **WHEN** a boss with bespoke transitions crosses 66 or 33 percent without crossing a sector threshold
- **THEN** no extra shockwave, immunity or phase event occurs
