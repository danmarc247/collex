## ADDED Requirements

### Requirement: Levels are validated data
The game SHALL load every level, generated or hand-built, only through the level schema.

#### Scenario: Hub passes the schema
- **WHEN** the hub level is built
- **THEN** it parses with the level schema and holds the stations merchant, gaffer, supervisor, vending, proptable, dubbing and gate

#### Scenario: Malformed level is rejected
- **WHEN** a level with a tile array shorter than w*h is validated
- **THEN** validation fails

### Requirement: Deterministic sector generation
The generator SHALL return the same level, byte for byte, for the same theme, seed and depth.

#### Scenario: Same seed, same level
- **WHEN** a sector is generated twice with one theme, seed and depth
- **THEN** both results are deeply equal

#### Scenario: Golden hashes
- **WHEN** tenement, foundry and stacks are generated for the fixed seeds of the golden file
- **THEN** each level hash equals the stored hash

### Requirement: Every seed yields a valid sector
A generated sector SHALL have a walkable path from start to exit, all spawns, props, lights and stations on floor cells inside the grid, no solid prop on the start-to-exit path, and at least one hand-set anchor room.

#### Scenario: Property test over seeds
- **WHEN** sectors are generated for 200 arbitrary seeds per theme
- **THEN** every one passes the validator

#### Scenario: Failed attempts are replaced
- **WHEN** an attempt fails validation
- **THEN** the generator retries with a derived seed and fails loudly after 20 attempts

### Requirement: Stacks depth scaling
Stacks generation SHALL use a grid side of 186 at depth 0 and 196 thereafter. First-pass spawn targets start at 240 to 300 and rise by 50 every two floors starting at floor 2, capped at 590 to 600. The upper pack bound rises from 12 by one every two floors up to 16. The plywood share rises by 6 percentage points per floor from 6 percent at floor 4 to a cap of 50 percent.

#### Scenario: Deeper is denser
- **WHEN** Stacks floors 1 and 8 are generated for seed 7
- **THEN** both grids are 196 by 196 and the first-pass targets rise from 240 to 300 on floor 1 to 440 to 500 on floor 8

#### Scenario: Caps hold
- **WHEN** Stacks floor 40 is generated
- **THEN** the grid is 196 cells wide and the level has at most 600 spawns

### Requirement: Sector size and enemy density
Campaign floors SHALL hold 150 to 200 enemies including elites and bosses. Tenement and Foundry SHALL use first-pass targets of 165 to 185 and 180 to 198 respectively.

#### Scenario: Tenement size
- **WHEN** tenement is generated for seed 7 and depth 1
- **THEN** the grid is 170 by 170 and it holds 150 to 200 enemies

#### Scenario: Foundry size
- **WHEN** foundry is generated for seed 7 and depth 1
- **THEN** the grid is 180 by 180 and it holds 150 to 200 enemies

### Requirement: Six map layouts
Each sector SHALL pick one of six macro layouts (maze, prairie, cave, courtyard, spoke_ring, catwalk_islands) from its own layout random stream, and the layout SHALL change the room size, corridor width and loop chance used for that sector.

#### Scenario: Layout follows the seed
- **WHEN** a sector is generated twice for one theme, seed and depth
- **THEN** both use the same layout

#### Scenario: Layouts differ
- **WHEN** sectors are generated for 50 seeds
- **THEN** more than one layout appears

### Requirement: Sector structure
A generated sector SHALL have one start room, one exit room with the exit station, and an elite room (a boss room in the foundry) linked to the exit room, and no enemy SHALL spawn in the start room or within 8 m of the start point. A sector SHALL hold at most 260 lights and 600 spawns.

#### Scenario: Guarded exit
- **WHEN** any sector is generated
- **THEN** a room of kind elite or boss is linked to the exit room

#### Scenario: Clear start
- **WHEN** any sector is generated
- **THEN** no spawn lies within 8 m of the start point and none is in the start room

#### Scenario: Hub grid
- **WHEN** Outpost I is built
- **THEN** its grid is 48 by 36 cells, it has no spawns and its seven stations are merchant, gaffer, supervisor, vending, proptable, dubbing and gate
