# static-debt Specification

## Purpose

Define how hits build up static debt, how a full charge detonates around the player, and what the Arc Technician chassis and the `static_debt` relic change about it.

## Requirements

### Requirement: Building static debt
A baton hit on an enemy SHALL add 12 static debt (WEAPONS.baton.staticPerHit); every other weapon class SHALL add none. The relic effect `static_debt` SHALL add 8 more for each enemy hit with any weapon, shots included; a shot SHALL charge once per enemy and step, however many pellets land.

#### Scenario: Baton hits
- **WHEN** one baton swing hits 3 enemies
- **THEN** staticDebt rises by 36

#### Scenario: Halberd
- **WHEN** a halberd swing hits an enemy and the `static_debt` relic is not held
- **THEN** staticDebt does not change

#### Scenario: Relic with a shotgun

- **WHEN** the `static_debt` relic is held and several pellets of one shot hit the same enemy in one step
- **THEN** staticDebt rises by 8

### Requirement: Detonation
When static debt reaches 100 after the hits of a swing or a shot, the player SHALL reset it to 0 and emit a static event at the player position with radius 3.5 m.

#### Scenario: Ninth hit
- **WHEN** debt is 96 and a baton hit adds 12
- **THEN** it reaches 108, resets to 0 and one static event is emitted (the excess is lost)

#### Scenario: Below threshold
- **WHEN** debt is 84 after a hit
- **THEN** nothing detonates

### Requirement: Detonation damage
A detonation SHALL hit every enemy within 3.5 m of the player for 3 times the current weapon damage, with knockback 0.8 away from the player and stagger 100, and SHALL roll a critical hit for each target with the player's crit chance.

#### Scenario: Crowd
- **WHEN** 5 enemies stand within 3.5 m and 2 stand beyond
- **THEN** only the 5 take damage and each is staggered

#### Scenario: Crit
- **WHEN** the crit roll succeeds for a target (base chance 12 percent plus critPct)
- **THEN** its damage is multiplied by 1.75 plus critDamagePct and the hit event has crit true

### Requirement: Arc Technician chassis

With the Arc Technician chassis, a detonation SHALL also refund 8 energy from character level 6 on, up to the maximum. From level 16 on its radius SHALL be 1.35 times as large and its damage 1.35 times as high.

#### Scenario: Level 6

- **WHEN** a level 6 Arc Technician detonates a full charge at 20 of 100 energy
- **THEN** energy rises to 28 and the radius stays 3.5 m

#### Scenario: Level 16

- **WHEN** a level 16 Arc Technician detonates a full charge
- **THEN** the radius is 4.725 m and each target takes 4.05 times the weapon damage before crits

#### Scenario: Other chassis

- **WHEN** a character with another chassis detonates
- **THEN** no energy is refunded and radius and damage are the plain values

### Requirement: What it does not damage
A detonation SHALL NOT damage the player, props or barrels.

#### Scenario: Prop in range
- **WHEN** a crate lies within 3.5 m of a detonation
- **THEN** the crate keeps its hit points

#### Scenario: Player in range
- **WHEN** a detonation fires
- **THEN** the player health is unchanged

### Requirement: Crit kill chain
A detonation hit that kills with a crit SHALL start the kinetic shockwave of a crit kill like any other player hit.

#### Scenario: Crit kill
- **WHEN** a detonation crit kills a trash enemy
- **THEN** an explosion event of radius 2.5 m is emitted and other enemies within it take splash damage

#### Scenario: Plain kill
- **WHEN** a detonation hit kills without a crit and the target is not elite
- **THEN** no explosion event is emitted

### Requirement: Reset and feedback
Static debt SHALL reset to 0 on respawn, SHALL NOT decay with time and SHALL NOT be shown on the HUD. The static event SHALL give 2 steps of hit-stop, shake 0.4 and a blue 0.18 flash, and the view SHALL draw a static shock ring and a flash light at the player.

#### Scenario: Respawn
- **WHEN** the player dies with debt 60 and respawns
- **THEN** debt is 0

#### Scenario: Idle
- **WHEN** the player does not attack for 60 seconds
- **THEN** debt is unchanged
