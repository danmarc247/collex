# Capability: Sector 01 Enemy Roster and Affixes

## ADDED Requirements

### Requirement: Common Sector 01 Enemy Roster
The simulation SHALL define pure-data enemy definitions in `src/sim/enemies/roster.ts` for five common Sector 01 enemy types (`standin`, `runner`, `drone`, `enforcer`, `heretic`), each specifying `hp`, `speed`, `attackRange`, `attackCooldown`, `aggroRadius`, and `role`, enforcing deterministic squad pack tactics.

#### Scenario: Roster defines five common enemy types with valid stats
- **GIVEN** the simulation module `src/sim/enemies/roster.ts` is loaded
- **WHEN** `ENEMY_ROSTER` is inspected for `standin`, `runner`, `drone`, `enforcer`, and `heretic`
- **THEN** each entry has `hp > 0`, `speed > 0`, `attackRange > 0`, `attackCooldown > 0`, and `aggroRadius > 0`

#### Scenario: Standin enemy executes melee pursuit and attack loop
- **GIVEN** a deterministic simulation with a standin enemy spawned at distance `15` from the player
- **WHEN** `step()` runs until distance is within `attackRange`
- **THEN** the standin stops moving, enters attack windup, and emits a melee attack event upon cooldown expiration

### Requirement: Rare and Elite Enemy Affix Modifiers
Elite and rare enemies SHALL spawn with guaranteed affix modifiers (`Thermal Slag`, `Arc-Charged`, `Corrosive Leak`, `Armored Carapace`, `Pack Commander`) providing `2.6x` HP, `1.4x` damage, `1.2x` collision radius, distinct visual rim/icon metadata in simulation snapshots, and guaranteed higher-tier loot plus scrip bonus on death.

#### Scenario: Elite enemy spawns with affixed multiplier stats and metadata
- **GIVEN** an elite enemy spawn request with affix `Thermal Slag`
- **WHEN** the enemy entity is initialized in the simulation ECS world
- **THEN** `snapshot().enemies[0].hp` equals `2.6 * baseHp`
- **AND** `snapshot().enemies[0].affix` is `'Thermal Slag'`
- **AND** `snapshot().enemies[0].radius` equals `1.2 * baseRadius`

#### Scenario: Thermal Slag elite applies burn buildup on proximity and hit
- **GIVEN** the player is within range of a Thermal Slag elite enemy
- **WHEN** the elite attacks or pulses every fixed step
- **THEN** player ailment buildup receives thermal burn increments scaled by elite damage multiplier

### Requirement: Pack Ecology and Encounter Pacing
Squad packs of mixed melee and ranged units SHALL propagate aggro across nearby entities within `aggroRadius`, and ranged units SHALL telegraph attacks with at least `30` fixed steps of windup warning before firing, preventing off-screen instant-hits.

#### Scenario: Aggro propagation awakens nearby squad members
- **GIVEN** a dormant squad of three enemies (`standin`, `runner`, `drone`) near each other
- **WHEN** the player damages or enters `aggroRadius` of one squad member
- **THEN** all three squad members transition from `idle` to `pursuing` state within one fixed step

#### Scenario: Ranged enemy telegraphs attack before damage application
- **GIVEN** a ranged `heretic` enemy targeting the player
- **WHEN** the attack trigger condition is met
- **THEN** `snapshot()` shows `telegraphing: true` for at least `30` fixed steps before the projectile is spawned
