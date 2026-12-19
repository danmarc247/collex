# Design: Environmental Traps and Destructibles

## Architecture & Systems

- **Simulation (`src/sim/systems/hazards.ts` & `src/sim/systems/destructibles.ts`)**: Pure deterministic fixed-step (`1/60 s`) hazard and cover logic. Manages trigger states, HP depletion, chain reactions, and event emission.
- **View (`src/game/view/hazards/` & `src/game/view/destructibles/`)**: Renders slag canisters, coolant leaks, steam valves, arc beacons, and fragmenting cover crates using `three/webgpu` and `three/tsl`.
- **Skills**: Uses `game-systems`, `threejs-webgpu-tsl`, and `superpowers`.

## Compliance
- Adheres strictly to AGENTS.md constraints (no DOM/three imports in `src/sim`, WebGL 2 fallback).
