# orbital-glitch-transitions Specification

## Purpose

The variants of the picture that covers a journey between places.

## Requirements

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

### Requirement: Arrival overlay
The system SHALL draw the selected variant over the picture when the player arrives in a Zone or an outpost.

#### Scenario: Arrival plays a variant
- **WHEN** a level is shown after travelling
- **THEN** the overlay plays one variant with its direction and glitch profile and fades out by itself

### Requirement: Reduced Motion & Test Bypass
The system SHALL instantly bypass orbital glitch transitions when `reducedMotion` or `?test=1` is active.

#### Scenario: Test Mode Bypass
- **WHEN** `?test=1` or reduced motion is enabled
- **THEN** transition glitch overlays are bypassed instantaneously.

### Requirement: Palette Compliance & Frame Budget
The system SHALL strictly use approved Collex palette colors (`#000000`, `#18E0D0`, `#FF2442`, `#FFB347`, `#7A3CFF`, `#F5F5F7`) and SHALL calculate 10,000 variant frames in less than `16.6 ms`, so that the effect takes no measurable part of a frame.

#### Scenario: Performance & Palette Check
- **WHEN** 10,000 frames of the variants are calculated
- **THEN** this takes less than 16.6 ms, and every accent colour is one of the palette
