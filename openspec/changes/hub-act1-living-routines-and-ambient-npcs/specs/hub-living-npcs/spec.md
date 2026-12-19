# hub-living-npcs Specification

## ADDED Requirements

### Requirement: Named Hub Triad Schedules
The simulation SHALL execute deterministic waypoint schedules for named hub triad NPCs (`Pell Hargreave`, `Dr. Maren Solis`, `Vesper Kroll`) within Outpost-04 using `@yantra-core/sutra` and `yuka` paths.

#### Scenario: Triad Waypoint Navigation
- **WHEN** the simulation ticks in Outpost-04 with a valid seed
- **THEN** Pell Hargreave, Dr. Maren Solis, and Vesper Kroll follow their designated maintenance and inspection waypoints deterministically across ticks.

#### Scenario: Triad Proximity Pause and Face
- **WHEN** protagonist K-04 approaches within 3.5 meters of any named triad NPC
- **THEN** the NPC SHALL pause its waypoint schedule and rotate to face K-04 smoothly.

### Requirement: Ambient Outpost Crew Roster
The simulation SHALL populate Outpost-04 with three non-vendor ambient crew members (sump sweeper, off-shift runner on bench, crate courier) following shift-dependent patrol and idle routines.

#### Scenario: Ambient Crew Shift Cycles
- **WHEN** Outpost-04 is initialized under different active shift cycles
- **THEN** the sump sweeper, off-shift runner, and crate courier occupy their respective shift-dependent patrol paths or rest benches.

### Requirement: Proximity Diegetic Barks
The system SHALL generate and render diegetic ambient barks for NPCs using `tracery-grammar` and Ink hooks via `WorldTextLayer` with strict cooldown gates.

#### Scenario: Bark Generation and Cooldown
- **WHEN** an NPC's proximity trigger is met and the bark cooldown timer has expired
- **THEN** a grounded hard sci-fi bark is generated and dispatched to `WorldTextLayer`.

### Requirement: Hard Sci-Fi Tone Enforcement
The narrative generator SHALL maintain 100% grounded hard sci-fi terminology at `kband == 0` with zero film-set terms, allowing subtle deadpan slips only at higher `know()` values.

#### Scenario: Zero Film-Set Terms at Base Knowledge
- **WHEN** dialogue barks are evaluated at `kband == 0`
- **THEN** no meta or film-set terminology appears in the rendered output.

### Requirement: Pure Simulation Determinism
All NPC routine pathfinding, waypoint selection, and state transitions SHALL execute entirely within `src/sim` without importing `three` or the DOM, ensuring deterministic replay per seed.

#### Scenario: Deterministic Simulation Replay
- **WHEN** running simulation step ticks with identical seed and inputs
- **THEN** all NPC positions and states match exactly across independent runs.

### Requirement: Renderer Object Sync
The rendering pipeline SHALL synchronize ECS NPC positions and orientations to scene graph `Object3D` instances without modifying simulation state.

#### Scenario: Scene Graph Synchronization
- **WHEN** the render sync phase executes after simulation steps
- **THEN** visual representations of NPCs reflect their exact simulated coordinates and facing vectors.
