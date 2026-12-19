# Spec Deltas: pixel-glitch-warp-transitions

## ADDED Requirements

### Requirement: Pixel-Glitch Warp Transition Post-Processing
The engine SHALL provide a pixelation and horizontal glitch-slice WebGPU/TSL post-processing shader (`uFade` in `src/engine/look.ts`) activating exclusively during Zone warp transitions with monochrome chalk and `#FF2442` crimson dropout, bypassing completely at rest, under `?test=1`, and `prefers-reduced-motion`.

#### Scenario: Warp transition activates pixel-glitch effect
- **GIVEN** the game is running with Zone warp transition triggered
- **WHEN** warp progress `uFade` transitions from 0 to 1
- **THEN** pixelation and horizontal glitch-slice distortion render with monochrome chalk and `#FF2442` surgical arterial-crimson dropout.

#### Scenario: Rest-state bypasses shader
- **GIVEN** the game is in standard gameplay (no warp)
- **WHEN** the frame renders at rest
- **THEN** `uFade` is 0, maintaining zero resting chromatic blur, zero neon wash, and 60fps bypass.

#### Scenario: Test mode and reduced motion bypass
- **GIVEN** `?test=1` or `prefers-reduced-motion` is enabled
- **WHEN** a warp transition is triggered
- **THEN** warp transitions instantly bypass the pixel-glitch shader.
