## ADDED Requirements

### Requirement: Field equipment and set dressing
Weapon detailing SHALL preserve mount axes. Equipment SHALL retain its tier accents and furniture variants SHALL use the same collision footprint.

#### Scenario: Dressed sets
- **WHEN** a furnished map repeats a kit prop
- **THEN** variants can share a batch while keeping independent visibility

### Requirement: Silent transmissions
Each outpost and selected campaign environments SHALL have a silent video display with a static alternative for reduced motion.

#### Scenario: Quiet screens
- **WHEN** reduced motion is enabled
- **THEN** the panel uses the still and playback stops

#### Scenario: Gallery tread
- **WHEN** a player walks through the Gallery with normal motion and active playback
- **THEN** a single patch of floor tiles shows the wall film using its decoder and the floor returns to normal when motion is reduced

### Requirement: Movement and hazard readability
Walking figures SHALL preserve footfall phase when changing speed. The new hardware SHALL preserve all active warnings at the original batch capacities.

#### Scenario: Field motion
- **WHEN** a moving actor switches from a walk to a run
- **THEN** the new clip starts at the same fraction of its stride and discarded actions stop

#### Scenario: Drafting grid
- **WHEN** the floor alternates its hazardous squares
- **THEN** each active square has a visible plate and the plate count follows the simulation
