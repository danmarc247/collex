## 1. Simulation & Tension Director
- [x] 1.1 Create pure simulation tension types and constants in `src/sim/systems/zoneTension.ts` (`TensionBand`, `TensionState`, `MusicIntensityState`).
- [x] 1.2 Implement deterministic tension computation function taking floor index, total floors, clearance ratio, combat density, and boss state.
- [x] 1.3 Implement unit tests in `tests/sim/zoneTension.test.ts` verifying monotonic baseline growth, combat scaling, and boss peak climax.

## 2. Visual Tension Escalation & VFX Registry
- [x] 2.1 Update `src/engine/vfxRegistry.ts` to include `zone_tension_climax` effect definition with reduced-motion safety clamps.
- [x] 2.2 Implement WebGPU/TSL atmospheric parameter updates for fog density, shadow contrast, and industrial flicker per floor depth.
- [x] 2.3 Implement boss power-dip and vignette pulse handling in renderer / post-processing pipeline.

## 3. Audible Foley & Future-Ready Music Loop Hook
- [x] 3.1 Implement procedural foley escalation in `src/engine/audio/` (sub-bass hum, hydraulic thuds, vent pressure, metallic creaks).
- [x] 3.2 Implement boss arrival alarm klaxon and bass pressure swell foley triggers.
- [x] 3.3 Expose `MusicIntensityHook` and `MusicLoopDriver` interface in `src/engine/audio/api.ts` with default no-op behavior.

## 4. Verification & Testing
- [x] 4.1 Run unit tests and browser tests (`npm run verify`) to ensure zero regression and correct test coverage.
- [x] 4.2 Validate OpenSpec change (`npx openspec validate zone-tension-escalation-and-boss-climax --strict`).
