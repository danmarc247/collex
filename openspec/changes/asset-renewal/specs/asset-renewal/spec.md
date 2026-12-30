# asset-renewal Specification

## Purpose

Every model in the game comes from the same modern asset work and looks like part of one world.

## ADDED Requirements

### Requirement: Known origin
Every model the game draws SHALL have one entry that names its origin and its state: rebuilt, old, or kept with a reason.

#### Scenario: Missing entry
- **WHEN** a model file or kit part is drawn without an entry
- **THEN** the check fails and names it

### Requirement: No old models left
At the end of this change no drawn model SHALL be a scan, an automatic reconstruction from a picture, or a kit part made only of plain boxes and cylinders. Kept exceptions SHALL carry a reason.

#### Scenario: Closing check
- **WHEN** the table is read before closing
- **THEN** no entry has the state old, and no replaced file remains in the published folder

### Requirement: One family
Rebuilt models SHALL use only their Zone's palette and the shared materials, with worn edges and visible construction at the normal game distance.

#### Scenario: Object beside an enemy
- **WHEN** a rebuilt object stands beside an enemy of the same Zone
- **THEN** its colours stay inside that Zone's palette limits

### Requirement: Play stays the same
Replacing a model SHALL NOT change its footprint, collision, pivot, interaction distance or warning time.

#### Scenario: Same replay
- **WHEN** a recorded run is replayed after the replacement
- **THEN** it ends in the same state

### Requirement: Budgets hold
Each rebuilt model SHALL stay within the limits in `GAME.md`, and a full fight on `mid` SHALL stay at or below 500,000 triangles.

#### Scenario: Full fight
- **WHEN** the crowded benchmark scene runs on `mid`
- **THEN** the triangle count is at most 500,000 and the draw calls are no higher than before
