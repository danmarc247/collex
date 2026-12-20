## ADDED Requirements

### Requirement: Outpost Hub Bleach and Blueprint Calibration
The system SHALL manage `hub_bleach` outpost hub state, blueprint catalog inventory, operator dialogue interactions, and calibration tier progression deterministically within the simulation fixed step.

#### Scenario: Hub blueprint acquisition and tier upgrade
- **Given** the player interacts with `hub_bleach` operator
- **When** blueprint catalog item is acquired and calibration threshold is reached
- **Then** calibration tier increases and station services unlock deterministically in simulation state.

### Requirement: Bleached Space Zones and Cryo Hazards
The system SHALL simulate `white_void` photometric glare, `schematic_vellum` CAD wireframe grid alignment, and `frost_monolith` cryo-lock freezing hazards with 1/60 s fixed step determinism.

#### Scenario: Cryo-lock hazard accumulation and freeze
- **Given** the player enters `frost_monolith` zone without thermal refraction shield
- **When** exposure duration crosses the cryo-lock threshold
- **Then** movement speed is frozen and thermal state updates deterministically in simulation state.
