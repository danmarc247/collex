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
