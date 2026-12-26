## MODIFIED Requirements

### Requirement: Density per theme
Unassigned preview targets SHALL be 165–185 for Tenement (step 0), 180–198 for Foundry (step 1, reserving room for a later boss), and 240–300 for the Stacks floor. Only Stacks SHALL add packs toward min(600, ceil(floor cells × Build 136 theme density / 100)) as defined in `sector-growth`. All sectors SHALL cap spawns at 600. One tuning file SHALL document each value.

#### Scenario: Stacks target
- **WHEN** the Stacks floor is generated
- **THEN** its first-pass target range is 240 to 300

#### Scenario: Counts inside the curve
- **WHEN** 40 random seeds of tenement, foundry and Stacks floors are generated
- **THEN** every sector holds at most 600 spawns, and every Stacks floor at least 97 % of its area target

## ADDED Requirements

### Requirement: Campaign density by player level
Campaign floors SHALL draw from a reserve of up to 198 placed enemies. Deploy whole packs to reach 150 enemies through level 5, 174 at levels 6–10 and all available packs from level 11. Retain the first pack in every occupied room, elites, floor guards and point encounters. Level gains SHALL NOT spawn extra enemies on the current floor.

#### Scenario: Density rises after levels 5 and 10
- **WHEN** the same campaign floor is entered at player levels 5, 6, 10 and 11
- **THEN** density increases at 6 and 11 with unchanged terrain, encounter coverage and paid enemy order
