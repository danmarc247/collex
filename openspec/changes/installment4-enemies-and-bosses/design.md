# Design: Installment IV Enemies and Bosses

## Architecture & Systems
- **Simulation (`src/sim`)**:
  - `src/sim/systems/enemySystem.ts`: Handles AI behaviors, targeting, patrolling, and attack loops for drafting drones, cryo-wardens, vellum phantoms, and monochrome auditors.
  - `src/sim/systems/affixSystem.ts`: Manages elite affix packs (refracted, volatile, reinforced, silencing) and modifier calculations.
  - `src/sim/systems/bossSystem.ts`: Controls multi-phase boss state machines, health threshold triggers, and arena hazard generation.
- **Engine & Renderer (`src/engine` / `src/game`)**:
  - Syncs ECS enemy states, visual telegraphs, shield effects, and boss health bars to Three.js TSL materials and HUD stores.

## Applicable Skills
- `game-systems`
- `threejs-webgpu-tsl`
- `verification-before-completion`
