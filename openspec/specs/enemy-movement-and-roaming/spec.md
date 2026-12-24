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
The system SHALL provide a `fixed_post` roaming rule where enemies guard a tactical anchor with subtle scan sweeps, pursuit while the target remains detected, and smooth return-to-post behavior upon disengage.

#### Scenario: Enemy patrols around fixed anchor
- **WHEN** an enemy with `fixed_post` behavior is unaggressed
- **THEN** it performs subtle scan sweeps around its designated tactical anchor point.

#### Scenario: Guard pursues beyond six meters
- **WHEN** a chasing enemy's distance from its anchor exceeds 6 meters
- **THEN** it keeps chasing while the target is detected.

#### Scenario: Guard returns after losing sight
- **WHEN** a pursuing guard loses its target
- **THEN** it returns smoothly to its post.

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

### Requirement: Idle packs wander
A sleeping enemy with `room_pack` roaming SHALL stroll and rest in turns around the place the level gave it, with random numbers from a stream of its own that derives from the level seed. The point it strolls to SHALL stay within 1.5 m of that place, on walkable ground, inside its room and at least 1.5 m from the edge of the room. A sleeping pack member within 11 m of the player SHALL brake within 60 steps and then stand still. Turrets and the guards of a point of interest SHALL NOT wander.

#### Scenario: Same seed, same way
- **WHEN** a floor runs 1200 steps twice from the same seed with the same input
- **THEN** every enemy stands at the same position in both runs, and a run from another wander seed gives other positions

#### Scenario: Other rolls stay
- **WHEN** a floor with sleeping packs has run 600 steps
- **THEN** the next numbers of the loot, combat and spawn streams are the same as without wandering

#### Scenario: Stays in its room
- **WHEN** sleeping packs of several floors wander for 1800 steps
- **THEN** every point stays within its limits and every enemy stands on walkable ground, at most 0.6 m over the edge of its room (the spacing of a pack alone pushes that far)

#### Scenario: Never wakes a pack
- **WHEN** the player stands still 9.2 m from a sleeping enemy with a clear view for 1800 steps
- **THEN** the pack still sleeps, and its members within 11 m no longer move after the first 60 steps

#### Scenario: Stops when it notices the player
- **WHEN** a wandering pack wakes
- **THEN** its enemies fight as before and no longer wander

#### Scenario: Step time
- **WHEN** 300 sleeping enemies wander
- **THEN** their wandering takes under 0.2 ms per simulation step at the median
