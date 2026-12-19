# Spec: Tier 3-4 Loot Drops

## ADDED Requirements

### Requirement: LOOT-01: Tier 3-4 Drop Tables
The simulation MUST generate Tier 3 and Tier 4 loot drops upon defeating zone and capstone bosses according to deterministic drop tables.

#### Scenario: Capstone boss drop generation
- **GIVEN** the defeat event for the Foundry Capstone Boss
- **WHEN** loot generation executes with a given seed
- **THEN** Tier 4 equipment items are generated deterministically and added to the world
