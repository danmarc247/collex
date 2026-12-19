# Design: Installment II Enemies & Bosses

## Architecture & Systems
- **Simulation (`src/sim/enemies/`, `src/sim/bosses/`, `src/sim/affixes/`)**:
  - ECS components and deterministic fixed-step AI behavior trees/state machines for enemies and bosses.
  - Pure logic in `src/sim`, strictly importing no Three.js or DOM APIs.
- **View (`src/engine/`, `src/game/`)**:
  - Renders enemy meshes, boss animations, and affix visual indicators using TSL materials and WebGPU renderer (with WebGL 2 fallback).
- **Skills Used**:
  - `game-systems`, `threejs-webgpu-tsl`, `test-strategy`, `verify-game`.
