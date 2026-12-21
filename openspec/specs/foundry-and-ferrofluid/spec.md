# Capability: Foundry and Ferrofluid

## Purpose

Defines Sector 2 Outpost Hub operations (`hub_foundry`) and deterministic environmental hazard rules across `sodium_lightbox`, `ferrofluid_forge`, and `amber_dew`.

## Requirements

### Requirement: Outpost Hub Foundry Operations
The simulation MUST provide an Outpost Hub `hub_foundry` supporting NPC operator interactions, restock tier upgrades, and equipment repair stations.

#### Scenario: Hub operator interaction and restock tier progression
- **Given** player is in `hub_foundry` with initial restock tier 1
- **When** player interacts with the supply NPC and spends resource credits
- **Then** restock tier advances to 2 and restock inventory unlocks higher-tier consumables

### Requirement: Sodium Lightbox Thermal Hazard
The `sodium_lightbox` zone MUST simulate atmospheric thermal accumulation and molten hazard pools operating under deterministic fixed steps.

#### Scenario: Thermal heat accumulation in sodium lightbox
- **Given** player enters `sodium_lightbox` near molten sodium pools
- **When** simulation advances 60 fixed steps (1 second) in high-temperature zones
- **Then** player thermal meter increases deterministically based on exposure and resistance

### Requirement: Ferrofluid Forge Viscosity and Slip
The `ferrofluid_forge` zone MUST implement ferrofluid floor friction slowing, viscosity drag, and magnetic current slip mechanics.

#### Scenario: Movement slowdown and slip on ferrofluid floors
- **Given** player walks across ferrofluid pool tiles in `ferrofluid_forge`
- **When** simulation evaluates movement velocity vector in fixed step
- **Then** player ground speed is reduced by viscosity coefficient and lateral slip is applied

### Requirement: Amber Dew Density and Landmarks
The `amber_dew` zone MUST feature high-viscosity condensation fluid pools, dense environmental landmarks, and thermal-magnetic resonance pacing.

#### Scenario: Navigation and viscosity pacing in amber dew
- **Given** player navigates through dense landmarks and amber dew pools in `amber_dew`
- **When** simulation steps through condensation resistance fields
- **Then** movement pacing is regulated by fluid density while landmark proximity grants thermal shielding
