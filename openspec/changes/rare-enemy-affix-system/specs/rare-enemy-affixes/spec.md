# Specs: Rare Enemy Affix System

## ADDED Requirements

### Requirement: Thermal Slag Affix
The system SHALL apply the Thermal Slag affix to rare enemies, leaving burning slag trails that deal DoT and ignite targets.
#### Scenario: Thermal Slag leaves hazard trails
- **GIVEN** an enemy with Thermal Slag affix moving across the map
- **WHEN** simulation steps advance by 60 frames
- **THEN** a heated slag pool entity SHALL be spawned at the previous position and deal deterministic damage over time

### Requirement: Arc-Charged Affix
The system SHALL apply the Arc-Charged affix, causing periodic chain lightning discharges against nearby targets.
#### Scenario: Arc-Charged triggers chain lightning
- **GIVEN** an enemy with Arc-Charged affix
- **WHEN** the internal cooldown expires at simulation tick 120
- **THEN** an arc lightning bolt SHALL discharge, hitting up to 3 targets within radius and applying Shock status

### Requirement: Corrosive Leak Affix
The system SHALL apply the Corrosive Leak affix, leaving acid pools upon taking damage and reducing player armor inside the pool.
#### Scenario: Corrosive Leak spawns acid pool on damage
- **GIVEN** an enemy with Corrosive Leak affix
- **WHEN** taking 50 damage
- **THEN** an acid pool SHALL be created at its location reducing player armor by 30% for entities standing inside

### Requirement: Cryo-Plated Affix
The system SHALL apply the Cryo-Plated affix, granting a freezing aura that slows nearby player movement and attack speed.
#### Scenario: Cryo-Plated slows nearby players
- **GIVEN** a player standing within 3 meters of a Cryo-Plated enemy
- **WHEN** simulation steps advance by 30 frames
- **THEN** player movement speed SHALL be reduced by 25% and attack speed by 15%

### Requirement: Armored Carapace Affix
The system SHALL apply the Armored Carapace affix, granting high flat damage reduction from frontal attacks and deflecting projectiles.
#### Scenario: Armored Carapace blocks frontal damage
- **GIVEN** an enemy with Armored Carapace affix
- **WHEN** a projectile hits its front arc
- **THEN** damage SHALL be reduced by 75% and the projectile deflected

### Requirement: Pack Commander Affix
The system SHALL apply the Pack Commander affix, boosting damage and movement speed of all minor minions within command radius.
#### Scenario: Pack Commander buffs nearby minions
- **GIVEN** a Pack Commander enemy and 3 minor minions within 8 meters
- **WHEN** simulation steps run
- **THEN** each minion SHALL receive a +25% attack speed and +30% movement speed multiplier

### Requirement: Phase Blink Affix
The system SHALL apply the Phase Blink affix, allowing the enemy to periodically teleport away from incoming high-damage projectiles.
#### Scenario: Phase Blink teleports on high-damage hit
- **GIVEN** an enemy with Phase Blink affix
- **WHEN** hit by a projectile dealing greater than 40 damage
- **THEN** it SHALL instantly teleport up to 5 meters away in a random safe direction

### Requirement: Static Nova Affix
The system SHALL apply the Static Nova affix, discharging an expanding shockwave ring when the enemy's shield breaks or on a periodic timer.
#### Scenario: Static Nova discharges shockwave on shield break
- **GIVEN** an enemy with Static Nova affix and active shield
- **WHEN** shield points drop to 0
- **THEN** an expanding ring wave SHALL be emitted, knocking back and shocking all adjacent targets

### Requirement: Leech Siphon Affix
The system SHALL apply the Leech Siphon affix, healing the enemy for a percentage of damage dealt to players.
#### Scenario: Leech Siphon heals on successful hit
- **GIVEN** an enemy with Leech Siphon affix
- **WHEN** dealing 40 damage to a player
- **THEN** 50% of damage dealt SHALL be restored as health to the enemy

### Requirement: Volatile Core Affix
The system SHALL apply the Volatile Core affix, causing the enemy to explode after a brief fused warning delay upon death.
#### Scenario: Volatile Core detonates on death
- **GIVEN** an enemy with Volatile Core affix
- **WHEN** its health reaches 0
- **THEN** a 1.5-second fuse SHALL begin, followed by an explosion dealing area damage

### Requirement: Optic Jammer Affix
The system SHALL apply the Optic Jammer affix, scrambling player HUD target indicators and disabling auto-aim assist within range.
#### Scenario: Optic Jammer disrupts HUD targeting
- **GIVEN** a player within 6 meters of an Optic Jammer enemy
- **WHEN** aiming at targets
- **THEN** crosshair telemetry SHALL be scrambled and UI targeting reticles display static interference

### Requirement: Vanguard Shield Affix
The system SHALL apply the Vanguard Shield affix, projecting an frontal energy barrier that absorbs incoming ranged attacks until depleted.
#### Scenario: Vanguard Shield absorbs ranged attacks
- **GIVEN** an enemy with Vanguard Shield affix
- **WHEN** struck by a ranged bullet
- **THEN** shield health SHALL absorb 100% of damage until capacity reaches zero
