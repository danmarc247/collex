# Proposal: Pixel-Glitch Warp Transitions

## Goal
Implement a pixelation and horizontal glitch-slice WebGPU/TSL post-processing shader (`uFade` in `src/engine/look.ts`) that activates exclusively during Zone warp transitions.

## Scope & Decisions
- **Trigger**: Activates ONLY during Zone warp transitions (zero resting chromatic blur, zero neon wash, rest-state 60fps bypass).
- **Aesthetic**: Monochrome chalk + surgical arterial-crimson (`#FF2442`) glitch dropout (no arcade rainbow/magenta wash).
- **Accessibility & Test Mode**: Instant deterministic bypass under `?test=1` and `prefers-reduced-motion`; WebGL 2 fallback parity (`?forceWebGL=1`).

## Out of Scope
- Multiplayer synchronization of post-processing.
- Audio synthesis changes during warp.
