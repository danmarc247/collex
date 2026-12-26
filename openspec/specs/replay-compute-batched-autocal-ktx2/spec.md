# replay-compute-batched-autocal-ktx2 Specification

## Purpose

Adds a deterministic delta-encoded input replay recorder and player, a WebGPU TSL compute-shader particle layer with WebGL 2 fallback, single-`BatchedMesh` shared-material kit prop batching, silent first-boot GPU auto-calibration, and hardware-compressed `.ktx2` PBR surface streaming with seamless `.webp` fallback.

## Requirements

### Requirement: Deterministic Input Replay Recorder and Player
The simulation SHALL provide a deterministic, compact delta-encoded input replay recorder, Zod-validated serializer/parser, and replay runner that reproduces identical simulation state from `(seed, scene, depth, frames)`.

#### Scenario: Recorded action stream replays bit-for-bit deterministically and rejects malformed payloads
- **WHEN** a combat/movement session is recorded with `createReplayRecorder`, serialized with `serializeReplay`, parsed with `parseReplay`, and replayed with `runReplay`
- **THEN** the replayed simulation reaches the exact same final tick and snapshot as the live run, compactly skips unchanged input frames, and rejects malformed JSON payloads cleanly

### Requirement: WebGPU Compute-Shader Particle Layer with WebGL 2 Fallback
The effects layer SHALL provide a TSL WebGPU compute-shader particle system (`StorageInstancedBufferAttribute` + `compute()`) that runs on WebGPU renderers and gracefully disables itself on WebGL 2 (`?forceWebGL=1`) or `reducedMotion`.

#### Scenario: WebGPU compute particles build cleanly on WebGPU and degrade safely on WebGL 2
- **WHEN** `createWebGpuComputeParticles` is initialized on a WebGPU renderer versus a WebGL 2 or reduced-motion context
- **THEN** the WebGPU path builds valid TSL compute/render nodes and disposes cleanly, while WebGL 2 and reduced-motion contexts stay safely inert without breaking existing CPU particles

### Requirement: BatchedMesh Collapse for Shared-Material Kit Props
`createProps` SHALL pack all shared-material kit prop species into a single `THREE.BatchedMesh` while preserving per-instance frustum/shadow culling, `hide()`, `breakByTag()`, and per-kind GLB override meshes.

#### Scenario: Shared-material kit props collapse into one BatchedMesh draw call with working culling and breaking
- **WHEN** a level contains multiple kit prop kinds sharing `kitMat`
- **THEN** all non-overridden kit prop kinds render through one `THREE.BatchedMesh`, `cull()` updates per-instance visibility accurately, and `hide()`/`breakByTag()` remove broken props cleanly

### Requirement: Silent First-Boot GPU Auto-Calibration
The boot sequence SHALL silently calibrate the default graphics tier on first launch (when no stored settings, URL `?quality=` override, review mode, or `?test=1` flag are active) using backend, hardware hints, and a brief render timing probe.

#### Scenario: First-boot GPU auto-calibration selects appropriate tier and respects overrides
- **WHEN** `selectCalibratedTier` and `runGpuAutoCalibration` evaluate low-end WebGL 2, mid integrated, and fast WebGPU profiles
- **THEN** they select the appropriate quality tier without exceeding the intro loader window, skip calibration when `?test=1` or stored settings exist, and never throw on probe failure

### Requirement: Runtime KTX2 Surface Texture Streaming with WebP Fallback
`loadSurface` SHALL prefer `.ktx2` PBR surface textures when `KTX2Loader` is active outside `?test=1`, and fall back seamlessly to `.webp` on error, in Node, or under `?test=1`.

#### Scenario: KTX2 surface textures exist on disk and loadSurface prefers KTX2 with safe WebP fallback
- **WHEN** `loadSurface` loads a PBR surface set with KTX2 enabled versus disabled or failing
- **THEN** valid `.ktx2` files exist alongside `.webp` in `public/assets/textures/`, `loadSurface` requests `.ktx2` when KTX2 is active outside `?test=1`, and falls back to `.webp` without errors otherwise
