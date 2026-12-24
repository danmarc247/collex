## MODIFIED Requirements

### Requirement: Paint effect on movement
Ochre paint SHALL slow the player to 0.6 of speed and walking enemies to 0.6 of speed; cyan SHALL raise the player and walking enemies to 1.25 of speed and SHALL cut the turn rate of walking enemies to 0.35 of normal, so that they slide past a player who sidesteps. Flying enemies SHALL ignore paint.

#### Scenario: Player on ochre
- **WHEN** the player moves over an ochre cell
- **THEN** the speed factor is multiplied by 0.6

#### Scenario: Enemy on cyan
- **WHEN** a walking enemy stands on cyan
- **THEN** its speed factor is 1.25 and its turn rate is 0.25 x 0.35 rad per step

#### Scenario: Flyer
- **WHEN** a flying enemy is above ochre
- **THEN** its speed is unchanged
