## MODIFIED Requirements

### Requirement: Regular play uses a restrained grade
In regular play (`!testMode`) the game SHALL apply no colour grade: colour comes from material and light, and black stays black. `?grade=1` SHALL show the full grade of the tileset for comparison, and `?grade=0` SHALL always win. A review SHALL use the grade only when it asks for it (`graded`).

#### Scenario: Regular play
- **WHEN** a player enters any Zone or outpost in regular play
- **THEN** the picture has no colour grade, and with `?grade=1` it has the grade of that tileset
