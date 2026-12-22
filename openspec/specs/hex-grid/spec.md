# hex-grid Specification

## Purpose

Keep world coordinates, cell geometry and hex neighbours consistent across systems.

## Requirements

### Requirement: Hex cell geometry
The world SHALL be a grid of pointy-top hexagons with circumradius 0.62 m, a centre-to-centre spacing of 1.0739 m along a row (sqrt 3 times 0.62) and a row spacing of 0.93 m (1.5 times 0.62). Cell (col, row) SHALL be stored at index row times w plus col, and odd rows SHALL be shifted by half a cell along +x.

#### Scenario: Cell centres
- **WHEN** the world centres of cells (0,0) and (0,1) are asked
- **THEN** they are (0.5369, 0.465) and (1.0739, 1.395)

#### Scenario: Neighbours are one spacing apart
- **WHEN** the centre of cell (0,0) and the centre of its south-east neighbour (0,1) are compared
- **THEN** their distance is 1.0739 m, equal to the in-row spacing

### Requirement: Six neighbours by row parity
Every cell SHALL have six neighbours in the order east, south-east, south-west, west, north-west, north-east, with offsets that depend on whether the row is even or odd.

#### Scenario: Even row offsets
- **WHEN** the neighbours of a cell in an even row are listed
- **THEN** the offsets are (1,0), (0,1), (-1,1), (-1,0), (-1,-1), (0,-1)

#### Scenario: Odd row offsets
- **WHEN** the neighbours of a cell in an odd row are listed
- **THEN** the offsets are (1,0), (1,1), (0,1), (-1,0), (0,-1), (1,-1)

### Requirement: Point to cell and distance
A world point SHALL map to the one cell that contains it, by cube rounding, and the distance between two cells SHALL be the exact number of hex steps between them.

#### Scenario: Point inside the first cell
- **WHEN** the world point (0.6, 0.5) is converted to a cell
- **THEN** the cell is (col 0, row 0)

#### Scenario: Round trip
- **WHEN** the centre of any cell inside a grid is converted back to a cell
- **THEN** the same cell is returned

#### Scenario: Step distance
- **WHEN** the distance from cell (0,0) to cell (3,2) is asked
- **THEN** it is 4 steps, and the distance from a cell to itself is 0

### Requirement: World bounds
The exact world size of a grid of w by h cells SHALL be (w plus 0.5) times 1.0739 m wide and h times 0.93 plus 0.31 m deep.

#### Scenario: Sector size
- **WHEN** the bounds of a 136 by 136 grid are asked
- **THEN** they are 146.58 m by 126.79 m

#### Scenario: Hub size
- **WHEN** the bounds of the 40 by 30 hub grid are asked
- **THEN** they are 43.49 m by 28.21 m

### Requirement: Circle versus hexagon push-out
A circle that overlaps a wall hexagon SHALL be pushed out along the shortest direction, by a face normal when its centre is inside the hexagon or within the radius of a face, and from the nearest corner or edge point otherwise, so that bodies slide around hex corners without catching.

#### Scenario: Centre inside the hex
- **WHEN** a circle of radius 0.4 m with its centre at (0.5, 0) overlaps the hexagon centred at (0, 0)
- **THEN** the push-out reports a hit and moves the centre to x 0.937 (apothem 0.5369 plus 0.4)

#### Scenario: Touching only a face
- **WHEN** a circle of radius 0.4 m has its centre at (1.0, 0) against the hexagon centred at (0, 0)
- **THEN** it is 0.463 m from the face, no push-out happens and the position is unchanged

#### Scenario: Far away
- **WHEN** the circle centre is farther from the hexagon centre than circumradius plus radius (1.02 m for a 0.4 m circle)
- **THEN** the test returns false without any other work
