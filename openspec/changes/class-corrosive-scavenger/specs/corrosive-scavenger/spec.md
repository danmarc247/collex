# Capability: Corrosive Scavenger Class

## ADDED Requirements

### Requirement: Corrosive Scavenger Class Definition
The simulation SHALL define the Class 4 Corrosive Scavenger rig specialization in `src/sim/` with base stats granting chemical mastery, salvage bonuses, and hazard protection.

#### Scenario: Selecting Corrosive Scavenger applies class passives
- **GIVEN** a new game session with class set to `corrosive-scavenger`
- **WHEN** the simulation initializes in `src/sim/create.ts`
- **THEN** player stats include `chemCloudPower: 1.35`, `scripBonus: 1.35`, and `salvageBonus: 1.35`
- **AND** `snapshot().player.rigClass` equals `'corrosive-scavenger'`

### Requirement: Chemical & Poison Cloud Generation
The simulation SHALL support deploying chemical and poison ailment clouds that apply toxic buildup to entities within their radius during fixed-step updates.

#### Scenario: Chemical cloud applies poison buildup to targets in radius
- **GIVEN** an active corrosive chemical cloud at coordinate `(10, 0, 10)` with radius `4.0`
- **WHEN** an enemy steps into the cloud area and `step()` runs
- **THEN** `applyAilmentBuildup` is invoked for poison on the enemy
- **AND** the enemy accumulates poison buildup deterministically

### Requirement: Paint-Splatter Movement & Hazard Immunity
The simulation SHALL grant a `+25%` movement speed multiplier when traversing painted tiles or leaving paint splatters, and grant complete immunity to acid or environmental hazard floor damage.

#### Scenario: Paint splatter grants velocity bonus and hazard immunity
- **GIVEN** the player stands on a tile marked with paint and steps into an acid hazard
- **WHEN** movement velocity and hazard tick checks run
- **THEN** player movement speed is multiplied by `1.25`
- **AND** incoming acid hazard damage is strictly reduced to `0`

### Requirement: Stimpack Potency & Scrip/Salvage Bonus
The simulation SHALL increase stimpack healing efficiency by `50%`, instantly cleanse chemical status ailments upon use, and increase dropped scrip and salvage value by `35%`.

#### Scenario: Stimpack cleanses poison and applies boosted healing
- **GIVEN** the player has active poison and low HP while using a stimpack
- **WHEN** `stimStep` processes the item consumption
- **THEN** poison is instantly cleansed with immunity granted
- **AND** HP restored is multiplied by `1.5` with `+35%` scrip collected
