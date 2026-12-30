## MODIFIED Requirements

### Requirement: Minimum warning
Every enemy attack that can take more than 8 % of maximum health of a character at the enemy's level without armour SHALL show its marker for at least 30 steps before damage; other attacks SHALL warn for at least 18 steps. Every damaging strike of an elite SHALL warn for at least 39 steps. A damaging pool SHALL show its true radius the whole time it is active. The burn aura of an enemy SHALL show its true radius while the player is inside it or at most 2 m from its rim, so that a crowd does not cover the floor.

#### Scenario: Roster check
- **WHEN** every attack of every reachable enemy kind is triggered in a test
- **THEN** no hit lands sooner than its minimum warning, and the marker covers the place of the hit

#### Scenario: Elite strike
- **WHEN** an elite of any kind strikes a character at or above its level
- **THEN** its marker ran for at least 39 steps

#### Scenario: Aura visible
- **WHEN** an enemy with a burn aura is awake and the player is at most 2 m from the rim
- **THEN** the view receives an area whose radius equals the damage radius
