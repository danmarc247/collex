# asset-compression-crowd-worker-and-split Specification

## Purpose

Adds KTX2 GPU-compressed texture transcoding and slimmed prop GLBs, distance-tiered crowd animation LOD, an off-main-thread level-generation Web Worker with speculative Title-screen pre-generation, lazy boot splitting for non-frame-1 HUD modals, and WebGPU hardware tuning and stress profiling telemetry with zero breaking changes.

## Requirements

### Requirement: KTX2 Transcoding Pipeline and Optimized Prop GLBs
The asset loader SHALL initialize `KTX2Loader` when supported by the active renderer (with automatic `.webp` fallback in Node and unsupported environments), and oversized static prop GLBs in `public/assets/props/` SHALL be meshopt + WebP optimized with zero glTF validation errors and preserved node/material contracts.

#### Scenario: KTX2 loader initializes safely and prop GLBs stay validated and slim
- **WHEN** `initKtx2Support` runs against a WebGPU or WebGL 2 renderer and `public/assets/props/*.glb` are validated
- **THEN** `public/basis/` hosts the Basis transcoder files, `KTX2Loader` attaches cleanly without breaking `.webp` fallback, and optimized prop GLBs pass validation with reduced total transfer size

### Requirement: Distance-Tiered Crowd Animation LOD
`crowdDraw.ts` SHALL throttle `AnimationMixer` updates by distance tier (60 Hz near, 30 Hz mid-range, `farEvery` far, `offscreenEvery` off-screen) while skipping off-screen squash/lean work and keeping `?test=1` deterministic.

#### Scenario: Crowd animation LOD reduces mixer updates on large crowds without breaking near-actor smoothness or test determinism
- **WHEN** 80+ enemies are active across near, mid-range, far, and off-screen rings
- **THEN** near actors update every frame, mid-range actors update at 30 Hz, off-screen actors skip cosmetic squash/lean updates, and `?test=1` remains deterministic

### Requirement: Off-Main-Thread Level Generation Worker
Level generation SHALL provide an async Web Worker facade (`generateLevelAsync`) with speculative pre-generation caching and automatic synchronous fallback when `Worker` is unavailable or `?test=1` is active.

#### Scenario: Async level generator matches synchronous buildLevel bit-for-bit and falls back cleanly
- **WHEN** `generateLevelAsync` generates a level with or without Web Worker support
- **THEN** the returned level matches synchronous `buildLevel` deterministically for the same `(theme, seed, depth, zoneId)` and caches speculative pre-generated levels with bounded eviction

### Requirement: Lazy Boot Splitting for Non-Frame-1 HUD Modals
Heavy HUD modal panels that are closed on frame 1 (`worldMap`, `outpostPanels`, `stations`, `skillLoadoutPanel`, `controlsHelp`) SHALL load lazily via dynamic `import()` with idle pre-warming while preserving the exact `Hud` contract.

#### Scenario: Boot bundle gzip drops significantly below 960 KB while lazy modals open cleanly on demand
- **WHEN** the production bundle is built and lazy HUD modals are opened during gameplay
- **THEN** boot gzip size is significantly reduced below 960,000 bytes and opening World Map, Outpost Panels, Stations, Skill Loadout, or Controls Help resolves and renders without errors

### Requirement: WebGPU Hardware Tuning and Stress Telemetry
The renderer and Debug Stress Benchmark Room SHALL support tier-aware bloom resolution scaling, static-scene shadow-map update guards, live backend/VRAM/GPU-frame telemetry, and a repeatable hardware WebGPU profiling script.

#### Scenario: WebGPU tuning guards and stress telemetry work on both WebGPU and WebGL 2 fallback
- **WHEN** the renderer runs on WebGPU or `?forceWebGL=1` and the Stress Bench telemetry reads frame/VRAM stats
- **THEN** bloom scaling and shadow-map guards preserve golden visual parity, telemetry reports backend, draws, triangles, memory, and adaptive scale cleanly, and `scripts/profile-webgpu.mjs` is valid and executable
