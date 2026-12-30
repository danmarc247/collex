## ADDED Requirements

### Requirement: Action Combat announcements
Collex SHALL show one dimensional count and title for a run of at least three kills, at least three broken props within a chain, or a lethal environmental hit. The remaining time SHALL follow simulation steps. These announcements SHALL confer no new rewards, bonuses or changes to combat.

#### Scenario: Growing streak
- **WHEN** a player reaches a kill milestone and keeps killing
- **THEN** the count grows and the meter follows the existing streak window

#### Scenario: Wreckage
- **WHEN** a player breaks three objects no more than two seconds apart
- **THEN** a wreckage count appears without a speed or resource bonus

#### Scenario: Backfire
- **WHEN** a barrel or a floor hazard deals a killing blow
- **THEN** the environmental kill takes priority without counting nonlethal hits

#### Scenario: Quiet and bounded
- **WHEN** motion or flashing is reduced
- **THEN** one static, noninteractive announcement shows and clears on expiry or travel
