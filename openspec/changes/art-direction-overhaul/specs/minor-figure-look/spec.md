## ADDED Requirements

### Requirement: Lean proportions of minor figures
Enemies that walk on two legs and Outpost people SHALL have the hip between 0.46 and 0.54 of their height and a head of at most 0.16 of it, headgear not counted. The height of each kind SHALL stay as it was.

#### Scenario: Proportions of every walking figure
- **WHEN** every registered figure that walks on two legs is measured in its rest pose
- **THEN** hip and head lie in these limits and its height differs by at most 2 % from before

### Requirement: Materials per piece on minor figures
A minor enemy SHALL show at least five different surfaces, each with its own colour, roughness and metal, and SHALL still be drawn in one call together with all others of its batch.

#### Scenario: Surfaces of a body
- **WHEN** the file of any enemy body is read
- **THEN** it holds at least five different surfaces and at most one accent light colour

#### Scenario: Cost of a crowd
- **WHEN** 60 enemies of one kind are on screen
- **THEN** their bodies take as many draw calls as one enemy

### Requirement: A body per role and Sector
Stand-in, runner, enforcer, heretic and drone SHALL each have a body of their own in every Sector and in the finale, except where two roles are the same named enemy.

#### Scenario: Sector I has bodies
- **WHEN** a Zone of Sector I loads
- **THEN** no enemy wears the plain chassis and no two roles share a body

### Requirement: Readable from above
Each role SHALL be told from the other roles of its Zone by its outline alone at the distance of the game camera.

#### Scenario: Outlines differ
- **WHEN** the outlines of two roles of a Zone are drawn from the game camera and laid over each other
- **THEN** they differ in at least a quarter of their joint area
