# sector-scale Specification

## Purpose

TBD - created by archiving change bigger-sectors. Update Purpose after archive.

## Requirements

### Requirement: Sector size
A generated sector SHALL be a square whose side is set by progress as the change `growing-sectors` (capability `sector-growth`) rules: Tenement Row 170 cells (1.25 times its Build 136 side of 136), Foundry Vaults 180, Stacks floor 0 186 and every deeper Stacks floor 196, the side at which the Stacks spawn target reaches the cap. The level schema SHALL accept levels up to 320 cells a side.

#### Scenario: Tenement is larger
- **WHEN** a tenement sector is generated at depth 1
- **THEN** its width and height are at least 170 cells

#### Scenario: Schema accepts the larger size
- **WHEN** a level of 320 by 320 cells is validated
- **THEN** the schema accepts it

#### Scenario: Stacks grow to the capped side
- **WHEN** stacks sectors are generated at depth 0, 1, 6 and 30
- **THEN** the depth 1 sector is larger than the depth 0 one, and depths 1, 6 and 30 are all at the capped side

### Requirement: More places, not emptier ones
A larger sector SHALL have more rooms, in proportion to its area, with room size limits unchanged. Every sector SHALL still pass level validation on the first attempt with the exit reachable from the start.

#### Scenario: Room count follows area
- **WHEN** sectors of the old and the new size are generated for the same theme and seed
- **THEN** the new sector has more rooms, and its largest room is no larger than the theme's room limit

#### Scenario: Still valid
- **WHEN** 300 seeds per theme are generated at the new size
- **THEN** every level passes validation on the first attempt

### Requirement: Enemy density does not drop
Enemies per 100 floor cells on a Stacks floor SHALL be at least the Build 136 value for the same depth, up to the spawn cap. Campaign floors have a fixed total instead (`enemy-placement`, "Campaign floor total").

#### Scenario: Density kept
- **WHEN** a Stacks floor is generated at the new size
- **THEN** its enemies per 100 floor cells is at least the value recorded for Build 136 at that depth, or its enemy total equals the spawn cap

### Requirement: Budgets hold at the larger size
At the new size, generating one sector SHALL stay within the generation budget, one simulation step with the whole sector awake SHALL stay within the step budget, and draw calls, triangles and texture memory per frame SHALL stay within the tier budgets of `GAME.md`.

#### Scenario: Frame budgets
- **WHEN** the largest sector of each theme is shown at the mid tier from the standard cameras
- **THEN** draw calls and triangles are within the mid tier budget

#### Scenario: Step budget
- **WHEN** the largest sector runs with every enemy awake
- **THEN** the mean step time is within the step budget on the benchmark
