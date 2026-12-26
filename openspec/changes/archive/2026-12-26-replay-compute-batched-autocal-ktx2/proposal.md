# Change Proposal: Deterministic Replay, WebGPU Compute Particles, BatchedMesh Props, GPU Auto-Calibration & KTX2 Surface Streaming

## Why
Five high-leverage technical upgrades remain to push Collex's engine, tooling, and real-hardware efficiency to native-engine quality without any breaking changes:
1. `src/sim/` is deterministic per `(seed, actions[])`, yet there is no compact replay recorder/player for frame-accurate bug reproduction or regression testing.
2. Particle/ember simulation runs solely on the CPU even when WebGPU compute shaders (`renderer.compute`) are available.
3. Static kit props still issue one `InstancedMesh` draw call per prop species even though they share one `kitMat` material and can collapse into a single `THREE.BatchedMesh`.
4. First-time players default to a fixed quality tier rather than silently calibrating to their real GPU/backend during the existing 900 ms intro loader.
5. `KTX2Loader` and `scripts/assets-ktx2.mjs` are wired, but the 27 PBR surface sets do not yet ship `.ktx2` siblings or stream `.ktx2` at runtime on real GPUs.

## What Changes
- **Deterministic Replay (`src/sim/replay.ts`, `src/game/game/replayRecorder.ts`, `src/game/game/loop.ts`):** Compact delta-encoded input recorder, Zod-validated JSON serializer/parser, deterministic `runReplay` player, and live recording hook.
- **WebGPU Compute Particles (`src/game/view/fx/computeParticles.ts`, `src/game/view/fx/index.ts`):** TSL `compute()` ambient/burst particle layer on WebGPU with automatic no-op fallback on WebGL 2 (`?forceWebGL=1`) and `reducedMotion`.
- **BatchedMesh Props (`src/game/view/level/props/propsView.ts`):** Collapse all shared-material kit props into one `THREE.BatchedMesh` while preserving per-instance frustum culling, `hide()`, `breakByTag()`, and GLB override meshes.
- **Silent GPU Auto-Calibration (`src/game/boot/gpuAutoCalibrate.ts`, `src/game/boot/index.ts`):** Run a fast silent GPU/backend probe during first-boot loading when no stored settings or URL override exist, bypassed in `?test=1`.
- **KTX2 Surface Streaming (`public/assets/textures/*.ktx2`, `src/engine/assets/loader.ts`):** Generate `.ktx2` siblings for PBR surface sets and prefer `.ktx2` in `loadSurface()` when `getKtx2Loader()` is active (outside `?test=1`), falling back cleanly to `.webp`.

## Impact
- **Zero breaking changes:** All 159 existing OpenSpecs, all 5 `@visual` golden screenshots, `?forceWebGL=1` fallback, and existing save formats remain 100% intact.
