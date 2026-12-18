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
Stacks floors SHALL scale enemy level and pack size with depth.

#### Scenario: Deeper is denser
- **WHEN** stacks floor 1 and floor 8 are generated for one seed
- **THEN** floor 8 has more spawns and a higher depth value
