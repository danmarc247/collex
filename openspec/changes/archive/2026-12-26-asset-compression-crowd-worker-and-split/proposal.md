# Change Proposal: Asset Compression, Crowd Animation LOD, Level-Gen Worker, Boot Bundle Split & WebGPU Tuning

## Why
After the initial 60 FPS crowd optimization pass, five high-leverage performance areas remain:
1. `public/assets/props/` is 16 MB (with 13 prop GLBs over 400 KB) and KTX2 GPU-compressed texture transcoding is not yet wired even though `ktx v4.4.2` and Three.js Basis transcoders are available.
2. Crowd animation in `crowdDraw.ts` still ticks `AnimationMixer` at 60 Hz for mid-range on-screen enemies and recalculates bone matrices even when an actor's animation did not advance.
3. Sector level generation (`buildLevel`) still runs synchronously on the main thread during zone transitions and Title-screen preloading.
4. Boot gzip sits at 955 KB (just 5 KB below the 960 KB budget) because heavy modal HUD panels (`worldMap`, `outpostPanels`, `stations`, `skillLoadoutPanel`, `controlsHelp`) are imported eagerly on frame 1.
5. Real-hardware WebGPU profiling and adaptive GPU telemetry (shadow-map cadence, bloom resolution scaling, and WebGPU GPU-frame telemetry in the Stress Bench Room + automated profiling script) are not yet wired.

## What Changes
- **Asset Pipeline & KTX2:** Wire `KTX2Loader` (`public/basis/` + `src/engine/assets/ktx2.ts`) with automatic `.webp` fallback, add `scripts/assets-ktx2.mjs`, and re-optimize oversized `public/assets/props/*.glb` (> 200 KB) using `gltf-transform` (`meshopt` + 512 px WebP, preserving node names & materials).
- **Crowd Animation LOD:** Add distance-tiered animation LOD (60 Hz near, 30 Hz mid-range `12–22 m`, `farEvery` far, `offscreenEvery` off-screen) and cached bone-matrix reuse in `crowdDraw.ts`, deterministic under `?test=1`.
- **Level-Gen Web Worker:** Add `src/sim/level/levelGen.worker.ts` + `src/sim/level/levelGenAsync.ts` with transferable buffers, speculative Title-screen pre-generation cache, and automatic synchronous fallback in Node/`?test=1`.
- **Boot Bundle Split:** Lazy-load heavy non-frame-1 HUD modal panels (`worldMap`, `outpostPanels`, `stations/index`, `skillLoadoutPanel`, `controlsHelp`) behind dynamic `import()` with idle pre-warming, keeping the exact `Hud` API and synchronous `inventory`/`settings` behavior intact.
- **WebGPU & Hardware Profiling:** Add tier-aware bloom resolution scaling in `look.ts`, sub-texel shadow-caster cadence guard in `keyLight.ts`, live backend/VRAM/GPU-time telemetry in `stressBenchTab.ts`, and `scripts/profile-webgpu.mjs` for hardware WebGPU/WebGL 2 stress profiling.

## Impact
- **Zero breaking changes:** All 158 existing OpenSpecs, all 5 `@visual` golden screenshots, save/restore formats, and `?forceWebGL=1` fallback remain 100% intact.
