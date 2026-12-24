## ADDED Requirements

### Requirement: Crystal of Polarized Prism
The floor and the walls of `polarized_prism` SHALL share the computed surface set `forge_prism_crystal`: ruby crystal plates, blistered dark glass and edges in turquoise and amber. The set SHALL repeat without a visible seam and SHALL NOT be larger than the scans it replaces.

#### Scenario: One set for floor and walls
- **WHEN** the surfaces of all tilesets are read
- **THEN** `polarized_prism` uses `forge_prism_crystal` for floor and walls, and no other tileset uses it

#### Scenario: Seamless and small
- **WHEN** the four pictures of the set are measured
- **THEN** each is 1024 x 1024, the step across the outer edges is less than 3 times the step across the lines beside them (a picture that does not repeat measures above 5), and together they are smaller than 706,214 bytes

### Requirement: Chevrons of Polarized Prism
Single wall faces of `polarized_prism` SHALL carry a dim chevron, turquoise with an amber point. It SHALL stand still, and the floor SHALL NOT carry one, because glowing marks on the floor announce attacks.

#### Scenario: Chevrons only on walls
- **WHEN** the floor and wall materials of `polarized_prism` are built
- **THEN** the chevron mask feeds the light of the wall and does not appear in the floor

#### Scenario: Chevrons stand still
- **WHEN** the light of the wall material is examined
- **THEN** it depends on no time value, so nothing flashes or moves

#### Scenario: Warnings stay readable
- **WHEN** an attack marker is drawn on the measured colours of the crystal floor
- **THEN** its outline keeps the contrast that markers have on every other floor

#### Scenario: The mask is loaded and released with the set
- **WHEN** the set is loaded and its Sector is left
- **THEN** all four textures count towards the memory of the Sector and are disposed once
