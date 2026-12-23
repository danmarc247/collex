# Capability: Combat Feel

## ADDED Requirements

### Requirement: Event hit-stop windows
The game loop SHALL use the shared feedback table and hold the real-time accumulator without changing simulation state. A critical or elite hit requests two 60 Hz steps. Ordinary hits request zero. The strongest request wins, up to four steps.

#### Scenario: Heavy weapon hit triggers deterministic hitstop freeze
- **GIVEN** normal play with motion enabled and no recent freeze
- **WHEN** a heavy weapon lands a critical strike on an enemy
- **THEN** two frames at 60 Hz render without simulation advancement
- **AND** the next frame resumes fixed steps without banking the pause

### Requirement: Directional Micro-Camera Kick
The view renderer SHALL apply a spring-damper directional micro-camera kick in response to player attack impacts and damage taken, displacing the camera away from the hit vector and smoothly returning to baseline within 12 frames.

#### Scenario: Melee strike applies directional camera displacement
- **GIVEN** the game view is active with default camera settings
- **WHEN** a melee strike lands toward the right side of the screen
- **THEN** the camera position shifts leftward instantly and dampens back to baseline

### Requirement: Input Buffering and Dodge Cancel Frames
The player action queue SHALL remember attack taps for 12 simulation steps as specified by `attack-intent`. An eligible dodge SHALL cancel wind-up immediately, wait until the first recovery step if pressed during the active phase, or cancel recovery immediately.

#### Scenario: Buffered input executes immediately upon recovery end
- **GIVEN** the player is in recovery frames from a halberd swing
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
