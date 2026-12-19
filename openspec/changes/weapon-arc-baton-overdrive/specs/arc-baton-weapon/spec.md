# Capability: Arc Baton Weapon Family

## ADDED Requirements

### Requirement: Arc-Baton Tier 1-3 Core Mechanics
The simulation SHALL define the `baton` weapon family (`Arc-Baton`) across Tiers 1–3 in `src/sim/items/weapons/baton.ts` featuring a fast 3-hit combo cadence (`0.25s`, `0.25s`, `0.38s`), base physical kinetic damage scaling from Tier 1 (12) to Tier 3 (28), and a deterministic Static Debt buildup of 4 per hit.

#### Scenario: Tier 1 Arc-Baton executes fast 3-hit combo cadence
- **GIVEN** the player equips the Tier 1 Arc-Baton and executes consecutive attacks
- **WHEN** attack inputs are registered at fixed steps
- **THEN** swing cadence alternates through 3 hits with step delays 15, 15, and 23 steps
- **AND** base kinetic damage scales correctly per tier

### Requirement: Static Debt Discharge & Shock Synergy
Reaching 100 Static Debt on the Arc-Baton SHALL trigger an automatic AoE electrical discharge (`dischargeArcBaton`) that deals shock damage in a 3.5m radius, applies `shock` ailment buildup to all enemies in range with a 1.3x shock synergy multiplier, and resets Static Debt to zero.

#### Scenario: 100 Static Debt triggers AoE shock discharge
- **GIVEN** the player has accumulated 100 Static Debt using the Arc-Baton
- **WHEN** the next attack or trigger step executes
- **THEN** an AoE shock discharge fires in a 3.5m radius
- **AND** enemies in range receive shock ailment buildup multiplied by 1.3
- **AND** player Static Debt resets to zero with a sim event emitted

### Requirement: Tier 4-6 Unique Variants
The simulation and view layers SHALL implement Tier 4–6 unique Arc-Baton variants (`Conduit-Baton`, `Overdrive-Stave`, `Singularity-Rod`) with distinctive affix profiles, increased shock buildup rates, chain-lightning jumps on heavy swing, and custom TSL arc-spark particle VFX.

#### Scenario: Tier 6 Singularity-Rod triggers chain-lightning arcs
- **GIVEN** the player equips the Tier 6 Singularity-Rod variant
- **WHEN** a heavy 3rd-hit combo lands on an enemy
- **THEN** chain-lightning arcs to up to 3 secondary targets within 4.2m
- **AND** arc-spark GPU particles spawn at contact points via `src/game/view/fx/`
