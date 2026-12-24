## ADDED Requirements

### Requirement: Nearby operator idle lines
An Outpost-04 operator SHALL display its generated idle line on its nameplate during an active bark within the notice radius. It SHALL hide the line during conversations and in purely functional mode.

#### Scenario: Operator speaks nearby
- **WHEN** an operator has an active bark within 4.5 meters
- **THEN** the operator nameplate includes its seeded text until the bark expires or the player moves away
