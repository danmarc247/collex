## ADDED Requirements

### Requirement: Six distinct Installment boss archetypes
`TILESET_ECOLOGIES` SHALL assign each Zone boss across Installments I–V to one of 6 distinct boss visual archetypes (`ref-55` Ochre-Gold Biomechanical Sovereign, `ref-56` Cobalt Mechanical Leviathan, `ref-57` Chrome Swept-Fin Dreadnought, `ref-58` High-Voltage Ink Colossus, `ref-59` Four-Armed Masked Wraith, `ref-60` Pale Monochrome Sovereign), each with unique shared geometry and TSL material response matching its Installment palette.

#### Scenario: All six archetypes represented in ecology registry
- **WHEN** `TILESET_ECOLOGIES` is queried across all 16 Zone tilesets
- **THEN** all 6 boss archetype identifiers appear in the registry and no two distinct archetypes return identical silhouette geometry

#### Scenario: Boss character geometry and draw-call budget
- **WHEN** any of the 6 boss archetypes is spawned in `ActorsView`
- **THEN** its added mesh subtree uses at most 8,000 triangles and shares cached geometries and materials with zero per-spawn GPU buffer leaks on disposal

### Requirement: End Boss silhouette and deterministic multi-phase combat pattern
The Installment V Finale boss (`THE INTERLOCUTOR`, `ref-65` & `ref-66`) SHALL render as a dark-chrome biomechanical colossus with crimson pinpoint optics and cyan flare crest, and SHALL execute a deterministic `1/60 s` fixed-step telegraph cycle combining multi-ribbon cleave sweeps, concentric halo charge rings, piercing lance beams, and branching ground lightning fissures.

#### Scenario: Deterministic End Boss telegraph sequence
- **WHEN** two identical simulations run the End Boss encounter with the same seed and player inputs for 600 fixed steps (`10 s`)
- **THEN** both simulations emit identical boss telegraph types, timings, hit coordinates, and `snapshot()` states

#### Scenario: Ground lightning fissure and lance telegraph readability
- **WHEN** the End Boss enters its lance beam or ground fissure wind-up phase
- **THEN** a visible `TelegraphLayer` warning geometry renders along the exact impact trajectory before damage resolves

### Requirement: Sunlit split-monolith Finale chamber
When the active tileset is the Installment V Finale (`wet_room_finale`, `ref-71`), `LevelView` SHALL construct monumental brutalist split monoliths with concentric crimson-rimmed circular apertures, calm geometric water channels, horizon greenery, drifting aerial silhouettes, and directional sunlight bands synchronized with `createTakramAtmosphere`.

#### Scenario: Finale landmark presence and daylight scatter
- **WHEN** `LevelView` builds a level with the Installment V Finale tileset (`?forceWebGL=1`)
- **THEN** `createTakramAtmosphere` reports `active: true`, the split-monolith landmark group is mounted in the level scene, and total draw calls remain within the active quality tier budget

### Requirement: Pure hard sci-fi presentation
All boss names, telegraph identifiers, UI callouts, and Finale chamber descriptions across all 6 archetypes SHALL use 100% hard science-fiction terminology with zero theatrical or film-set words and zero names of other games.

#### Scenario: Terminology audit on boss specs and strings
- **WHEN** the boss ecology entries and boss UI callout strings are matched against forbidden theatrical and external franchise terms
- **THEN** zero matches occur
