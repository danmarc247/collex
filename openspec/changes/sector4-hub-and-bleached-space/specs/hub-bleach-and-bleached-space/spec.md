## ADDED Requirements

### Requirement: Outpost Hub Bleach and Blueprint Calibration
The system SHALL manage `hub_bleach` outpost hub state, blueprint catalog inventory, operator dialogue interactions, and calibration tier progression deterministically within the simulation fixed step.

#### Scenario: Hub blueprint acquisition and tier upgrade
- **Given** the player interacts with `hub_bleach` operator
- **When** blueprint catalog item is acquired and calibration threshold is reached
- **Then** calibration tier increases and station services unlock deterministically in simulation state.

### Requirement: Bleached Space Zones and Cryo Hazards
Each zone of Sector IV SHALL have one kind of floor hazard along the route from start to exit: a glare flash in `white_void`, a drafting grid in `schematic_vellum` and a cryo field in `frost_monolith`. A hazard SHALL be a circle that warns for at least 45 steps before it takes effect, SHALL leave every cell walkable, and SHALL run deterministically in the fixed step. Hazards SHALL stay off in play until they are drawn.

#### Scenario: Photometric glare accumulation in white void
- **Given** a glare hazard at the end of its warning
- **When** the player stands in its circle, once in sight of its centre and once behind a wall
- **Then** the player in sight takes one hit and burn buildup, and the player behind the wall takes nothing.

#### Scenario: CAD wireframe grid alignment snapping and cover
- **Given** a drafting grid at the end of its warning
- **When** the player stands on a marked square, and in another run on an unmarked one
- **Then** only the player on the marked square is hit, and the marks swap for the next cycle.

#### Scenario: Cryo-lock freezing hazard and thermal refraction pacing
- **Given** the player stands in an active cryo field of `frost_monolith`
- **When** the chill meter reaches 100
- **Then** walking is slowed by 75 % for 60 steps, the meter starts again at 0, and the player has lost no health to the field.
