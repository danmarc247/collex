# Design: Sector 01 Capstone Boss Encounter (`sector1-boss-encounter`)

## Applicable Skills
- `superpowers` (TDD, systematic debugging, verification before completion)
- `threejs-webgpu-tsl` (boss shaders, telegraph line materials, TSL animations)
- `game-systems` (ECS traits, fixed-step deterministic loop, boss state store)
- `ui-input-accessibility` (boss health bar HUD, name banner, screen shake feedback)

## Architecture & File Changes

### Simulation (`src/sim/`)
- `src/sim/ai/bossChoreography.ts`: Pure state machine for boss phases (Phase 1 slam/sweep, Phase 2 hazard zones, Phase 3 enraged add spawns) and stagger calculation. Deterministic per seed, no wall-clock time or DOM access.
- `src/sim/systems/enemies.ts`: Updates enemy system to handle boss entity traits, gate lock-in collision boundaries, hazard zone ticks, and reward disbursement (`tier3GearDropped`, currency payout, sector clearance flag).

### Engine & View (`src/game/` & `src/engine/`)
- `src/game/view/actors/bossModels.ts`: Constructs the `VULC-9 SLAG CONSTRUCT` 3D boss model using Three.js WebGPU nodes and TSL materials (no raw GLSL, no `ShaderMaterial`).
- `src/game/view/fx/bossTelegraphs.ts`: Implements visual warning indicators (projected ground sweep lines, hazard zone glowing grids) using TSL and instanced meshes.
- `src/game/hud/bossHud.ts`: HTML/CSS HUD component rendering the boss name banner ("VULC-9 SLAG CONSTRUCT"), segmented HP bar, phase indicators, and stagger meter.

## AGENTS.md Compliance
- Renderer code imports only from `three/webgpu`, `three/tsl`, and `three/addons/*`.
- Simulation code imports neither `three` nor the DOM and is fully deterministic.
- Zero new packages added; leverages existing `koota`, `zod`, and Three.js r187 stack.
