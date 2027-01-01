# reward-lines Specification

## Purpose

Show the gains from leveling and the equipment dropped in a cleared Zone without interrupting play.

## Requirements

### Requirement: Level gains
The level line SHALL show the new level, additional maximum health and relative weapon damage increase from leveling, without delaying input.

#### Scenario: Several levels at once
- **WHEN** a single award crosses several levels
- **THEN** the line reports the total gains from the starting level to the last level reached

### Requirement: Zone gear tally
The game SHALL report the count and highest rarity of equipment dropped in a campaign Zone run in one passing notice after boss payout, without a new panel or pause.

#### Scenario: A resumed run pays out
- **WHEN** a player continues a saved run and defeats its boss
- **THEN** the notice includes earlier recorded gear and the boss payout once, ignores currency and starts the next run at zero
