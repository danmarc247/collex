## MODIFIED Requirements

### Requirement: Enemy Elemental Buildup and Decay
The simulation SHALL support elemental buildup and decay for enemy entities across `burn`, `poison`, `shock`, and `cryo`, applying the full incoming buildup and decaying buildup after a delay without re-application.

#### Scenario: Hitting an enemy with an electric attack increases its shock buildup gauge by the weapon's elemental power value
- **GIVEN** an active enemy entity with zero shock buildup
- **WHEN** an attack with shock power `25` hits the enemy
- **THEN** the enemy shock buildup gauge equals `25`

#### Scenario: When no elemental damage is received for a specified delay, the buildup gauge decays at a fixed rate per simulation step
- **GIVEN** an enemy entity with partial poison buildup
- **WHEN** `step()` runs for `decayDelaySteps` plus `10` steps without poison buildup
- **THEN** the poison buildup gauge is strictly lower than its initial partial value
