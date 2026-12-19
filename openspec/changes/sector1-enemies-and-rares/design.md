# Design: Sector 01 Enemy Roster and Affixes

## Applicable Skills
- `threejs-webgpu-tsl`: Renderer and TSL materials for enemy silhouettes, rims, and elite glow effects.
- `game-systems`: ECS traits, systems, fixed-step deterministic loop, and AI behaviors.
- `test-strategy`: Scenario-to-test traceability and deterministic simulation unit tests.

## Architecture & Data Flow
1. **Simulation (`src/sim/enemies/`, `src/sim/ai/`)**:
   - `src/sim/enemies/roster.ts`: Pure data registry for `ENEMY_ROSTER` and `AFFIX_DEFS`.
   - `src/sim/enemies/enemySystem.ts`: Fixed-step simulation system handling movement, squad aggro propagation, attack windups, elite affix pulses, and deterministic state transitions.
   - `src/sim/ecs/traits.ts`: Enemy and affix component schemas.
2. **Engine & View (`src/game/view/actors/`, `src/engine/`)**:
   - `src/game/view/actors/enemyView.ts`: Instantiates Three.js WebGPU meshes with distinct silhouettes, TSL rim lighting for elites, and icon indicators based on ECS snapshot data.
3. **Determinism**:
   - Zero wall-clock time (`Date.now()`, `performance.now()`) or `Math.random()` in `src/sim`. Seeded PRNG used exclusively for spawn variations.

## AGENTS.md Reference
- Follows all rules in [AGENTS.md](file:///Users/daniel/Documents/Collex/AGENTS.md), including pure simulation logic in `src/sim`, WebGPU/TSL rendering constraints, and strict test coverage.
