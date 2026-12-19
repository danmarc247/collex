# Capability: Combat Feel

## ADDED Requirements

### Requirement: Per-Weapon Hitstop Windows
The simulation SHALL freeze combat entity updates for a weapon-specific hitstop duration (2 to 6 fixed steps) upon landing a heavy or critical melee hit, pausing simulation time for impact emphasis while maintaining deterministic replay state.

#### Scenario: Heavy weapon hit triggers deterministic hitstop freeze
- **GIVEN** a deterministic simulation where the player lands a heavy hammer strike on an enemy
- **WHEN** `step()` runs on the impact frame
- **THEN** `snapshot().combat.hitstopRemainingSteps` equals the weapon's configured hitstop window
- **AND** enemy motion is paused for that duration

### Requirement: Directional Micro-Camera Kick
The view renderer SHALL apply a spring-damper directional micro-camera kick in response to player attack impacts and damage taken, displacing the camera away from the hit vector and smoothly returning to baseline within 12 frames.

#### Scenario: Melee strike applies directional camera displacement
- **GIVEN** the game view is active with default camera settings
- **WHEN** a melee strike lands toward the right side of the screen
- **THEN** the camera position shifts leftward instantly and dampens back to baseline

### Requirement: Input Buffering and Dodge Cancel Frames
The player action queue SHALL support input buffering (queueing attack or dodge inputs up to 8 frames before recovery ends) and allow dodge actions to cancel out of recovery frames during active cancel windows.

#### Scenario: Buffered input executes immediately upon recovery end
- **GIVEN** the player is in recovery frames from a sword swing
- **WHEN** a follow-up attack is pressed 4 frames before recovery ends
- **THEN** the next attack begins instantly on the very next available simulation step

### Requirement: Animated Mesh-Line Enemy and Boss Telegraphs
Enemy and boss windup states SHALL render animated mesh-line attack cones or projected sweep trajectories using `THREE.LineSegments` and TSL pulse shaders to clearly communicate impending strike zones before execution.

#### Scenario: Boss windup renders animated attack cone telegraph
- **GIVEN** a boss enemy enters its windup state for a frontal cleave
- **WHEN** the view synchronizes for that frame
- **THEN** an animated mesh-line telegraph cone appears outlining the strike zone

### Requirement: Reduced-Motion Safe Equivalents
The game settings SHALL provide a reduced-motion toggle that replaces camera kick and animated mesh-line pulsing with high-contrast static indicator rings and stationary screen framing.

#### Scenario: Reduced motion mode disables camera kick and pulse animation
- **GIVEN** reduced-motion mode is enabled in game settings
- **WHEN** combat hits and enemy telegraphs occur
- **THEN** camera displacement is zero and telegraph lines render as static high-contrast rings
