## ADDED Requirements

### Requirement: Density per theme
First-pass targets SHALL be 165–185 for Tenement (step 0), 180–198 for Foundry (step 1, reserving room for a later boss), and 240–300 for the Stacks floor. Only Stacks SHALL add packs toward min(600, ceil(floor cells × Build 136 theme density / 100)) as defined in `sector-growth`. All sectors SHALL cap spawns at 600. One tuning file SHALL document each value.

#### Scenario: Stacks target
- **WHEN** the Stacks floor is generated
- **THEN** its first-pass target range is 240 to 300

#### Scenario: Counts inside the curve
- **WHEN** 40 random seeds of tenement, foundry and Stacks floors are generated
- **THEN** every sector holds at most 600 spawns, and every Stacks floor at least 97 % of its area target

## MODIFIED Requirements

### Requirement: Campaign floor total
Every generated floor of the 15 campaign zones SHALL hold 150 to 200 enemies in total, bosses and elites included, whatever its map size (owner decision, 21 Dec 2026). The total SHALL be reached with fewer packs: pack sizes, the spacing inside and between packs, and the map size SHALL not depend on it. The numbers SHALL be a campaign setting of their own, so the Stacks and the 600 spawn cap do not change with them.

#### Scenario: Every campaign zone stays in range
- **WHEN** floors of Tenement Row and Foundry Vaults and of every campaign zone roster are generated for many seeds
- **THEN** each holds at least 150 and at most 200 spawns

#### Scenario: Packs keep their size
- **WHEN** Tenement Row and Foundry Vaults floors are generated for seeds 1 to 40
- **THEN** the median pack has at least 7 members

#### Scenario: Route stays guarded
- **WHEN** a campaign floor is generated for seeds 1 to 40
- **THEN** every room on the shortest path from start to exit whose centre is more than 20 m from the start holds a pack; on a route too long for the floor's total the packs are spread along it, with at most 3 rooms in a row left empty

#### Scenario: Endless play is separate
- **WHEN** the Stacks floor is generated
- **THEN** its range, area target and cap are those of "Density per theme"

### Requirement: Safe start
No spawn SHALL stand within 12 m of the start, in the start room, or within 20 m of the start with a clear line of sight to it over floor cells.

#### Scenario: Safe radius
- **WHEN** 60 random sectors of every theme are generated
- **THEN** no spawn is within 12 m of the start and none is in the start room

#### Scenario: Out of view
- **WHEN** a spawn is 15 m from the start in the same open chamber with only floor between them
- **THEN** it is rejected; at 15 m behind a wall it is allowed

### Requirement: Pack templates from roles
Ordinary packs SHALL be built from templates of roles: squad (front 3-5, ranged 2-3, runner 1-2), skirmish (runner 3-5, front 2, ranged 1-2), firing line (ranged 3-5, front 2-3), heavy post (heavy 1, front 2-3, ranged 1-2), swarm (one swarm species), elite guard (elite 1, front 2-4, ranged 1-2, runner 1-2, heavy 0-1) and ambush (runner 3-5, front 2-3, ranged 1). Extra members from progress go to the first non-elite role. Swarms use their species range and depth cap.

#### Scenario: Pack sizes stay readable near the surface
- **WHEN** tenement, foundry and Stacks sectors are generated for seeds 1 to 3
- **THEN** no pack has more than 16 members

#### Scenario: Runners never alone
- **WHEN** any pack with a runner-based member is placed outside a swarm
- **THEN** it holds at least 3 members that are not runners

#### Scenario: Swarm size by step
- **WHEN** a swarm pack is drawn on step 0, step 3 and step 9
- **THEN** it has at most 16, 20 and 30 members, and all members are one swarm species

### Requirement: Elites lead a pack that can rally
Every elite SHALL stand in a pack with at least 3 non-elite escorts, at least 3 of them within 4 m of the elite. One in every max(2, 4 - floor(step / 2)) room packs SHALL be an elite guard.

#### Scenario: Escorts around the elite
- **WHEN** 60 random sectors are generated
- **THEN** every elite's pack has 3 or more non-elite members and 3 or more of them stand within 4 m of it

#### Scenario: Elite share
- **WHEN** tenement, foundry and Stacks sectors are generated for seeds 1 to 3
- **THEN** each holds at least one elite per six packs

## REMOVED Requirements

### Requirement: Density curve by depth step
**Reason**: Scenarios about endless floors went, and a modified requirement cannot drop scenarios.
**Migration**: See "Density per theme".
