# Spec: codex-bestiary-and-telemetry-archive

## Purpose

Defines deterministic bestiary kill tracking, weapon and relic discovery codex state, sector telemetry log archives, and persistent storage of codex unlocks.

## Requirements

### Requirement: Bestiary Tracking
The simulation must track enemy kill counts, observed rare affixes, and recorded weaknesses per enemy type deterministically.
#### Scenario: Recording enemy kills updates bestiary counter
- Given a clean simulation state
- When an enemy of type `scout-drone` is eliminated
- Then bestiary kill count for `scout-drone` increments by 1

### Requirement: Weapon and Relic Codex
The simulation must record weapon and relic discoveries and unlock lore details upon first pickup.
#### Scenario: Picking up a weapon unlocks its codex entry
- Given a weapon entity `pulse-rifle` in the uncollected state
- When the player collects `pulse-rifle`
- Then the weapon codex state marks `pulse-rifle` as discovered

### Requirement: Sector Lore Archive
The simulation must record collected data logs and sector telemetry items.
#### Scenario: Collecting a lore log updates archive state
- Given an uncollected sector log `log-sector-01`
- When the player interacts with `log-sector-01`
- Then the sector archive unlocks `log-sector-01`

### Requirement: Persistent Save-State Unlocks
The engine must persist codex and bestiary unlocks using key-value storage.
#### Scenario: Unlocks persist across reload via storage
- Given unlocked bestiary entries in memory
- When persistence save and load cycles execute
- Then unlocked entries remain identical
