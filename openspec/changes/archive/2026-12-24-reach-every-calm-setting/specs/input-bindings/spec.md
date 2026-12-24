## ADDED Requirements

### Requirement: Shoulder button with two jobs
LB and LT open the skill chords. An action bound to one of them SHALL run when the button comes up within 0.35 seconds and no face button was pressed with it, and SHALL NOT run otherwise.

#### Scenario: Shoulder held for a skill
- **WHEN** LB is held, X is pressed and both are let go
- **THEN** the first skill is used and the hero does not dodge

#### Scenario: Shoulder tapped
- **WHEN** LB is pressed and let go within 0.35 seconds
- **THEN** the hero dodges once
