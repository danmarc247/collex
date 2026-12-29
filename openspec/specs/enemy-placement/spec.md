# enemy-placement Specification

## Purpose

Decide how many enemies a generated floor holds, where their packs stand and which roles form a pack, so that pressure rises along the route and the start stays safe.

## Requirements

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

### Requirement: Pressure rises along the route
Rooms SHALL be weighted by their progress, the walk distance of their centre from the start divided by that of the exit: below 0.25 weight 0.6 and no extra members, 0.25 to 0.5 weight 1.0, 0.5 to 0.75 weight 1.3 and one extra member per pack, from 0.75 weight 1.6 and two extra members.

#### Scenario: Second half is busier
- **WHEN** 30 tenement seeds are generated and spawns are split by progress of their cell
- **THEN** summed over all seeds, cells past half the route hold more spawns than cells before it

### Requirement: Safe start
No spawn SHALL stand within 12 m of the start, in the start room, or within 20 m of the start with a clear line of sight to it over floor cells.

#### Scenario: Safe radius
- **WHEN** 60 random sectors of every theme are generated
- **THEN** no spawn is within 12 m of the start and none is in the start room

#### Scenario: Out of view
- **WHEN** a spawn is 15 m from the start in the same open chamber with only floor between them
- **THEN** it is rejected; at 15 m behind a wall it is allowed

### Requirement: Valid spawn cells
Every spawn SHALL stand on a floor cell without any prop, reachable on foot from the start, and no two spawns SHALL share a cell. Members of different packs SHALL be at least 2 cells apart, so packs do not merge into one blob.

#### Scenario: Reachable, free and apart
- **WHEN** 60 random sectors are generated
- **THEN** every spawn cell is floor, carries no prop, is reachable from the start, is unique, and spawns of different packs are at least 2 m apart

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

### Requirement: Front line toward the player
Within a pack, members SHALL take the pack's nearest free cells; the elite takes the seed cell; front and heavy members take the cells with the shortest walk from the start, ranged members the longest.

#### Scenario: Ranged behind the front
- **WHEN** a squad is placed
- **THEN** the mean walk distance from the start of its ranged members is at least that of its front members

### Requirement: Sites by map logic
Placement SHALL fill, in order: the elite or boss room; anchor rooms with 3 or more spawn marks; one pack in every room on the room path from start to exit; one firing line in each of the 2 + floor(step / 2) longest corridor segments past 30 % of the route (at most 5); an ambush or heavy post in each dead-end room; a firing line of 4 to 6 in the exit room at least 4 m from the exit; then room packs by weight until the target.

#### Scenario: Route is guarded
- **WHEN** 30 random sectors are generated
- **THEN** every room on the room path from start to exit, other than the start and exit rooms, whose centre is more than 20 m from the start holds at least one spawn

#### Scenario: Corridor blockers
- **WHEN** a tenement sector with seed 7 is generated
- **THEN** at least one pack stands in a corridor segment

#### Scenario: Exit watch
- **WHEN** an exit room has room for a pack
- **THEN** its spawns stand at least 4 m from the exit point

### Requirement: Room capacity and pack spacing
A generated room SHALL hold at most 1 ordinary pack below 70 cells, 2 below 140 cells and 3 from 140 cells, and the seed cells of any two packs SHALL be at least 8 m apart.

#### Scenario: Large chambers hold spaced packs
- **WHEN** 30 random sectors are generated and a room holds two or more packs
- **THEN** the centroids of any two of its packs are at least 5 m apart

#### Scenario: Capacity per room
- **WHEN** 30 random sectors are generated
- **THEN** no generated combat room below 70 cells holds more than one pack

### Requirement: Enemies match their tileset
The sim SHALL pick the sector's tileset with the view's rule: tenement subdeck_media for even seeds and corroded_noir for odd, foundry ferrofluid_forge for even and sodium_lightbox for odd, Stacks the 14-entry rotation at (depth + (seed and 255)) mod 14. Every spawn SHALL name a species of that tileset's roster, and its kind SHALL be the species' base kind.

#### Scenario: Same tileset as the view
- **WHEN** 200 random tenement, foundry and Stacks levels are resolved by the view and the sim
- **THEN** both name the same tileset

#### Scenario: Species from the roster
- **WHEN** a tenement sector with an odd seed is generated
- **THEN** every spawn's species starts with Noir_ or is the corroded_noir roster's, and each spawn's kind equals that species' base kind

#### Scenario: Tiers by role
- **WHEN** any sector is generated
- **THEN** elite spawns outside anchors and the boss room use elite species, the foundry boss uses the boss species, swarm packs use swarm species, and no understudy appears outside the boss room

### Requirement: Species health for ordinary enemies
A non-elite spawn SHALL start with its kind's health times its species' health multiplier, rounded and at least 1. Elites and the boss SHALL keep their elite and boss health.

#### Scenario: Swarm and heavy health
- **WHEN** a level 1 Noir Mite (runner base, health 0.22) and a level 1 Noir Juggernaut (enforcer base, health 2.4) spawn as non-elites
- **THEN** their health is round(runner health x 0.22) and round(enforcer health x 2.4)

### Requirement: Placement keeps other streams and the budget
Placement SHALL draw only from the sector's spawns stream, so tiles, props and lights equal those of the same seed before this change. One simulation step SHALL stay under 4 ms with every enemy of the densest sector awake.

#### Scenario: Layout unchanged
- **WHEN** a sector is generated with this change
- **THEN** its tiles, surfaces, rooms, props and lights match the same seed's level without spawns

#### Scenario: Same seed, same spawns
- **WHEN** a sector is generated twice with the same theme, seed and depth
- **THEN** both spawn lists are equal

### Requirement: Density per theme
Unassigned preview targets SHALL be 165–185 for Tenement (step 0), 180–198 for Foundry (step 1, reserving room for a later boss), and 240–300 for the Stacks floor. Only Stacks SHALL add packs toward min(600, ceil(floor cells × Build 136 theme density / 100)) as defined in `sector-growth`. All sectors SHALL cap spawns at 600. One tuning file SHALL document each value.

#### Scenario: Stacks target
- **WHEN** the Stacks floor is generated
- **THEN** its first-pass target range is 240 to 300

#### Scenario: Counts inside the curve
- **WHEN** 40 random seeds of tenement, foundry and Stacks floors are generated
- **THEN** every sector holds at most 600 spawns, and every Stacks floor at least 97 % of its area target

### Requirement: Campaign density by player level
Campaign floors SHALL draw from a reserve of up to 198 placed enemies. Deploy whole packs to reach 150 enemies through level 5, 174 at levels 6–10 and all available packs from level 11. Retain the first pack in every occupied room, elites, floor guards and point encounters. Level gains SHALL NOT spawn extra enemies on the current floor.

#### Scenario: Density rises after levels 5 and 10
- **WHEN** the same campaign floor is entered at player levels 5, 6, 10 and 11
- **THEN** density increases at 6 and 11 with unchanged terrain, encounter coverage and paid enemy order

### Requirement: Quiet travel
After a kill and a pause in combat, campaign travel SHALL attract at most one nearby reachable mobile pack per patrol check, retaining normal wake and final cleanup rules.

#### Scenario: Close a quiet gap
- **WHEN** a player travels between fights without nearby active enemies
- **THEN** the nearest eligible pack approaches while distant packs wait
