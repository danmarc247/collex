## ADDED Requirements

### Requirement: Deterministic Tension Computation
The deterministic tension director SHALL compute a normalized tension scalar between `0.00` and `1.00` and a discrete tension band from floor depth, clearance ratio, combat density, and boss state without relying on wall-clock time or random number generation.

#### Scenario: Baseline tension grows across deeper floors
- **WHEN** the simulation evaluates tension on Floor 1 versus Final Floor $N$ with zero combat density
- **THEN** the tension scalar on Final Floor $N$ is strictly greater than on Floor 1, following monotonic floor escalation boundaries

#### Scenario: Boss arrival triggers peak climax tension
- **WHEN** the boss state transitions to telegraphing and active boss combat begins
- **THEN** the tension scalar immediately scales to the peak boss climax range between `0.95` and `1.00` and band becomes `boss_climax`

### Requirement: Visual Atmospheric Tightening per Floor
The rendering pipeline SHALL tighten fog density, shadow contrast, and industrial flicker cadence per deeper floor index, respecting reduced motion settings.

#### Scenario: Fog density scales with floor depth
- **WHEN** the renderer updates atmospheric uniforms for a deeper floor index
- **THEN** fog density and shadow contrast increase by between `4%` and `8%` per floor increment

#### Scenario: Reduced motion disables climax vignette pulse
- **WHEN** reduced motion preference is active and boss climax tension is reached
- **THEN** vignette pulse and flashing lighting effects are suppressed while maintaining lighting contrast shifts

### Requirement: Procedural Foley and Ambience Escalation
The audio system SHALL scale layered procedural foley and ambience intensity with floor tension and trigger alarm klaxons and bass pressure swells during boss arrival.

#### Scenario: Procedural sub-bass and creaks scale with tension
- **WHEN** sector tension increases from recon to compressed bands
- **THEN** procedural sub-bass generator hum, hydraulic thuds, and metallic creak amplitudes increase monotonically

#### Scenario: Boss arrival triggers alarm klaxon foley
- **WHEN** boss arrival tension band `boss_telegraph` is reached
- **THEN** procedural alarm klaxon and power-down groan foley are triggered through the audio hook

### Requirement: Future-Ready Music Intensity Hook API
The audio engine API SHALL provide a zero-overhead `MusicIntensityHook` and `MusicLoopDriver` interface that broadcasts tension state updates for pluggable background music loops.

#### Scenario: Music loop driver receives intensity updates
- **WHEN** a custom `MusicLoopDriver` is registered and sector tension updates
- **THEN** the driver receives current `MusicIntensityState` containing band, tension scalar, floor index, and boss phase
