# labyrinth-interiors Specification

## Purpose

Generate connected hexagonal cave interiors reproducibly without disturbing random state elsewhere.

## Requirements

### Requirement: Cave engine choice
The cave engine SHALL be `rot` (rot-js, six hex neighbours); Labyrinthos was removed on 20 Dec 2026. The rot engine SHALL seal the mask's outer ring as rock and SHALL leave rot's global random generator in the state it found it.

#### Scenario: Default engine is rot
- **WHEN** a sector with cave interiors is generated with default settings
- **THEN** its chamber masks come from the rot-js adapter

#### Scenario: Global generator untouched
- **WHEN** a 20 by 16 rot cave mask is generated with seed 99
- **THEN** rot's random generator state and seed afterwards equal those before the call

#### Scenario: Edge rock
- **WHEN** a 16 by 14 rot cave mask is generated with any seed
- **THEN** every cell in its outer ring is rock

### Requirement: Rot cave shape
Over chambers from 9 to 22 cells wide, a rot cave interior SHALL leave between 55 % and 80 % of the chamber as floor on average, and fewer than 3 % of its floor cells SHALL lie in passages one cell wide.

#### Scenario: Open floor share
- **WHEN** 200 chambers from 9 by 9 to 22 by 20 cells get rot cave interiors
- **THEN** their mean floor share is between 55 % and 80 % and fewer than 3 % of floor cells have rock on two opposite sides

### Requirement: Hex coordinate conversion
The adapter SHALL convert odd-r cells to rot's double-width layout as x = 2 * col + (row & 1), y = row, and back as col = (x - (y & 1)) >> 1, row = y.

#### Scenario: Round trip on a full grid
- **WHEN** every cell of a 176 by 176 odd-r grid is converted to rot and back
- **THEN** each cell returns to itself and every rot cell has x + y even

### Requirement: Hex field of view and path helpers
The adapter SHALL offer `hexFov` (rot precise shadowcasting) and `hexPath` (rot A*) on odd-r grids, both with six hex neighbours and no randomness, treating off-grid cells as blocked.

#### Scenario: Field of view stops at rock
- **WHEN** field of view radius 4 is computed from (2, 3) on a 9 by 7 open grid with a rock wall across column 5
- **THEN** cells of column 4 within 4 hex steps are visible and no cell in columns 6 to 8 is

#### Scenario: Path goes round rock
- **WHEN** a path is computed from (1, 3) to (7, 3) on a 9 by 7 grid with a rock wall across column 4 open only at row 0
- **THEN** the path starts at (1, 3), ends at (7, 3), passes (4, 0), every step is a hex neighbour and no step is rock

#### Scenario: No path
- **WHEN** the wall has no opening
- **THEN** the path is empty

### Requirement: Sector roll for cave interiors
A generated sector SHALL decide from its own seed, on an RNG stream separate from layout, decoration, spawns and lights, whether it uses cave interiors. The chance SHALL be 30 % for tenement, 40 % for foundry, 35 % for stacks and 55 % for stacks from depth 3 on.

#### Scenario: Other streams unchanged
- **WHEN** a sector does not roll cave interiors
- **THEN** its level is the same as before this change

### Requirement: Cave interior carving
In a sector that uses cave interiors, each plain combat chamber at least 9 by 9 cells, other than the start, exit and elite or boss chambers, SHALL get a cellular-automata rock interior from the selected cave engine with a chance of 70 %. Rock SHALL never replace a corridor lane cell or a cell within one hex of the chamber centre, and chamber floor cut off from the start SHALL become rock.

#### Scenario: Same seed, same level
- **WHEN** a sector that uses cave interiors is generated twice with the same theme, seed and depth
- **THEN** both levels are identical

#### Scenario: Levels stay valid
- **WHEN** any sector that uses cave interiors is generated
- **THEN** it passes level validation on the first attempt and the exit is reachable from the start

#### Scenario: Reserved chambers untouched
- **WHEN** chambers are chosen for cave interiors
- **THEN** the start, exit, elite or boss chambers and anchor rooms are never chosen

#### Scenario: Lanes and centre stay floor
- **WHEN** a chamber gets a cave interior
- **THEN** every corridor lane cell and every cell within one hex of its centre is still floor, and every remaining floor cell of the chamber is reachable from the start

#### Scenario: Deterministic mask
- **WHEN** the cave engine builds a mask twice with the same size and seed
- **THEN** both masks are identical, and a different seed gives a different mask

### Requirement: Interior cover
Selected cave chambers SHALL favor a small cluster of cover near the middle while retaining the existing solid cap, routes, lane clearance and protected centre.

#### Scenario: Room with space for cover
- **WHEN** the seed 3 Tenement review chamber is generated
- **THEN** the inner five hexes contain at least two cover props outside the protected centre and the exit remains reachable
