# navigation Specification

## Purpose

TBD - created by archiving change as-built-baseline. Update Purpose after archive.

## Requirements

### Requirement: Walkability grid
Navigation SHALL treat a hex cell as walkable when it is floor and holds no solid prop that is still unbroken. A world point outside the grid SHALL map to no cell and SHALL be not walkable.

#### Scenario: Solid prop blocks its cell
- **WHEN** a nav grid is built for a level with a solid crate on a floor cell
- **THEN** that cell is not walkable and its floor neighbours are

#### Scenario: Broken prop is ignored
- **WHEN** the nav grid is built with the crate's index in the set of broken props
- **THEN** the crate's cell is walkable

#### Scenario: Outside the grid
- **WHEN** the cell of a point with negative x is asked
- **THEN** the answer is no cell (index -1)

### Requirement: Flow field over six neighbours
The flow field SHALL give every cell its travel cost to the goal cell across the six hex neighbours, 2 per step, and SHALL stop growing at a cost of 120 (60 steps). Cells that are not reached SHALL hold the unreachable value 65535.

#### Scenario: Cost grows by two per step
- **WHEN** a field is filled toward a goal on open floor
- **THEN** the goal costs 0, its six neighbours cost 2 and cells three steps away cost 6

#### Scenario: Range limit
- **WHEN** a cell is 61 steps from the goal along the shortest path
- **THEN** its cost is unreachable

#### Scenario: Walls are not entered
- **WHEN** a wall separates a cell from the goal and the only way round is 10 steps long
- **THEN** its cost is 2 times the length of the shortest walkable path, never the straight-line cost

### Requirement: Flow rebuilds when the target changes
The shared enemy flow field SHALL be rebuilt toward the player's cell only when that cell changes or walkability changed, and breaking a solid prop SHALL force the next rebuild.

#### Scenario: Standing still costs nothing
- **WHEN** the player stays in the same cell for 30 steps
- **THEN** the field is filled once, in the first of them

#### Scenario: Breaking a crate reopens a path
- **WHEN** the only solid prop in a one-cell gap is broken
- **THEN** the gap is walkable and the field is rebuilt on the next step

### Requirement: Descending a field
Descending a field from a point SHALL return the unit direction toward the centre of the cheapest walkable neighbour and SHALL report failure when the point is outside the grid, unreachable, already at the goal, or no neighbour is cheaper.

#### Scenario: Step toward the goal
- **WHEN** a point stands 5 steps from the goal on open floor
- **THEN** the returned direction points at the centre of a neighbour that costs 8 and has length 1

#### Scenario: At the goal
- **WHEN** the point is inside the goal cell
- **THEN** descending returns false

### Requirement: Line of sight over hexes
Line of sight between two world points SHALL be true when sampling the segment every 0.279 m (0.45 of the circumradius) meets no wall hex and stays inside the grid. Solid props SHALL NOT block it.

#### Scenario: Open floor
- **WHEN** both points are on floor with only floor between them
- **THEN** line of sight is true

#### Scenario: Wall between
- **WHEN** a wall hex lies on the segment
- **THEN** line of sight is false

#### Scenario: Leaving the grid
- **WHEN** the segment ends outside the grid
- **THEN** line of sight is false
