# Spec: Foundry & Ferrofluid Enemies

## ADDED Requirements

### Requirement: ENEMY-01: Roster Combat Sim
The simulation MUST define deterministic combat behaviors and stats for foundry smelters, ferrofluid hounds, sodium-arc drones, and slag brutes.

#### Scenario: Smelter heat buildup and fire attacks
- **GIVEN** a foundry smelter entity in the simulation world
- **WHEN** simulation steps advance during attack range
- **THEN** the smelter accumulates heat and emits deterministic thermal projectiles

#### Scenario: Hound lunge and fluid regeneration
- **GIVEN** a ferrofluid hound entity
- **WHEN** the player is within lunge range
- **THEN** the hound executes a deterministic lunge and regenerates ferrofluid armor
