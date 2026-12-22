# Spec: codex-bestiary-and-telemetry-archive

## Purpose

Defines deterministic bestiary kill tracking, weapon and relic discovery codex state, sector telemetry log archives, and persistent storage of codex unlocks.

## Requirements

### Requirement: Bestiary Tracking
The simulation MUST track enemy kill counts, observed rare affixes, and recorded weaknesses per enemy type deterministically.
#### Scenario: Recording enemy kills updates bestiary counter
- **GIVEN** a clean simulation state
- **WHEN** an enemy of type `scout-drone` is eliminated
- **THEN** bestiary kill count for `scout-drone` increments by 1

### Requirement: Weapon and Relic Codex
The simulation MUST record weapon and relic discoveries and unlock lore details upon first pickup.
#### Scenario: Picking up a weapon unlocks its codex entry
- **GIVEN** a weapon entity `pulse-rifle` in the uncollected state
- **WHEN** the player collects `pulse-rifle`
- **THEN** the weapon codex state marks `pulse-rifle` as discovered

### Requirement: Sector Lore Archive
The simulation MUST record collected data logs and sector telemetry items.
#### Scenario: Collecting a lore log updates archive state
- **GIVEN** an uncollected sector log `log-sector-01`
- **WHEN** the player interacts with `log-sector-01`
- **THEN** the sector archive unlocks `log-sector-01`

### Requirement: Persistent Save-State Unlocks
The engine MUST persist codex and bestiary unlocks using key-value storage.
#### Scenario: Unlocks persist across reload via storage
- **GIVEN** unlocked bestiary entries in memory
- **WHEN** persistence save and load cycles execute
- **THEN** unlocked entries remain identical
