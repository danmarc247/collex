# Proposal: Dynamic Orbital Glitch Transition Variants

Introduce 14 distinct organic, logarithmic circling incoming glitch overlay variants (some clockwise, some counterclockwise) combined with distinct hard-sci-fi glitch effect families (distortion, jitter, noise, slice shear, chromatic split, block quantization, phosphor persistence, signal dropout) for Collex's starting boot overlay (`src/game/hud/introLoader.ts`) and for arrivals in a Zone or outpost (`src/game/hud/orbitalTransitionOverlay.ts`).

## Purpose & Background
Collex requires hard-sci-fi, mathematically rigorous, organic orbital glitch transitions combined with rich glitch profile families for boot sequences and zone warps. This proposal specifies 14 distinct variants with explicit direction, logarithmic curves, and specific glitch effect kinds (`distortion`, `jitter`, `noise`, `slice_shear`, `chromatic_split`, `block_quantize`, `phosphor_persistence`, `signal_dropout`), deterministic seed selection, and palette-matched styling.

## Proposed Solution
1. Create `src/engine/orbitalGlitchVariants.ts` defining the 14 variant enums, their associated `glitchEffectKind` profiles, selection (`selectOrbitalGlitchVariant`), and parameter calculation math.
2. Integrate variant rendering into `src/game/hud/introLoader.ts` and `src/game/hud/orbitalTransitionOverlay.ts`.
3. Support `?forceWebGL=1`, `<= 16.6 ms` 60 FPS budgets, and instant bypass for `reducedMotion` or `?test=1`.
