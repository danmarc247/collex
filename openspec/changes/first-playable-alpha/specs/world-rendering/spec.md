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
- **WHEN** the tenement sector has rendered one frame at the start position
- **THEN** draw calls are at most 300 and triangles at most 500000

### Requirement: Reference scene
The reference scene SHALL show the player character, props, the wet floor, the palette swatches, a strong highlight and a deep shadow from named fixed cameras.

#### Scenario: Reference gallery
- **WHEN** the cameras hero, top and low are selected in the reference scene
- **THEN** each screenshot matches its golden

#### Scenario: Deterministic picture
- **WHEN** two fresh pages run the same steps
- **THEN** their snapshots are equal
