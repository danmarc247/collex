## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Continuous combat sweep
Each generated floor SHALL connect all non-corridor rooms in one walk from start to exit without requiring a revisit. Alternate links SHALL skip at most two adjoining rooms at a time. Campaign floors SHALL retain 150 to 200 enemies and safe entry.

#### Scenario: Short alleys on a populated route
- **WHEN** a floor is built from a seed
- **THEN** the ordered route visits every room once, crosses only neighbouring plots and ends at the guarded exit
- **AND** no two successive interior combat rooms are empty
