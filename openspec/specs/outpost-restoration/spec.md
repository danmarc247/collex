# outpost-restoration Specification

## Purpose

Turn finished replays into visible repairs of the outposts that the player chooses. Nothing decays, expires or runs while the player is away.

## Requirements

### Requirement: Repair the outposts through play
Collex SHALL preserve all progress without offline accrual, decay or missed rewards.

#### Scenario: Returning after a long absence
- **WHEN** returning after a long absence
- **THEN** the game shall preserve all progress without offline accrual, decay or missed rewards

### Requirement: Earn and choose a repair
A finished replay, with or without a contract, SHALL earn one repair. The player SHALL choose which broken outpost detail it restores by interacting with that detail, without any payment.

#### Scenario: Choosing a repair
- **WHEN** the player holds a repair and interacts with the broken detail of an outpost
- **THEN** the detail is shown repaired, a crew member says one line, and currencies, items and experience stay as they were

#### Scenario: The outposts keep their floor
- **WHEN** a detail is broken or repaired
- **THEN** the walkable cells and the layout of its outpost are the same in both states

#### Scenario: Damaged repair record
- **WHEN** a save holds no repair record or a damaged one
- **THEN** the character loads whole, and only the parts of the record that make sense are kept
