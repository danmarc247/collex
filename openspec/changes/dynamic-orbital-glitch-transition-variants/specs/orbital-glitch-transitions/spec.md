# orbital-glitch-transitions Specification

## ADDED Requirements

### Requirement: Orbital Glitch Variant Definitions with Effect Profiles
The system SHALL define exactly 14 distinct organic, logarithmic circling incoming glitch overlay variants combining direction flags with explicit `glitchEffectKind` profiles (`distortion`, `jitter`, `noise`, `slice_shear`, `chromatic_split`, `block_quantize`, `phosphor_persistence`, `signal_dropout`) in `src/engine/orbitalGlitchVariants.ts`.

#### Scenario: Verify 14 Variants With Profiles
- **WHEN** the orbital glitch module is loaded
- **THEN** exactly 14 variant definitions exist, each with a valid rotation direction and distinct glitch effect profile.

### Requirement: Deterministic Variant Selection
The system SHALL select transition variants deterministically based on seed and transition index without immediate back-to-back repeats.

#### Scenario: Consecutive Selection Differs
- **WHEN** selecting variants for successive transition indices with a fixed seed
- **THEN** the returned variant differs from the immediate predecessor.

### Requirement: Zero-Allocation Parameter Generation
The system SHALL compute frame parameters for each variant without allocating runtime garbage collection objects.

#### Scenario: Frame Parameter Calculation
- **WHEN** computing frame parameters during active warp pulses
- **THEN** execution completes within zero heap allocations per frame.

### Requirement: Intro Loader Integration
The system SHALL render the selected orbital glitch variant and its glitch effect profile on the 2D boot canvas in `src/game/hud/introLoader.ts`.

#### Scenario: Boot Loader Rendering
- **WHEN** the intro loader is active and progress advances
- **THEN** the selected variant and glitch profile render matching approved palette colors.

### Requirement: TSL Warp Pass Integration
The system SHALL incorporate orbital glitch transformation math and profile effect shaders into TSL zone warp passes in `src/engine/look.ts`.

#### Scenario: Zone Warp Execution
- **WHEN** `warpPulse` is greater than zero during zone transitions
- **THEN** the TSL shader computes logarithmic angular, radial, and glitch profile offsets.

### Requirement: Reduced Motion & Test Bypass
The system SHALL instantly bypass orbital glitch transitions when `reducedMotion` or `?test=1` is active.

#### Scenario: Test Mode Bypass
- **WHEN** `?test=1` or reduced motion is enabled
- **THEN** transition glitch overlays are bypassed instantaneously.

### Requirement: Palette Compliance & Frame Budget
The system SHALL strictly use approved Collex palette colors (`#000000`, `#18E0D0`, `#FF2442`, `#FFB347`, `#7A3CFF`, `#F5F5F7`) and maintain `<= 16.6 ms` frame time.

#### Scenario: Performance & Palette Check
- **WHEN** rendering transition overlays at 60 FPS
- **THEN** frame time remains under 16.6 ms and colors adhere strictly to palette constants.
