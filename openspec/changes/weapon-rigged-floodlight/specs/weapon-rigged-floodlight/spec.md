# Spec Deltas: Rigged Floodlight Weapon Family

## ADDED Requirements

### Requirement: Strobe Cone Blinding
The Rigged Floodlight MUST emit a blinding strobe cone in simulation steps that applies enemy stagger and an accuracy debuff.
#### Scenario: Strobe cone staggers enemies and reduces accuracy
- **GIVEN** an active Rigged Floodlight firing its strobe cone
- **WHEN** an enemy enters the cone area during simulation
- **THEN** the enemy suffers immediate stagger and an accuracy debuff for 120 simulation steps

### Requirement: Paint Splatter Radius Bonus
Rigged Floodlight weapon variants MUST grant a +30% bonus to paint splatter radius on impact.
#### Scenario: Paint splatter radius is increased by thirty percent
- **GIVEN** a weapon belonging to the Rigged Floodlight family
- **WHEN** paint impacts a surface
- **THEN** the splatter radius is increased by exactly thirty percent compared to baseline weapons

### Requirement: Dynamic Directional Light Beam
The Rigged Floodlight MUST render a dynamic directional light beam via TSL / WebGPU shaders.
#### Scenario: Dynamic directional beam casts light matching weapon aiming
- **GIVEN** a Rigged Floodlight weapon equipped by the player
- **WHEN** the player rotates or aims the weapon
- **THEN** the dynamic directional light beam updates its orientation without mutating ECS state

### Requirement: Tier 5 and Tier 6 Unique Floodlights
Tiers 5 and 6 MUST introduce unique advanced floodlight behaviors and enhanced illumination profiles.
#### Scenario: Tier 5 and 6 floodlights activate unique high-tier illumination
- **GIVEN** a Tier 5 or Tier 6 Rigged Floodlight
- **WHEN** fired in low-light conditions
- **THEN** the weapon projects a specialized high-intensity beam with unique visual characteristics
