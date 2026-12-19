# hub-movement-course Specification

## ADDED Requirements

### Requirement: Surface Traction Strips
The test lane SHALL provide four distinct surface traction strips: dry concrete, wet asphalt, cyan industrial paint strip, and ochre ferrofluid spill. Each strip MUST apply its designated friction and drag coefficients to the player simulation state.

#### Scenario: Dry concrete zero-overshoot stop
- **WHEN** the player decelerates on the dry concrete strip
- **THEN** velocity reaches zero within the expected stopping distance without overshoot

#### Scenario: Wet asphalt subtle momentum
- **WHEN** the player navigates across the wet asphalt strip
- **THEN** movement momentum exhibits a subtle sliding factor compared to dry ground

#### Scenario: Cyan paint speed boost
- **WHEN** the player traverses the cyan industrial paint strip
- **THEN** movement velocity receives a marked forward acceleration boost

#### Scenario: Ochre ferrofluid drag and squelch
- **WHEN** the player steps onto the ochre ferrofluid spill
- **THEN** movement experiences increased drag and triggers foley audio triggers

### Requirement: Angled Hex-Bollard Slalom Posts
The course SHALL feature angled hex-bollard slalom posts along the perimeter lane that facilitate smooth diagonal wall tangential sliding and hex-corner gliding without snagging.

#### Scenario: Slalom post tangential slide
- **WHEN** the player moves diagonally against an angled hex-bollard post
- **THEN** the movement vector slides tangentially along the bollard surface smoothly

### Requirement: Timed Sprint Gate
The course SHALL include an optional timed sprint gate (`src/sim/systems/hubSprintGate.ts`) that measures deterministic tick-count runs without utilizing wall-clock time.

#### Scenario: Sprint gate timer start and stop
- **WHEN** the player passes through the entry gate and reaches the exit gate
- **THEN** the elapsed simulation ticks are recorded as the final run duration

### Requirement: Wall LED Board Best-Tick Display
The sprint gate system SHALL display the best recorded tick-count on a wall LED board adjacent to the finish line.

#### Scenario: Updating best tick score
- **WHEN** a completed run finishes with a lower tick count than the previous best
- **THEN** the wall LED board updates to display the new minimum tick count

### Requirement: Dodge-Afterimage Trail
The player character SHALL exhibit a visual dodge-afterimage trail during evasive maneuvers within the test lane.

#### Scenario: Dodge afterimage rendering
- **WHEN** the player executes a dodge action in the test lane
- **THEN** transient afterimage meshes render along the trajectory path

### Requirement: Deterministic Simulation and WebGPU Compatibility
All movement course mechanics SHALL execute purely within deterministic simulation rules and render via WebGPU/TSL shaders that support the `?forceWebGL=1` fallback.

#### Scenario: WebGPU and WebGL 2 fallback execution
- **WHEN** the game boots with `?forceWebGL=1`
- **THEN** lane markings and visual effects render correctly without WebGPU errors
