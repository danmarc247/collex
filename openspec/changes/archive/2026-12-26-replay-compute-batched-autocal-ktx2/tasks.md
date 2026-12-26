# Tasks: replay-compute-batched-autocal-ktx2

- [x] 1.1 Build deterministic input replay recorder, serializer, and player (`src/sim/replay.ts`, `src/game/game/replayRecorder.ts`, wired into `src/game/game/loop.ts`) with unit tests (`tests/unit/sim/replay.test.ts`).
- [x] 1.2 Add WebGPU TSL compute-shader particle layer (`src/game/view/fx/computeParticles.ts`, wired into `src/game/view/fx/index.ts`) with automatic WebGL 2 / reducedMotion fallback and unit tests (`tests/unit/view/computeParticles.test.ts`).
- [x] 1.3 Collapse shared-material kit props into a single `THREE.BatchedMesh` in `src/game/view/level/props/propsView.ts` with per-instance culling and breaking, plus unit tests (`tests/unit/view/propsBatchedMesh.test.ts`).
- [x] 1.4 Add silent first-boot GPU auto-calibration (`src/game/boot/gpuAutoCalibrate.ts`, wired into `src/game/boot/index.ts`) with unit tests (`tests/unit/game/gpuAutoCalibrate.test.ts`).
- [x] 1.5 Generate `.ktx2` siblings for PBR surface textures via `scripts/assets-ktx2.mjs`, wire `.ktx2` streaming with automatic `.webp` fallback in `src/engine/assets/loader.ts`, and add unit tests (`tests/unit/engine/ktx2SurfaceStreaming.test.ts`).
