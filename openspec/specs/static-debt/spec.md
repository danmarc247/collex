# static-debt Specification

## Purpose

TBD - created by archiving change as-built-baseline. Update Purpose after archive.

## Requirements

### Requirement: Building static debt
A baton hit on an enemy SHALL add 12 static debt (WEAPONS.baton.staticPerHit); every other weapon class SHALL add none.

#### Scenario: Baton hits
- **WHEN** one baton swing hits 3 enemies
- **THEN** staticDebt rises by 36

#### Scenario: Halberd
- **WHEN** a halberd swing hits an enemy
- **THEN** staticDebt does not change

### Requirement: Detonation
When static debt reaches 100 at the end of a swing's hit resolution, the player SHALL reset it to 0 and emit a static event at the player position with radius 3.5 m.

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
