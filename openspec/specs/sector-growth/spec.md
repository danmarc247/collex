# sector-growth Specification

## Purpose

Set how large a generated sector is and how its rooms, enemy totals and density follow progress. The totals of campaign floors and the pack rules are in `enemy-placement`.

## Requirements

### Requirement: Sector side follows progress
A sector SHALL be a square whose side depends on progress: Tenement Row 170 cells, Foundry Vaults 180 cells, Stacks floor 0 186 cells and every deeper Stacks floor 196 cells, the capped side: the side at which the Stacks spawn target reaches the spawn cap. The level schema SHALL accept levels up to 320 cells a side, and no sector SHALL exceed that.

#### Scenario: First sector is the smallest
- **WHEN** a Tenement Row sector is generated for seed 7
- **THEN** its width and height are 170 cells

#### Scenario: Foundry is larger
- **WHEN** a Foundry Vaults sector is generated for seed 7
- **THEN** its width and height are 180 cells

#### Scenario: Stacks stop growing at the cap
- **WHEN** Stacks floors 0 to 14 are generated for seed 7
- **THEN** floor 0 is 186 cells a side and every floor from 1 on is 196 cells a side

### Requirement: Larger sectors have more rooms
A larger sector SHALL have more rooms, in proportion to its area, with room size limits unchanged.

#### Scenario: Room count follows area
- **WHEN** sectors of a smaller and a larger size are generated for the same theme and seed
- **THEN** the larger sector has more rooms, and its largest room is no larger than the theme's room limit

### Requirement: Totals rise with progress
The spawn target of a Stacks floor SHALL be min(600, ceil(floor cells / 100 x theme density)); that of a campaign floor is the range in `enemy-placement`, "Campaign floor total". Over seeds 1 to 40 the median spawn total SHALL be 165 to 185 in Tenement Row, 180 to 198 in Foundry Vaults and 520 to 599 on Stacks floor 0, and on the Stacks the median SHALL not fall from one floor to the next and SHALL be 600 from the capped floor on.

#### Scenario: Three zones in order
- **WHEN** seeds 1 to 40 are generated for Tenement Row, Foundry Vaults and Stacks floor 0
- **THEN** the median totals are inside their ranges and rise in that order

#### Scenario: Stacks reach the cap and stay there
- **WHEN** Stacks floors 0 to 14 are generated for seeds 1 to 40
- **THEN** each floor's median total is at least that of the floor before, and floors at the capped side hold 600

#### Scenario: Never more than the cap
- **WHEN** any sector is generated
- **THEN** it holds at most 600 spawns

### Requirement: Density never falls with depth
On the Stacks, enemies per 100 floor cells SHALL be at least the Build 136 value, and the median over seeds 1 to 40 SHALL not be lower on a deeper floor than on a shallower one by more than 8 % (at the capped side the total is fixed at 600 while the floor share still varies a little with depth).

#### Scenario: Not thinner than Build 136
- **WHEN** seeds 1 to 40 are generated for Stacks floors 0, 1, 6 and 12
- **THEN** every floor has at least 97 % of the Stacks' Build 136 density or holds 600 spawns

#### Scenario: Deep floors are not thinner
- **WHEN** Stacks floors 1, 6 and 12 are generated for seeds 1 to 40
- **THEN** the median density of floor 12 is at least 92 % of that of floor 6, and that of floor 6 at least 92 % of floor 1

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
