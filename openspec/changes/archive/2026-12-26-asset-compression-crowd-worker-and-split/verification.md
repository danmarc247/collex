# Verification Matrix: asset-compression-crowd-worker-and-split

| Scenario | Verification Target | Bead | Status |
|---|---|---|---|
| KTX2 loader initializes safely and prop GLBs stay validated and slim | `tests/unit/engine/ktx2AndProps.test.ts` | Collex-kvoa.1 | verified (run 2026-12-26, npm test 8/8 pass, props -42.9%) |
| Crowd animation LOD reduces mixer updates on large crowds without breaking near-actor smoothness or test determinism | `tests/unit/view/crowdAnimLod.test.ts`, `tests/bench/crowdAnimLod.bench.ts` | Collex-kvoa.2 | verified (run 2026-12-26, npm test 23/23 + bench pass) |
| Async level generator matches synchronous buildLevel bit-for-bit and falls back cleanly | `tests/unit/sim/levelGenAsync.test.ts` | Collex-kvoa.3 | verified (run 2026-12-26, npm test 5/5 pass) |
| Boot bundle gzip drops significantly below 960 KB while lazy modals open cleanly on demand | `tests/unit/hud/lazyPanels.test.ts`, `tests/unit/build/bundleBudget.test.ts` | Collex-kvoa.4 | verified (run 2026-12-26, boot gzip 924,413 B, npm test pass) |
| WebGPU tuning guards and stress telemetry work on both WebGPU and WebGL 2 fallback | `tests/unit/engine/webgpuTuning.test.ts`, `tests/unit/hud/stressBenchTab.test.ts` | Collex-kvoa.5 | verified (run 2026-12-26, npm test 16/16 pass) |
