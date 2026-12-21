# Spec: arc-technician

## Purpose

Defines the deterministic simulation rules for the Arc Technician chassis profile, including Static Debt capacitor overdrive, chain-lightning arc propagation, shock amplification, and blink-dodge mobility.

## Requirements

### Requirement: Static Debt Capacitor Overdrive
The simulation MUST track Static Debt capacitor energy for the Arc Technician, accumulating charge on skill use and discharging in overdrive to boost output.

#### Scenario: Capacitor accumulates static debt on skill use
- **GIVEN** an Arc Technician player at zero static debt
- **WHEN** the player casts an energy skill
- **THEN** static debt increases by a fixed deterministic amount in simulation step

#### Scenario: Capacitor enters overdrive when reaching threshold
- **GIVEN** static debt reaches maximum capacitor capacity
- **WHEN** simulation steps forward
- **THEN** capacitor enters overdrive state granting enhanced energy regen and discharge speed

### Requirement: Chain-Lightning Arcs
The simulation MUST propagate chain-lightning arcs from baton and floodlight strikes to nearby valid targets, applying shock ailment amplification.

#### Scenario: Baton strike spawns chain-lightning arc
- **GIVEN** an enemy within melee range of the Arc Technician
- **WHEN** the player executes a baton strike
- **THEN** a chain-lightning arc propagates to up to three secondary targets within range

#### Scenario: Shock ailment amplifies incoming hit damage
- **GIVEN** a target afflicted with the shock ailment
- **WHEN** the target takes subsequent damage
- **THEN** incoming damage is multiplied by a deterministic shock amplification factor

### Requirement: Energy Regeneration and Blink-Dodge
The simulation MUST provide accelerated energy regeneration and a short-range blink-dodge mobility skill.

#### Scenario: Blink-dodge repositions player deterministically
- **GIVEN** an Arc Technician player with sufficient energy
- **WHEN** the player triggers blink-dodge input action
- **THEN** player coordinates shift instantly by a fixed offset without collision clipping
