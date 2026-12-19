# Design: Arc Technician Rig Specialization

## Approach
- Implement pure simulation components and systems in `src/sim/systems/arcTechnician.ts` and `src/sim/traits/arcTechnician.ts` adhering to fixed-step determinism.
- Baton and floodlight chain-lightning implemented via spatial queries in `src/sim` without touching DOM or Three.js.
- Renderer bindings in `src/engine/` and `src/game/` to visualize static debt glow and chain-lightning arcs using TSL.

## Applicable Skills
- `game-systems`, `threejs-webgpu-tsl`, `spec-workflow`.
