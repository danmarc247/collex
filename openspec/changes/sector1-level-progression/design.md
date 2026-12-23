# Design: Sector 01 Level Progression (`tenement` / `corroded_noir`)

## Applicable Skills
- `game-systems`: ECS traits, deterministic fixed-step loop (`1/60 s`), seed-based procedural wing generation.
- `threejs-webgpu-tsl`: TSL materials, WebGPURenderer with WebGL 2 fallback (`?forceWebGL=1`), corrosion and coolant shader effects.
- `ink-story`: Sector I narrative state progression tied to intercom call-boxes and boss extraction.
- `ui-input-accessibility`: HUD scrip counter, extraction prompt overlays, and accessibility hooks.

## Affected Components & Code Paths
- **Simulation (`src/sim/level/`)**:
  - `src/sim/level/sector01Generator.ts`: Deterministic 5-stage wing layout generator (`Entry Airlock` to `Boss Vault`).
  - `src/sim/level/hazards.ts`: Coolant pool acid buildup and destructible cover entities.
  - `src/sim/npc/fieldEncounters.ts`: Sump-pump mechanic encounter and intercom call-box triggers.
  - `src/sim/loop/hubLoop.ts`: Outpost-04 deployment gate, extraction logic, and death scrip penalty.
- **Engine & Renderer (`src/engine/`)**:
  - `src/engine/renderer/`: TSL shaders for corroded noir aesthetic, wet asphalt reflections, and coolant pools.
- **Game Views (`src/game/view/level/`)**:
  - `src/game/view/level/Sector01Scene.ts`: Visual sync for Sector 01 wings, destructible cover meshes, and lighting.
- **Story (`story/act1.ink`)**:
  - Narrative branching nodes for Sector 01 intercom logs and hub vendor restock triggers.

## AGENTS.md Adherence
- No new packages added.
- Pure simulation logic in `src/sim/` devoid of Three.js or DOM references.
- Test hooks (`window.__game`) updated for automated E2E and browser test suites.
