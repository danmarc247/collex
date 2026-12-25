## MODIFIED Requirements

### Requirement: Regular play uses the neutral grade
In regular play (`!testMode`) the game SHALL apply the active tileset's colour grade at a restrained blend (`0.65` toward the tileset record) and SHALL disable grading when `?grade=0` is present. A review SHALL use the full tileset grade only when it asks for it (`graded`). In test mode the full grades SHALL be on with `?grade=1` or with `?tileset=<id>`, and off with `?grade=0`. The title scene, the world map view and the reference level (`theme: 'reference'`) SHALL use the neutral grade in every case, so their golden screenshots and reference exposure guard do not change.

#### Scenario: Regular play
- **WHEN** a player enters any Zone or outpost in regular play without `?grade=0`
- **THEN** per-tileset grading is enabled (restrained blend) and `?grade=0` disables it

#### Scenario: Reference level
- **WHEN** the reference level renders with `?test=1&scene=reference`
- **THEN** the grade in use is the neutral grade and the existing golden screenshot still matches

#### Scenario: Test preview
- **WHEN** a sector loads with `?test=1&tileset=cyanotype_vault`
- **THEN** the grade in use is the cyanotype_vault record, and with `&grade=0` added it is the neutral grade
