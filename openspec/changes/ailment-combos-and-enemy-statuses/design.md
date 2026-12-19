# Design: Enemy Ailments and Cross-Elemental Combos

## Architecture & Systems
- **Simulation (`src/sim/`)**:
  - Add enemy ailment components and deterministic combo check routines to `src/sim/systems/`.
  - Maintain absolute determinism: all buildup calculations, decay ticks, and combo trigger checks operate entirely on fixed time steps (`1/60 s`) and seeded RNG / deterministic state.
- **Renderer (`src/engine/` & `src/game/`)**:
  - Implement TSL shader materials and particle bursts for Overload, Slag, and Shatter detonations.
  - Support fallback rendering via `?forceWebGL=1`.

## Skills Applied
- `game-systems`
- `threejs-webgpu-tsl`
- `test-strategy`
