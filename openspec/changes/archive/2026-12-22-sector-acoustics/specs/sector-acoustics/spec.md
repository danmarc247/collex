## ADDED Requirements

### Requirement: Place-specific responses
The game SHALL give each campaign place its own material response for movement, combat, loot and gates.

#### Scenario: An action travels through the campaign
- **WHEN** the same step, dodge, strike, pickup or gate cue plays in every campaign place
- **THEN** all 21 renders differ and their peaks stay within full scale

#### Scenario: A player travels with a warmed cache
- **WHEN** the same cue plays before and after a place change
- **THEN** it uses the new response within the existing voice budget

#### Scenario: Warnings and menus
- **WHEN** a warning or UI cue plays or the place is unknown
- **THEN** the original buffer remains unchanged
