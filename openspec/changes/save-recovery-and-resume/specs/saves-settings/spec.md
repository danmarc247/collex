## MODIFIED Requirements

### Requirement: What a run save holds
A save SHALL be JSON with `v` 2, the seed, the inventory, the run counters, the character level and the XP towards the next level, each within the limits of the reference below. A save that fails validation, or whose item ids are not unique and below nextId, or whose equipped item sits in a foreign slot, SHALL be rejected and handled by *Recovery from an unreadable save* of `save-recovery`. Loading SHALL restore level and XP, and maximum health SHALL follow from the level.

#### Scenario: Round trip
- **WHEN** a save is written and read back
- **THEN** it validates and the new simulation starts with the same seed, inventory and counters

#### Scenario: Duplicate item ids
- **WHEN** a save holds two items with the same id
- **THEN** it is rejected and recovery starts

#### Scenario: Level and XP survive
- **WHEN** a save is written at level 7 with 55 XP and loaded
- **THEN** the level is 7, XP is 55, XP needed is that of level 7 and maximum health is 172

#### Scenario: Invalid level or XP
- **WHEN** a save holds level 0, level 100, a fractional level or XP at or above the next threshold before level 30
- **THEN** it is rejected and recovery starts

#### Reference: What a run save holds

| Part | Content and limits |
|---|---|
| inventory | bag of at most 40 items, six equipped slots, stims at most 5, Scrip, Tape and Redactions, next item id |
| run counters | kills, deaths, sectorsCleared, bestDepth, compliance (0 to 100), friction (0 to 100), fellFor |
| character | level 1 to 30 and XP below the next threshold until the cap. Writes at level 30 store 0 XP. Valid legacy level values from 31 through 99 migrate to 30 |
