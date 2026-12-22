# Spec: Player Skill Tree and Passive Matrix

## Purpose

Defines the deterministic Ballistics, Arc, and Optics specialization trees and Outpost Scrip respec rules for Unit K-04.

## Requirements

### Requirement: Ballistics Specialization Tree
The simulation SHALL provide a Ballistics/Impact specialization tree with minor nodes and keystones increasing projectile velocity, impact stagger, and critical multiplier.

#### Scenario: Allocating ballistics nodes increases projectile impact
- **GIVEN** a player with 3 available skill points
- **WHEN** the player allocates 3 points into the Ballistics branch
- **THEN** projectile impact multiplier increases by 15% and stagger threshold increases by 10% in deterministic sim stats

### Requirement: Arc Specialization Tree
The simulation SHALL provide an Arc/Capacitor specialization tree focusing on energy weapon efficiency, capacitor recharge rate, and arc chaining keystones.

#### Scenario: Allocating capacitor keystones improves energy recharge
- **GIVEN** a player with energy weapon loadout
- **WHEN** the player unlocks the Capacitor Keystone in the Arc tree
- **THEN** energy weapon reload speed increases by 25% and capacitor recharge delay is reduced by 20%

### Requirement: Optics Specialization Tree
The simulation SHALL provide an Optics/Mobility specialization tree enhancing sensor range, sprint speed, and dodge cooldown recovery.

#### Scenario: Allocating mobility nodes enhances dodge recovery
- **GIVEN** a player with baseline dodge cooldown
- **WHEN** the player allocates points in the Optics/Mobility tree
- **THEN** dodge cooldown decreases deterministically by 15% per allocated node tier

### Requirement: Outpost Respec System
The simulation SHALL support resetting all allocated skill tree nodes at an Outpost in exchange for a deterministic Scrip currency cost.

#### Scenario: Respecing skill tree deducts Scrip and refunds points
- **GIVEN** a player with 12 allocated points and 500 Scrip
- **WHEN** the player triggers an Outpost respec costing 100 Scrip
- **THEN** player Scrip balance becomes 400, all skill points return to unallocated pool, and aggregated stats reset to baseline
