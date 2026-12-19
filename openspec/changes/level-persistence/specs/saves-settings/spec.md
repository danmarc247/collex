## MODIFIED Requirements

### Requirement: What a run save holds
A save SHALL be JSON with `v` 2, the seed, the inventory (bag of at most 40 items, six equipped slots, stims at most 5, Scrip, Tape and Redactions, next item id) and the run counters kills, deaths, sectorsCleared, bestDepth, compliance (0 to 100), friction (0 to 100), fellFor, and the character level (1 to 99) and XP towards the next level (below the XP needed for that level, except at level 99). A save that fails validation, or whose item ids are not unique and below nextId, or whose equipped item sits in a foreign slot, SHALL be rejected and a fresh run started. Loading SHALL restore level and XP, and maximum health SHALL follow from the level.

#### Scenario: Round trip
- **WHEN** a save is written and read back
- **THEN** it validates and the new simulation starts with the same seed, inventory and counters

#### Scenario: Duplicate item ids
- **WHEN** a save holds two items with the same id
- **THEN** it is rejected and the run starts fresh

#### Scenario: Level and XP survive
- **WHEN** a save is written at level 7 with 55 XP and loaded
- **THEN** the level is 7, XP is 55, XP needed is that of level 7 and maximum health is 172

#### Scenario: Invalid level or XP
- **WHEN** a save holds level 0, level 100, a fractional level or XP at or above the XP needed
- **THEN** it is rejected and the run starts fresh

## ADDED Requirements

### Requirement: Older saves migrate
A save with `v` 1 (written before level and XP were saved) SHALL be upgraded on read to version 2 with level 1 and 0 XP, and then validated like any other save. The storage key stays `collex.save.v1`.

#### Scenario: Version 1 save
- **WHEN** a version 1 save without level and XP is read
- **THEN** it loads, the character is level 1 with 0 XP and 100 maximum health
