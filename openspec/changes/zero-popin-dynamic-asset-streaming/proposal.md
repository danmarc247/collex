# Proposal: Zero-Pop-In Dynamic Asset Streaming, Pre-Compilation & Dithered Reveal

## Why
As Collex expands, loading all assets upfront causes unacceptable startup latency and memory bloat. Dynamic asset streaming is required to load assets on demand as the player progresses, but naive dynamic loading causes visible pop-in, texture flashing, frame drops from synchronous GPU compilation (`compileAsync`/`initTexture` stalls), and depth-sorting artifacts. We need a robust, deterministic, zero-pop-in asset streaming architecture built for `three/webgpu` + `three/tsl` with `?forceWebGL=1` fallback.

## What Changes
- Implement a strict 4-Tier Residency Manifest (`boot`, `critical`, `near`, `far`) with exact byte size tracking for true loaded-bytes progress reporting.
- Add hidden staging meshes and a mandatory `compileAsync` / `initTexture` GPU barrier behind the `orbitalTransitionOverlay` so assets are fully uploaded and compiled before visibility.
- Build a time-slice integration queue (`src/engine/assets/streamQueue.ts`) capped at `4.0 ms` per frame to keep main thread frame times within budget.
- Implement a TSL 4x4 Bayer dithered reveal (`200–300 ms`, `reducedMotion`-safe) for streamed meshes and instanced mesh slots.
- Add predictive prefetching (Floor Clearance `>= 75%` or room exit approach) and a `6 m` hysteresis band (`promote <= 22 m`, `demote >= 28 m`) integrated with `src/engine/assets/memoryBudget.ts`.
- Add an E2E Playwright verification gate verifying zero visible uncompiled assets and worst frame `<= 33 ms`.

## Capabilities Touched
- `zero-pop-in-asset-streaming`

## Impact
- Eliminates visual pop-in and texture flashing during dynamic streaming.
- Prevents GPU jank and frame drops during asset integration.
- Maintains strict WebGPU and WebGL 2 compatibility with deterministic rendering.
