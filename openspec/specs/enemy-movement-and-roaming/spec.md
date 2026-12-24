# enemy-movement-and-roaming Specification

## Purpose

How enemies accelerate, turn, slide along walls and patrol before they notice the player.

## Requirements

### Requirement: Logarithmic Enemy Locomotion
The system SHALL compute enemy movement using asymmetric logarithmic acceleration and deceleration ramps, smooth turn-arc steering, and tangential hex-wall sliding with zero wall snagging, adhering to archetype-specific inertia weights.

#### Scenario: Enemy accelerates smoothly from standstill
- **WHEN** an enemy begins moving from a stationary position
- **THEN** its velocity increases following an asymmetric logarithmic ramp matching its archetype profile without instantaneous linear jumps.

#### Scenario: Enemy glides smoothly around wall corners
- **WHEN** an enemy navigates near a hex-wall or corner obstacle
- **THEN** velocity components slide tangentially along the surface with zero wall snagging or velocity cancellation.

#### Scenario: Archetype inertia modifies braking distance
- **WHEN** a heavy enforcer archetype halts compared to a lightweight runner archetype
- **THEN** the enforcer exhibits extended logarithmic deceleration matching its designated mass and friction attributes.

### Requirement: Fixed Post Roaming Behavior
The system SHALL provide a `fixed_post` roaming rule where enemies guard a tactical anchor with subtle scan sweeps, a short leash chase distance of at most 6 meters, and smooth return-to-post behavior upon disengage.

#### Scenario: Enemy patrols around fixed anchor
- **WHEN** an enemy with `fixed_post` behavior is unaggressed
- **THEN** it performs subtle scan sweeps around its designated tactical anchor point.

#### Scenario: Enemy disengages when target exceeds leash
- **WHEN** a chasing enemy's distance from its anchor exceeds 6 meters
- **THEN** it disengages pursuit and smoothly returns to its guarding post.

### Requirement: Small Corridor Roaming Behavior
The system SHALL provide a `small_corridor` roaming rule where enemies patrol smoothly along 2 to 4 waypoints within a single hallway or room perimeter spanning 6 to 14 meters, incorporating natural endpoint dwell pauses.

#### Scenario: Enemy patrols corridor waypoints
- **WHEN** an enemy executes `small_corridor` roaming
- **THEN** it traverses sequential waypoints maintaining fluid heading adjustments and pauses at endpoints.

### Requirement: Room Pack Roaming Behavior
The system SHALL provide a `room_pack` roaming rule enforcing loose territorial pack spacing inside a room alongside shared squad aggro propagation.

#### Scenario: Pack members propagate aggression
- **WHEN** one member of a `room_pack` detects the player
- **THEN** squad aggro instantly propagates to all members within the territorial cluster.
