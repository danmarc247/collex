# Design: Zero-Pop-In Dynamic Asset Streaming, Pre-Compilation & Dithered Reveal

## Architecture Overview

```mermaid
flowchart TD
    Manifest[4-Tier Residency Manifest] --> Prefetch[Predictive Prefetch & Hysteresis]
    Prefetch --> StreamQueue[Time-Sliced Stream Queue <= 4ms]
    StreamQueue --> GPUUpload[compileAsync & initTexture Barrier]
    GPUUpload --> Staging[Hidden Staging & Instanced Slots]
    Staging --> TSLReveal[TSL 4x4 Bayer Dithered Reveal 200-300ms]
    TSLReveal --> Render[Final WebGPU/WebGL2 Scene]
```

## Detailed Component Design

### 1. 4-Tier Residency Manifest (`boot`, `critical`, `near`, `far`)
- Every asset declaration in the manifest specifies its residency tier (`boot`, `critical`, `near`, `far`) and exact byte size (`bytes`).
- Loading progress is computed deterministically as `loadedBytes / totalManifestBytes` with no fake timers or estimation heuristics.

### 2. Hidden Staging + Mandatory `compileAsync` / `initTexture` Barrier
- Newly loaded meshes and textures are instantiated in a hidden state (`visible = false`, out of frustum or hidden layer).
- Before transitioning to visible, the engine invokes `renderer.compileAsync(mesh, camera)` and `renderer.initTexture(texture)` to force complete GPU shader compilation and texture upload behind the `orbitalTransitionOverlay`.

### 3. Time-Sliced `<= 4 ms` Frame Integration Queue (`src/engine/assets/streamQueue.ts`)
- Background fetching and parsing run asynchronously off-the-main-thread (or in sliced micro-tasks).
- Main-thread integration (scene graph attachment, geometry/material setup) is processed in a priority queue capped at `4.0 ms` per animation frame, guaranteeing total frame time stays under `16.6 ms` (`60 FPS`).

### 4. TSL 4×4 Bayer Dithered Reveal (`200–300 ms`)
- Materials for streamed meshes include a TSL screen-space Bayer dither node driven by uniform `uReveal` (`0.0` to `1.0`).
- When `reducedMotion` is enabled, the dither threshold is bypassed or instantly resolved to `1.0` to respect accessibility guidelines.
- Preserves opaque depth sorting and avoids geometric pop-in.

### 5. Predictive Prefetch & Hysteresis LOD/Eviction
- Prefetching triggers when Floor Clearance reaches `>= 75%` or the player approaches room exits (`K-04` logic).
- A `6 m` hysteresis band (`promote <= 22 m`, `demote >= 28 m`) prevents rapid oscillation and boundary flicker.
- Integrates directly with `src/engine/assets/memoryBudget.ts` to evict `far` assets when VRAM/RAM budgets are exceeded.

### 6. Zero-Pop-In E2E Verification Gate
- Playwright E2E tests run with simulated network throttling.
- Asserts `snapshot()` never reports a visible object with pending/uncompiled assets and worst frame duration stays `<= 33 ms`.
