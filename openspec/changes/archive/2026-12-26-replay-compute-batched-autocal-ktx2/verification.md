# Verification Matrix: replay-compute-batched-autocal-ktx2

| Scenario | Verification Target | Bead | Status |
|---|---|---|---|
| Recorded action stream replays bit-for-bit deterministically and rejects malformed payloads | `tests/unit/sim/replay.test.ts` | Collex-k7nk.1 | verified (run 2026-12-26, npm test 20/20 pass) |
| WebGPU compute particles build cleanly on WebGPU and degrade safely on WebGL 2 | `tests/unit/view/computeParticles.test.ts` | Collex-k7nk.2 | verified (run 2026-12-26, npm test 3/3 pass) |
| Shared-material kit props collapse into one BatchedMesh draw call with working culling and breaking | `tests/unit/view/propsBatchedMesh.test.ts` | Collex-k7nk.3 | verified (run 2026-12-26, npm test 12/12 + browser pass) |
| First-boot GPU auto-calibration selects appropriate tier and respects overrides | `tests/unit/game/gpuAutoCalibrate.test.ts` | Collex-k7nk.4 | verified (run 2026-12-26, npm test 29/29 pass) |
| KTX2 surface textures exist on disk and loadSurface prefers KTX2 with safe WebP fallback | `tests/unit/engine/ktx2SurfaceStreaming.test.ts` | Collex-k7nk.5 | verified (run 2026-12-26, 82/82 ktx2 + npm test 27/27 pass) |
