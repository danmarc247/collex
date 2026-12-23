# local-simulation-session Specification

## Purpose

The one local session that runs the simulation, checks player requests and hands plain data to the view, in the browser and in Node.

## Requirements

### Requirement: One local clock
The running game SHALL route gameplay advances through the local session exactly once per fixed tick.

#### Scenario: One local clock
- **WHEN** three input ticks run before a rendered frame
- **THEN** the clock advances three times and events arrive once in tick order, including after a level change

### Requirement: Safe hub transactions
The session SHALL validate player requests, keep privileged operations separate and return explicit command results.

#### Scenario: Safe hub transactions
- **WHEN** a paused hub receives a valid purchase, an unaffordable purchase and a player request for debug currency
- **THEN** only the valid purchase changes inventory, the HUD receives all outcomes and combat time stays fixed

### Requirement: Stable observations
Presentation SHALL consume typed, serializable HUD and world projections without live ECS references.

#### Scenario: Stable observations
- **WHEN** entities despawn, items change and a second observation is published
- **THEN** the first snapshot remains unchanged, the latest includes removals and JSON round trips preserve values

### Requirement: Headless campaign replay
The local session SHALL run the full campaign in Node without browser globals and preserve deterministic outcomes.

#### Scenario: Headless campaign replay
- **WHEN** the same seed and action list run twice through all sectors, a reload and the finale
- **THEN** checkpoint summaries, event order and endings match across runs and the browser reference

### Requirement: Enforced module boundaries
Architecture checks SHALL reject bypasses of the session and direct implementation dependencies between sectors.

#### Scenario: Enforced module boundaries
- **WHEN** fixtures introduce direct HUD stepping, presentation ECS access or an import of another sector’s private implementation
- **THEN** each fixture fails the appropriate rule and legitimate shared contracts pass

### Requirement: Performance and presentation parity
The migration SHALL preserve GAME.md budgets including simulation under 4 ms per step and normal frames at most 33 ms.

#### Scenario: Performance and presentation parity
- **WHEN** representative combat and travel are measured with snapshots enabled
- **THEN** the recorded measurements meet the budgets and WebGL 2 boot and HUD regression checks pass
