# hub-gear-foundry Specification

## Purpose

The gear corner of Outpost-04: weapon rack, inspection pad and calibration, and what each of them shows.

## Requirements

### Requirement: Weapon rack state
The rack SHALL show the weapon classes and calibration levels of the weapons K-04 carries in the bag and the weapon slot. The rack fields of an existing save SHALL load with defaults for missing classes and SHALL accept only calibration levels from 0 to 15.
#### Scenario: Old rack state in a save
- **WHEN** a save without rack fields, or with only some weapon classes, is loaded
- **THEN** the missing classes are locked at calibration 0, and a level outside 0 to 15 is rejected

### Requirement: Physical Hub Weapon Rack Rendering
The game engine SHALL render a physical Weapon Rack prop in Outpost-04 using WebGPU/TSL instanced meshes that reflect unlocked weapon silhouettes with neon highlights and locked slots as dark placeholders, supporting `?forceWebGL=1`.
#### Scenario: Rendering unlocked versus locked weapons
- **WHEN** the Hub Weapon Rack is rendered in Outpost-04 (`projection_sanctuary`)
- **THEN** unlocked weapon slots display active TSL materials with sodium/cyan glow while locked slots appear as dim metallic silhouettes.
#### Scenario: WebGL fallback compatibility
- **WHEN** the game boots with `?forceWebGL=1`
- **THEN** the Hub Weapon Rack instanced meshes and TSL materials fall back cleanly without crashing or throwing rendering errors.

### Requirement: Rig Inspection Pad Interaction and Character Sheet
Outpost-04 SHALL have a glowing floor pad next to Dr. Maren Solis. On the pad the interact key SHALL open the character sheet with the 3D rig, and the prompt SHALL say so, also where the station of Dr. Solis is in reach.
#### Scenario: Stepping and interacting with the Rig Inspection Pad
- **WHEN** K-04 stands on the pad and presses the interact key
- **THEN** the character sheet opens on the character with the 3D rig, and no station panel opens

#### Scenario: One step beside the pad
- **WHEN** K-04 stands outside the pad in reach of Dr. Solis and presses the interact key
- **THEN** the talk or the service of Dr. Solis opens

### Requirement: Diegetic Calibration Spark and Servo Pulse Feedback
A successful calibration SHALL throw sparks and a ring at the bench in the 3D scene. With Reduced motion only a still ring SHALL show. A refused calibration SHALL leave no mark.
#### Scenario: Triggering calibration upgrade feedback
- **WHEN** the player calibrates an item at a bench
- **THEN** sparks and a ring appear at the position of that bench

### Requirement: HUD Stat Delta Feedback for Calibration
After a successful calibration the bench panel SHALL name the item, its new level and each raised stat with the old and the new value. The new value SHALL roll up, or stand at once with Reduced motion. Screen readers SHALL get the finished text once.
#### Scenario: Displaying stat delta in the HUD
- **WHEN** the player calibrates a weapon from +2 to +3
- **THEN** the panel shows the weapon with +3 and its damage before and after, until the panel closes

### Requirement: Deterministic Pure Sim Execution
The rack state in `src/sim` SHALL remain completely pure, deterministic, and free of `Math.random()`, `Date.now()`, or DOM references, running entirely in fixed simulation steps.
#### Scenario: Deterministic simulation step execution
- **WHEN** simulation steps run with fixed 1/60s deltas across multiple runs with the same seed and input list
- **THEN** weapon rack unlock states and calibration metrics yield identical results.
