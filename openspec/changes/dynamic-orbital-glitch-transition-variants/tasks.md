# Tasks: Dynamic Orbital Glitch Transition Variants

- [x] 1.1 Create `src/engine/orbitalGlitchVariants.ts` defining 14 variant definitions with directions, logarithmic curves, and `glitchEffectKind` profiles (`distortion`, `jitter`, `noise`, `slice_shear`, `chromatic_split`, `block_quantize`, `phosphor_persistence`, `signal_dropout`).
- [x] 1.2 Implement deterministic selection function `selectOrbitalGlitchVariant(seed, transitionIndex)`.
- [x] 1.3 Add unit tests for `src/engine/orbitalGlitchVariants.ts` verifying zero-allocation and non-repeating selections.
- [x] 2.1 Integrate orbital glitch variant rendering and effect profiles into `src/game/hud/introLoader.ts`.
- [ ] 2.2 Integrate logarithmic angular/radial deformation and TSL profile effects into zone warp passes in `src/engine/look.ts`.
- [x] 2.3 Implement instant bypass for `reducedMotion` and `?test=1`.
- [ ] 3.1 Add browser/unit integration tests verifying 60 FPS performance budget and palette compliance.
- [x] 3.2 Validate OpenSpec changes successfully via `openspec validate`.
