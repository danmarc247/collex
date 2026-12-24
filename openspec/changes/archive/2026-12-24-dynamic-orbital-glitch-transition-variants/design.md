# Design: Dynamic Orbital Glitch Transition Variants

## Architecture & Module Design
- **`src/engine/orbitalGlitchVariants.ts`**: Pure calculation module. Defines 14 variant definitions with IDs, rotation directions (`+1` CW, `-1` CCW), logarithmic angular velocity curves, radial decay, and explicit `glitchEffectKind` profile mapping (`distortion`, `jitter`, `noise`, `slice_shear`, `chromatic_split`, `block_quantize`, `phosphor_persistence`, `signal_dropout`).
- Palette accents from approved constants (`#18E0D0`, `#FF2442`, `#FFB347`, `#7A3CFF`, `#F5F5F7`).
- Deterministic selection function: `selectOrbitalGlitchVariant(seed: number, transitionIndex: number)`.

## The 14 Variants & Glitch Effect Profiles
1. `spiral_iris_cw` (CW, `glitchEffectKind: 'distortion'`): logarithmic golden-spiral aperture collapsing inward with radial barrel distortion.
2. `counter_vortex_ccw` (CCW, `glitchEffectKind: 'signal_dropout'`): counterclockwise concentric signal vortex with arterial-crimson dropout bursts.
3. `hex_shutter_cw` (CW, `glitchEffectKind: 'block_quantize'`): rotating 6-blade hexagonal camera-iris shutter with quantization blocks.
4. `ferrofluid_eddy_ccw` (CCW, `glitchEffectKind: 'noise'`): organic dark ferrofluid curl-noise eddy spinning CCW with monochrome grain.
5. `radar_sweep_cw` (CW, `glitchEffectKind: 'phosphor_persistence'`): high-contrast industrial cyan phosphor radar arm sweeping CW with decay tail.
6. `dual_contra_rings_ccw` (CCW/CW, `glitchEffectKind: 'jitter'`): nested outer CCW + inner CW rings with high-frequency micro-jitter.
7. `coriolis_shear_cw` (CW, `glitchEffectKind: 'slice_shear'`): horizontal glitch scan-bands bent into a CW logarithmic swirl.
8. `aperture_blades_ccw` (CCW, `glitchEffectKind: 'distortion'`): segmented brutalist diaphragm blades unwinding CCW with wave warp.
9. `prism_refraction_cw` (CW, `glitchEffectKind: 'chromatic_split'`): tight RGB/cyan-magenta chromatic shear orbiting CW.
10. `conduit_pulse_ccw` (CCW, `glitchEffectKind: 'signal_dropout'`): radial circuit-trace arcs spiraling CCW with burst dropouts.
11. `crt_degauss_cw` (CW, `glitchEffectKind: 'jitter'`): organic CRT magnetic degauss ring wobbling CW with positional tremor.
12. `monolith_slits_ccw` (CCW, `glitchEffectKind: 'slice_shear'`): staggered vertical projection slits sweeping CCW around viewport.
13. `signal_lock_reticle_cw` (CW, `glitchEffectKind: 'block_quantize'`): Swiss-brutalist crosshair ticks & quantization tiles spinning CW.
14. `bleach_whirl_ccw` (CCW, `glitchEffectKind: 'noise'`): sparse high-key monochrome contour lines spiraling CCW with signal snow.

## Decision (24 December 2026)

The variants are not built into a shader pass in `src/engine/look.ts`. The arrival overlay already shows them, and the fade in the shader was never visible, which is why `pixel-glitch-warp-transitions` was withdrawn. Task 2.2 now names the overlay.
