## MODIFIED Requirements

### Requirement: Lasting ground zone
Slurry Trench SHALL cover a circle of 2.5 m at the aim point, at most 6 m away, for 240 steps. Every 30 steps it SHALL hit each enemy in it once. The first two pulses that hit an enemy SHALL each build up 56 poison on it, and later pulses none, so the second one poisons it.

#### Scenario: Eight pulses
- **WHEN** an enemy stands in the zone for its whole time
- **THEN** it is hit exactly 8 times, 30 steps apart

#### Scenario: Other skills go on
- **WHEN** another skill is cast while the zone lasts
- **THEN** both hit the same enemy

#### Scenario: Two pulses poison
- **WHEN** an enemy stands in the zone
- **THEN** its poison becomes active with the second pulse that hits it, and pulses three to eight build up none
