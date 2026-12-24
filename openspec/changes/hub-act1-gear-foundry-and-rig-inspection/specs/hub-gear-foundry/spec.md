# hub-gear-foundry Specification

## ADDED Requirements

### Requirement: Weapon rack state
The rack SHALL show the weapon classes and calibration levels of the weapons K-04 carries in the bag and the weapon slot. The rack fields of an existing save SHALL load with defaults for missing classes and SHALL accept only calibration levels from 0 to 15.
#### Scenario: Old rack state in a save
- **WHEN** a save without rack fields, or with only some weapon classes, is loaded
- **THEN** the missing classes are locked at calibration 0, and a level outside 0 to 15 is rejected

### Requirement: Physical Hub Weapon Rack Rendering
The game engine SHALL render a physical Weapon Rack prop in Outpost-04 using WebGPU/TSL instanced meshes that reflect unlocked weapon silhouettes with neon neon highlights and locked slots as dark placeholders, supporting `?forceWebGL=1`.
#### Scenario: Rendering unlocked versus locked weapons
- **WHEN** the Hub Weapon Rack is rendered in Outpost-04 (`projection_sanctuary`)
- **THEN** unlocked weapon slots display active TSL materials with sodium/cyan glow while locked slots appear as dim metallic silhouettes.
#### Scenario: WebGL fallback compatibility
- **WHEN** the game boots with `?forceWebGL=1`
- **THEN** the Hub Weapon Rack instanced meshes and TSL materials fall back cleanly without crashing or throwing rendering errors.

### Requirement: Rig Inspection Pad Interaction and Character Sheet
The game engine SHALL provide a glowing floor inspection pad next to Dr. Maren Solis in Outpost-04 that opens the 3-column Character Sheet directly into Rig Calibration and 3D K-04 Viewport mode upon interaction.
#### Scenario: Stepping and interacting with the Rig Inspection Pad
- **WHEN** K-04 steps onto the glowing floor inspection pad near Dr. Maren Solis and triggers interaction
- **THEN** the 3-column Character Sheet opens immediately pre-focused on Rig Calibration & 3D K-04 Viewport mode.

### Requirement: Diegetic Calibration Spark and Servo Pulse Feedback
Upgrading a weapon's calibration level at the bench SHALL trigger a brief diegetic spark/servo particle pulse at the physical bench prop in the 3D scene.
#### Scenario: Triggering calibration upgrade feedback
- **WHEN** the player successfully upgrades an item's calibration level at the rig inspection bench
- **THEN** a localized WebGPU/TSL spark and servo particle pulse emits from the physical bench prop position.

### Requirement: HUD Stat Delta Feedback for Calibration
Upgrading a weapon's calibration level SHALL generate instant `rollCounter` style stat delta floating text feedback within the HTML/CSS HUD overlay.
#### Scenario: Displaying stat delta in the HUD
- **WHEN** a calibration upgrade is applied in the character sheet rig calibration view
- **THEN** the HUD renders a floating stat delta indicator showing the attribute increase.

### Requirement: Deterministic Pure Sim Execution
The rack state in `src/sim` SHALL remain completely pure, deterministic, and free of `Math.random()`, `Date.now()`, or DOM references, running entirely in fixed simulation steps.
#### Scenario: Deterministic simulation step execution
- **WHEN** simulation steps run with fixed 1/60s deltas across multiple runs with the same seed and input list
- **THEN** weapon rack unlock states and calibration metrics yield identical results.
