## MODIFIED Requirements

### Requirement: What a run save holds
A save SHALL be JSON with `v` 2, the seed, the inventory, the run counters, the character level and the XP towards the next level, each within the limits of the reference below. An invalid save SHALL be handled by *Recovery from an unreadable save* of `save-recovery`; item ids that are not unique and below nextId, or an equipped item in a foreign slot, make it invalid. Loading SHALL restore level and XP, and maximum health SHALL follow from the level. A best depth SHALL NOT be written.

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

#### Scenario: Save with a best depth
- **WHEN** a save from before 24 Dec 2026 without an Outpost record holds 1 cleared sector and best depth 3
- **THEN** it loads in the hub of the fourth Outpost and the next save holds no best depth

#### Reference: What a run save holds

| Part | Content and limits |
|---|---|
| inventory | bag of at most 40 items, six equipped slots, stims at most 5, Scrip, Alloy & Bolts and Cipher Keys, next item id |
| run counters | kills, deaths, sectorsCleared, compliance (0 to 100), friction (0 to 100), fellFor |
| character | level 1 to 30 and XP below the next threshold until the cap. Writes at level 30 store 0 XP. Valid legacy level values from 31 through 99 migrate to 30 |
