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

### Requirement: Endless floors grow harder
Stacks floors SHALL scale size, enemy count and pack size with depth. The grid side SHALL be 128 plus 8 per floor up to 176 cells, the spawn total range SHALL rise by 24 per floor up to 480, pack sizes SHALL rise by 1 every 2 floors up to 16, and from floor 4 on the sector SHALL gain plywood floor, 6 percent at floor 4 and 6 percent more per further floor, capped at 50 percent.

#### Scenario: Deeper is denser
- **WHEN** stacks floor 1 and floor 8 are generated for seed 7
- **THEN** floor 8 has a higher depth value, a 176 by 176 grid against 136 by 136, and more spawns (436 against 304)

#### Scenario: Caps hold
- **WHEN** stacks floor 40 is generated
- **THEN** the grid is 176 cells wide and the level has at most 480 spawns

### Requirement: Sector size and enemy density
Each sector theme SHALL have a base grid side and a spawn total range, and a sector SHALL hold between those totals before depth scaling: tenement 136 cells and 190 to 260 enemies, foundry 148 cells and 240 to 320, stacks 128 cells and 210 to 290.

#### Scenario: Tenement size
- **WHEN** tenement is generated for seed 7 and depth 1
- **THEN** the grid is 136 by 136 and it holds 228 spawns

#### Scenario: Foundry size
- **WHEN** foundry is generated for seed 7 and depth 1
- **THEN** the grid is 148 by 148 and it holds 293 spawns

### Requirement: Six map layouts
Each sector SHALL pick one of six macro layouts (maze, prairie, cave, courtyard, spoke_ring, catwalk_islands) from its own layout random stream, and the layout SHALL change the room size, corridor width and loop chance used for that sector.

#### Scenario: Layout follows the seed
- **WHEN** a sector is generated twice for one theme, seed and depth
- **THEN** both use the same layout

#### Scenario: Layouts differ
- **WHEN** sectors are generated for 50 seeds
- **THEN** more than one layout appears

### Requirement: Sector structure
A generated sector SHALL have one start room, one exit room with the exit station, and an elite room (a boss room in the foundry) linked to the exit room, and no enemy SHALL spawn in the start room or within 8 m of the start point. A sector SHALL hold at most 260 lights and 480 spawns.

#### Scenario: Guarded exit
- **WHEN** any sector is generated
- **THEN** a room of kind elite or boss is linked to the exit room

#### Scenario: Clear start
- **WHEN** any sector is generated
- **THEN** no spawn lies within 8 m of the start point and none is in the start room

#### Scenario: Hub grid
- **WHEN** the hub is built
- **THEN** its grid is 40 by 30 cells, it has no spawns and its seven stations are merchant, gaffer, supervisor, vending, proptable, dubbing and gate
