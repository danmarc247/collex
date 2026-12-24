## MODIFIED Requirements

### Requirement: Enemy strength per level

Enemy health and damage SHALL scale by 1 plus 0.12 times (level minus 1). The enemies of a campaign Zone SHALL take their level from `xp-leveling`, *Zone enemy level*. Only a scene entered without a campaign Zone SHALL use a scene level: 1 in the tenement, 3 in the foundry and 3 on the Stacks floor.

#### Scenario: Scaling

- **WHEN** the scale of a level 1 and a level 11 enemy is read
- **THEN** it is 1 and 2.2

#### Scenario: Scenes without a Zone

- **WHEN** the tenement, the foundry and the Stacks floor are entered without a campaign Zone
- **THEN** the scene levels are 1, 3 and 3
