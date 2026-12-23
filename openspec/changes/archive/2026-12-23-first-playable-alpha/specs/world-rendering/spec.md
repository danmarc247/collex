## ADDED Requirements

### Requirement: Boots on both backends
Every scene SHALL boot with `forceWebGL=1` and render without errors.

#### Scenario: Sector boots
- **WHEN** `/?test=1&seed=7&scene=tenement&forceWebGL=1` is opened
- **THEN** `__game.ready` becomes true, `__game.error` is null and no console error was logged

### Requirement: Render never changes state
Rendering SHALL read the simulation and never write to it.

#### Scenario: Frames do not change the snapshot
- **WHEN** a camera change renders a frame without stepping
- **THEN** the simulation part of the snapshot is unchanged

### Requirement: Budgets
A sector view SHALL stay within the mid tier of `GAME.md`: 300 draw calls and 500k triangles.

#### Scenario: Counters in budget
- **WHEN** the tenement sector has rendered one frame at the start position on the low tier used by test mode
- **THEN** draw calls are at most 300 and triangles at most 500000

### Requirement: Reference scene
The reference scene SHALL show the player character, props, the wet floor, the palette swatches, a strong highlight and a deep shadow from named fixed cameras.

#### Scenario: Reference gallery
- **WHEN** the cameras hero, top and low are selected in the reference scene
- **THEN** each screenshot matches its golden

#### Scenario: Deterministic picture
- **WHEN** two fresh pages run the same steps
- **THEN** their snapshots are equal

### Requirement: The world is drawn as hexagons
The level view SHALL draw the floor as hex cells and walls as stepped hex prisms on the same grid that the simulation uses, with the look of floor, walls, sky and fog taken from the level's regional tileset (see `regional-tilesets`) and the amount of weather and detail from the quality tier (see `quality-tiers`).

#### Scenario: Every prop is placed
- **WHEN** a level view is built
- **THEN** the props part reports as many props as the level data holds, and a prop drawn at (x, z) stands at the world position stored in the level

#### Scenario: Tileset changes the look only
- **WHEN** the tileset override changes between two renders of one level
- **THEN** the simulation part of the snapshot is unchanged

### Requirement: Presentation never changes pacing
Presentation effects (camera fly-by, hit-stop, screen shake, fade between levels) SHALL change only what is drawn or when steps run, never the result of a step.

#### Scenario: Test mode has no fly-by
- **WHEN** a level is entered in test mode
- **THEN** the camera snaps to the start point at once
