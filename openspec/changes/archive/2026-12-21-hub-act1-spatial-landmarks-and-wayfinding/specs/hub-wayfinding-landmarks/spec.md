# hub-wayfinding-landmarks Specification

## ADDED Requirements

### Requirement: Color-Coded Conduit Strips
The level renderer SHALL render color-coded floor conduit wayfinding strips radiating from the central rotunda `@` to each service station, using designated chromatic signatures (Merchant: sodium amber, Gaffer: neon magenta, Supervisor: ultraviolet, Proving Bay: arterial crimson, Warp Gate: industrial cyan).

#### Scenario: Navigating with conduit colors
- **WHEN** the player observes the floor pathways radiating from the central rotunda
- **THEN** distinct color-coded conduit strips guide them precisely toward each respective service station without visual ambiguity.

#### Scenario: WebGL fallback compatibility
- **WHEN** the game boots with `?forceWebGL=1`
- **THEN** the color-coded conduit wayfinding strips render correctly with full WebGL 2 compatibility.

### Requirement: Stenciled Zone Markers
The level system SHALL display stenciled zone markers at service station entry points corresponding to their unique functional designation.

#### Scenario: Identifying service station zones
- **WHEN** the player approaches a service station threshold
- **THEN** stenciled floor and wall markers clearly indicate the station identity and zone category.

### Requirement: Functional Station Silhouettes and Lightboxes
The rendering engine SHALL use instanced geometry and watertight black ceilings over walls and voids with zero model bleeding, paired with overhead industrial lightboxes.

#### Scenario: Visual separation of station structures
- **WHEN** viewing service station structures and overhead lighting fixtures
- **THEN** distinct functional silhouettes and shadow-tight ceilings prevent light or geometry bleeding through voids.

### Requirement: Tactical Hologram Diorama
The central rotunda SHALL feature a Sector 01 Tactical Hologram Diorama rendered using lightweight TSL wireframe and scanline shaders reflecting 5 Sector 01 wings and current Boss threat status from ECS state.

#### Scenario: Inspecting tactical status in rotunda
- **WHEN** the player enters the central rotunda `@`
- **THEN** the tactical hologram diorama displays real-time wing status and boss threat indicators derived read-only from the ECS snapshot.

### Requirement: Atmospheric Micro-Details
The environment SHALL incorporate atmospheric hub micro-details including wet skylight rain streaks, subtle steam vents, and flickering fluorescent tubes synchronized with `flicker.ts`.

#### Scenario: Experiencing hub ambiance
- **WHEN** exploring Outpost-04 hubs under normal simulation conditions
- **THEN** atmospheric rain streaks, steam effects, and flickering fluorescent tubes operate within draw-call and triangle performance budgets.

### Requirement: Performance Budget Enforcements
All wayfinding fixtures and atmospheric enhancements SHALL execute within the 60 FPS draw-call and triangle budget limits for Outpost-04.

#### Scenario: Verifying render performance
- **WHEN** rendering the fully decorated hub with all wayfinding and hologram features enabled
- **THEN** frame rate remains stable at 60 FPS without exceeding asset or draw-call limits.
