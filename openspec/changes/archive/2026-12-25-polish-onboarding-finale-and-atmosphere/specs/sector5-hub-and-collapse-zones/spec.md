## MODIFIED Requirements

### Requirement: Splintered Web Tensile Fracture Hazards
The simulation MUST place overloaded floor patches along the route of `splintered_web` that warn for at least 45 steps after the player steps on them and then break. A broken patch MUST stay walkable. Sector V floor hazards MUST be active in regular campaign play (and can be toggled off by tests via `setLateZoneHazards`).

#### Scenario: Splintered web struts collapse under load
- **GIVEN** a player who steps onto an overloaded floor patch
- **WHEN** the warning ends
- **THEN** a player still on it takes one hit, and the patch slows walking for 180 steps.
