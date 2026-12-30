## MODIFIED Requirements

### Requirement: Minimum warning
An enemy attack that can take more than 8 % of the maximum health of an unarmoured character at the enemy's level SHALL show its marker for at least 30 steps before damage, any other attack for at least 18, and every damaging strike of an elite for at least 39. A damaging pool SHALL always show its true radius. A burn aura SHALL show its true radius while the player is inside it or at most 2 m from its rim, so that a crowd does not cover the floor.

#### Scenario: Roster check
- **WHEN** every attack of every reachable enemy kind is triggered in a test
- **THEN** no hit lands sooner than its minimum warning, and the marker covers the place of the hit

#### Scenario: Elite strike
- **WHEN** an elite of any kind strikes a character at or above its level
- **THEN** its marker ran for at least 39 steps

#### Scenario: Aura visible
- **WHEN** an enemy with a burn aura is awake and the player is at most 2 m from the rim
- **THEN** the view receives an area whose radius equals the damage radius
