## Why

Cave masks need six hex neighbours. The owner removed Labyrinthos on 20 December 2026.

## What Changes

Use rot-js for deterministic chamber masks, field of view and paths. Preserve the global RNG state and use deep imports to keep DOM dependencies out of simulation.

## Capabilities

### New Capabilities
- Extend the shared `labyrinth-interiors` capability with independent requirements for the rot engine, mask shape, coordinates, visibility and paths.

## Impact

- Package: `rot-js@2.2.1` (BSD-3-Clause), pinned exactly.
- Code: `src/sim/level/rotAdapter.ts` (new), `labyrinth.ts`, `tuning.ts` (`LABYRINTH`), `src/engine/libraryRegistry.ts`, debug library lab sample.
- Golden level hashes change only for sectors that roll cave interiors.
- Tests: `tests/unit/level/rotCaves.test.ts` (new), `tests/unit/level/labyrinth.test.ts`.
