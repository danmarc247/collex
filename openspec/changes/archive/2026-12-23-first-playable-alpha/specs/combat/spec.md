## ADDED Requirements

### Requirement: Movement
The player SHALL move with the move actions at their move speed, never enter wall cells or solid props, and may be steered to a click target.

#### Scenario: Walk east
- **WHEN** moveX is 1 for 60 steps on open floor
- **THEN** the player's x grew by about their move speed in metres

#### Scenario: Walls stop the player
- **WHEN** the player walks into a wall for 120 steps
- **THEN** the player's circle never overlaps a wall cell

#### Scenario: Click to move
- **WHEN** moveTo is set to a reachable floor point and no move keys are held
- **THEN** the player arrives within 0.5 m and moveTo is cleared

### Requirement: Dodge roll
A dodge SHALL move the player quickly along the move intent, grant invulnerability for part of the roll, cost energy, cancel an attack's recovery, and have a cooldown.

#### Scenario: Dodge grants invulnerability
- **WHEN** the dodge action fires with enough energy
- **THEN** the player state is dodge, iframes are positive and energy dropped

#### Scenario: No dodge without energy
- **WHEN** the dodge action fires with too little energy
- **THEN** the player state does not become dodge

### Requirement: Weapon attacks
Each weapon class SHALL attack through wind-up, active and recovery steps with its own arc, range and damage; melee hits everything in the arc, ranged classes fire projectiles.

#### Scenario: Halberd cleaves a group
- **WHEN** three enemies stand inside the halberd arc and the attack reaches its active step
- **THEN** all three take damage and a splat event is emitted

#### Scenario: Rifle rewards stillness
- **WHEN** the player with a rifle has stood still for more than 240 steps and fires
- **THEN** the shot deals more damage than one fired while moving

#### Scenario: Shotgun knocks back
- **WHEN** a shotgun blast hits an enemy
- **THEN** the enemy is pushed away from the player

### Requirement: Enemy behaviour
Enemies SHALL sleep until their pack wakes, chase along walkable cells, telegraph every attack with a telegraph event before the strike, and die at zero health.

#### Scenario: Pack wakes together
- **WHEN** the player comes within wake range of one pack member with line of sight
- **THEN** every enemy of that pack is awake and a wake event is emitted

#### Scenario: Telegraph before strike
- **WHEN** an enemy attacks
- **THEN** a telegraph event precedes the damaging step by at least 18 steps

#### Scenario: Dodging through a strike
- **WHEN** an enemy strike lands while the player has iframes
- **THEN** the player takes no damage

#### Scenario: Death leaves a corpse that turns to foam
- **WHEN** an enemy's health reaches zero
- **THEN** a death event is emitted, a corpse remains, and after its timer a foam event is emitted and the corpse is gone

### Requirement: Persistent paint
Kills and heavy hits SHALL leave paint in the paint grid for the rest of the level. Ochre slows whoever stands in it; cyan speeds the player.

#### Scenario: Paint stays
- **WHEN** an enemy is killed and 600 more steps pass
- **THEN** the paint cells written at the kill are still set

#### Scenario: Ochre slows
- **WHEN** an enemy walks through ochre cells
- **THEN** its speed is lower than on clean floor

### Requirement: Simulation budget and determinism
One step with 120 awake enemies SHALL stay well under 4 ms, and equal seeds and action lists SHALL give equal summaries.

#### Scenario: Determinism
- **WHEN** the same seed and action list run twice
- **THEN** both summaries are equal
