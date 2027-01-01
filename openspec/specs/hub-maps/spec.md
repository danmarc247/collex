# hub-maps Specification

## Purpose

Give each outpost a fixed, safe layout, with reachable services and a visual identity
that matches its Sector. Preserve access to unlocked outposts across saves.

## Requirements

### Requirement: Five fixed hub maps
The game SHALL have five hub maps, one for each hub tileset: projection_sanctuary, hub_foundry, hub_gallery, hub_bleach and hub_collapse. Each map SHALL be fixed data in the repository. Building a hub SHALL NOT use the seed or any random number for its layout, props, stations or lights.

#### Scenario: Same hub for every seed
- **WHEN** the hub of sector II is built with seed 7 and again with seed 99
- **THEN** tiles, surfaces, props, stations, lights and rooms are identical in both levels

#### Scenario: Five different layouts
- **WHEN** all five hubs are built
- **THEN** no two of them have the same tile grid

#### Scenario: Size
- **WHEN** any hub is built
- **THEN** it is at least 40 by 30 cells and at most 64 by 48 cells

### Requirement: Hub chosen by sector
The hub map and tileset SHALL match the index `|depth| mod 5` in the order above. Default entry uses the furthest unlocked outpost. Explicit travel selects the requested unlocked hub. Completing the preceding Sector unlocks an outpost once. Repeating an exit SHALL NOT advance it. Older saves SHALL keep their unlocked outposts. [Save recovery](../save-recovery/spec.md) governs unfinished floors.

#### Scenario: Map and tileset agree
- **WHEN** the hub is built with depth 3
- **THEN** the map is the hub_bleach map and the view draws it with the hub_bleach tileset

#### Scenario: New game
- **WHEN** a new character first reaches an outpost
- **THEN** the hub is the projection_sanctuary map

#### Scenario: Later sector
- **WHEN** the player has reached sector III and returns to the hub
- **THEN** the hub is the hub_gallery map

#### Scenario: Loading a save
- **WHEN** a saved game whose furthest outpost is Sector III is loaded without a floor to resume
- **THEN** the game opens in the hub_gallery map, not in projection_sanctuary

#### Scenario: Replaying a zone opens nothing
- **WHEN** the first zone is cleared five times
- **THEN** the player still returns to projection_sanctuary and the transit to Outpost II stays closed

#### Scenario: Old save keeps its outposts
- **WHEN** a save without the furthest outpost and with 2 used exits is loaded
- **THEN** the game opens in the hub_gallery map and Outpost II stays open

#### Scenario: Forced sector for review
- **WHEN** the game is booted with `scene=hub&depth=3`
- **THEN** the hub is the hub_bleach map

#### Scenario: Hub named on arrival
- **WHEN** the player stands in the hub of sector n (0 to 4)
- **THEN** the place banner shows that hub's own label (for example "OUTPOST IV // BLEACHED SANCTUARY") and no depth line

### Requirement: Every hub is a valid, safe level
Every hub SHALL pass the level schema, SHALL have no enemy spawns, and SHALL have its exit at its start. All floor cells SHALL be reachable on foot from the start.

#### Scenario: All floor reachable
- **WHEN** any hub is built and walked from its start
- **THEN** every floor cell that is not under a solid prop is reached

#### Scenario: No enemies
- **WHEN** any hub is built
- **THEN** it has zero spawns

### Requirement: Stations in every hub
Every hub SHALL hold each of the seven stations exactly once: merchant, gaffer, supervisor, vending, proptable, dubbing and gate. Each station SHALL have at least 2 m of free floor in front of it, SHALL be at least 6 cells from every other station, and SHALL have a light within 4 cells.

#### Scenario: Seven stations
- **WHEN** any hub is built
- **THEN** it has exactly seven stations, one of each kind

#### Scenario: Room to stand
- **WHEN** the cells in front of a station are checked in any hub
- **THEN** the two cells in the direction the station faces are walkable

#### Scenario: Stations are lit
- **WHEN** any station of any hub is checked
- **THEN** at least one light lies within 4 cells of it

### Requirement: Each hub has its own mood
A hub's lights SHALL use only colours from that hub's palette as listed with its map, and the first hub SHALL NOT be lit mostly by cold white tubes.

#### Scenario: Sanctuary is not an office
- **WHEN** the projection_sanctuary hub is built
- **THEN** fewer than half of its lights are cold white tubes

### Requirement: Compact working outposts
Each outpost SHALL offer a walk of at most 32 metres from arrival to the gate and its own working wall detail. Reduced motion SHALL hold the mechanism still.

#### Scenario: Return to combat
- **WHEN** a player arrives at any outpost
- **THEN** a floor path to the gate is at most 32 metres long

#### Scenario: Machinery at rest
- **WHEN** reduced motion is enabled in each outpost
- **THEN** its distinct machine remains visible and stationary without adding collision or an interaction
