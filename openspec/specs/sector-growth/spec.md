# sector-growth Specification

## Purpose

Set how large a generated sector is and how its rooms, enemy totals and density follow progress. The totals of campaign floors and the pack rules are in `enemy-placement`.

## Requirements

### Requirement: Larger sectors have more rooms
A larger sector SHALL have more rooms, in proportion to its area, with room size limits unchanged.

#### Scenario: Room count follows area
- **WHEN** sectors of a smaller and a larger size are generated for the same theme and seed
- **THEN** the larger sector has more rooms, and its largest room is no larger than the theme's room limit

### Requirement: Calm opening
Spawns added to reach the area target SHALL follow the route-pressure bands of normal placement: a pack whose room has progress below 0.25 gets no extra members and is no larger than the theme's base pack maximum.

#### Scenario: Opening packs stay small
- **WHEN** seeds 1 to 40 of Tenement Row are generated
- **THEN** no pack in a room with progress below 0.25 has more members than the tenement base pack maximum

#### Scenario: A new character survives first contact
- **WHEN** the end-to-end check "the Auditor can hunt, kill, loot and paint the floor" runs unchanged on seed 7
- **THEN** it passes with at least 3 kills

### Requirement: Sectors stay valid and inside budgets

Every sector SHALL pass level validation on the first attempt with the exit reachable from the start. Generating the largest sector, one simulation step with every enemy in it awake, and its draw calls, triangles and texture memory per frame SHALL stay inside the budgets of `GAME.md` and `quality-tiers`.

#### Scenario: Still valid

- **WHEN** 300 seeds per theme are generated
- **THEN** every level passes validation on the first attempt

#### Scenario: Step budget

- **WHEN** the largest sector runs with every enemy awake
- **THEN** the mean step time is within the step budget on the benchmark

#### Scenario: Frame budgets

- **WHEN** the largest sector of each theme is shown at the mid tier from the standard cameras
- **THEN** draw calls and triangles are within the mid tier budget

### Requirement: Sector side per theme
Generated sectors SHALL be square with the sides below. The level schema SHALL accept up to 320 cells a side.

#### Scenario: First sector is the smallest
- **WHEN** a Tenement Row sector is generated for seed 7
- **THEN** its width and height are 82 cells

#### Scenario: Foundry is larger
- **WHEN** a Foundry Vaults sector is generated for seed 7
- **THEN** its width and height are 84 cells

#### Scenario: The Stacks have one size
- **WHEN** the Stacks floor is generated for seed 7
- **THEN** it is 108 cells a side, whatever depth is asked for

### Requirement: Totals per theme
The spawn target of the Stacks floor SHALL be min(600, ceil(floor cells / 100 x theme density)); that of a campaign floor is the range in `enemy-placement`, "Campaign floor total". Over seeds 1 to 40 the median spawn total SHALL be 165 to 185 in Tenement Row, 180 to 198 in Foundry Vaults and 240 to 320 on the Stacks floor.

#### Scenario: Three zones in order
- **WHEN** seeds 1 to 40 are generated for Tenement Row, Foundry Vaults and the Stacks floor
- **THEN** the median totals are inside their ranges and rise in that order

#### Scenario: Never more than the cap
- **WHEN** any sector is generated
- **THEN** it holds at most 600 spawns

### Requirement: Continuous combat sweep
Each generated floor SHALL connect all non-corridor rooms in one walk from start to exit without requiring a revisit. Alternate links SHALL skip at most two adjoining rooms at a time. Campaign floors SHALL retain 150 to 200 enemies and safe entry.

#### Scenario: Short alleys on a populated route
- **WHEN** a floor is built from a seed
- **THEN** the ordered route visits every room once, crosses only neighbouring plots and ends at the guarded exit
- **AND** no two successive interior combat rooms are empty
