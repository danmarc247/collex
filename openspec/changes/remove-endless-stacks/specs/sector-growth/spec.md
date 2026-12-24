## ADDED Requirements

### Requirement: Sector side per theme
A sector SHALL be a square whose side depends on progress: Tenement Row 170 cells, Foundry Vaults 180 cells, and the one Stacks floor (Debug previews of Sectors III to V) 196 cells, the side at which its spawn target reaches the spawn cap. The level schema SHALL accept levels up to 320 cells a side, and no sector SHALL exceed that.

#### Scenario: First sector is the smallest
- **WHEN** a Tenement Row sector is generated for seed 7
- **THEN** its width and height are 170 cells

#### Scenario: Foundry is larger
- **WHEN** a Foundry Vaults sector is generated for seed 7
- **THEN** its width and height are 180 cells

#### Scenario: The Stacks have one size
- **WHEN** the Stacks floor is generated for seed 7
- **THEN** it is 196 cells a side, whatever depth is asked for

### Requirement: Totals per theme
The spawn target of the Stacks floor SHALL be min(600, ceil(floor cells / 100 x theme density)); that of a campaign floor is the range in `enemy-placement`, "Campaign floor total". Over seeds 1 to 40 the median spawn total SHALL be 165 to 185 in Tenement Row, 180 to 198 in Foundry Vaults and 600 on the Stacks floor.

#### Scenario: Three zones in order
- **WHEN** seeds 1 to 40 are generated for Tenement Row, Foundry Vaults and the Stacks floor
- **THEN** the median totals are inside their ranges and rise in that order

#### Scenario: Never more than the cap
- **WHEN** any sector is generated
- **THEN** it holds at most 600 spawns

## REMOVED Requirements

### Requirement: Totals rise with progress
**Reason**: Scenarios about endless floors went, and a modified requirement cannot drop scenarios.
**Migration**: See "Totals per theme".

### Requirement: Sector side follows progress
**Reason**: Scenarios about endless floors went, and a modified requirement cannot drop scenarios.
**Migration**: See "Sector side per theme".

### Requirement: Density never falls with depth
**Reason**: There is one Stacks floor, so there is no depth to compare. Its area target stays in "Totals per theme".
**Migration**: None: endless floors are gone (owner, 23 Dec 2026).
