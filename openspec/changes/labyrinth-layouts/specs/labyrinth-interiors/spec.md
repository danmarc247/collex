## ADDED Requirements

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
