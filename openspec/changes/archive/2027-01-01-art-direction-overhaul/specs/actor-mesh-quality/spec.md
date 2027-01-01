## MODIFIED Requirements

### Requirement: Budgets by class
Each model SHALL stay within the limits of its class, which are at or under those of `GAME.md`. The limits SHALL be written in one place that the command, the tests and the debug view read.

#### Scenario: Over budget
- **WHEN** a grunt model has 6,400 triangles
- **THEN** the check fails with "tris 6400 > 6000"

#### Scenario: Class mapping
- **WHEN** the command is given `public/assets/characters/standin.glb` as a grunt
- **THEN** it passes

#### Scenario: Boss budget is one number
- **WHEN** the boss triangle limit changes in the table
- **THEN** command, tests and debug view use the new number without another edit

#### Reference: Budgets by class

| Class | Figures | Triangles | Materials | Texture | File | Joints |
|---|---|---|---|---|---|---|
| grunt | standin, runner, heretic | 6,000 | 2 | 1024 | 1.5 MB | 15 to 41 |
| heavy | enforcer | 8,000 | 2 | 1024 | 2.5 MB | 15 to 41 |
| boss | the six bosses | 8,000 | 2 | 1024 | 3 MB | 15 to 80 |
| npc | operators and outpost figures | 8,000 | 2 | 1024 | 3 MB | 15 to 41 |
| parts | the kits of named enemies made for the short skeleton | 2,000 | 1 | none | 0.15 MB | 0, hung on the shared skeleton |
| figure | the bodies of named enemies on the lean skeleton | 3,500 | 1 | none | 0.15 MB | 0, hung on the shared skeleton |
