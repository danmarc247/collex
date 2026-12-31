# gallery-optic-zones Specification

## Purpose

Define the refractive flora, light walls and laser hazards of the three Sector III Zones.

## Requirements

### Requirement: Bloom Gallery Refractive Flora
The simulation and renderer SHALL construct `bloom_gallery` with bio-luminescent canopy arches and refractive optic foliage that refracts lighting and ambient color signatures.

#### Scenario: Bloom gallery zone loads with refractive flora traits
- **GIVEN** the player enters `bloom_gallery` from `hub_gallery`
- **WHEN** `snapshot().world.zone` is updated
- **THEN** zone lighting parameters reflect bloom optic color grading
- **AND** entity generators spawn bio-luminescent flora obstacles

### Requirement: Triptych Monolith Light Walls
The simulation and renderer SHALL construct `triptych_monolith` with three massive alignment monoliths and synchronized light-wall gates controlled by switch triggers.

#### Scenario: Triptych monolith light wall blocks path until synchronized
- **GIVEN** the player is in `triptych_monolith` facing a closed light wall gate
- **WHEN** all three alignment monoliths are activated in correct sequence
- **THEN** the light wall gate opens and emits a transition success event. Each pane shows a filled centre while its corresponding monolith is aligned

### Requirement: Polarized Prism Laser Hazards and Mirror Floor
The simulation and renderer SHALL construct `polarized_prism` with rotating crystal prism laser beam hazards and mirror-floor reflective physics (`roughness: 0.05`, `metalness: 0.95`).

#### Scenario: Polarized prism laser deals deterministic damage on intersection
- **GIVEN** the player intersects a laser beam hazard in `polarized_prism`
- **WHEN** `step()` executes for 1 fixed step
- **THEN** player HP decreases by deterministic laser damage and burn build-up rises by 18 before resistances, while a hit avoided by a dodge does neither
