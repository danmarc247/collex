# Spec: Foundry Bosses & Affixes

## ADDED Requirements

### Requirement: BOSS-01: Multi-Phase Boss Choreography
The simulation MUST manage multi-phase state machines and deterministic attacks for the 3 zone mini-bosses and the Foundry Capstone Boss.

#### Scenario: Capstone Boss phase transition
- **GIVEN** the Foundry Capstone Boss at phase health thresholds
- **WHEN** damage crosses a phase boundary in simulation steps
- **THEN** the boss transitions to the next phase with altered attack patterns and invulnerability windows

### Requirement: AFFIX-01: Rare Affix Packs
The simulation MUST apply rare affix modifiers (volatile, vampiric, shielded, phased) to elite enemies.

#### Scenario: Shielded affix absorption
- **GIVEN** an elite enemy with the shielded affix
- **WHEN** incoming damage is applied
- **THEN** the shield absorbs damage before health depletion according to deterministic rules
