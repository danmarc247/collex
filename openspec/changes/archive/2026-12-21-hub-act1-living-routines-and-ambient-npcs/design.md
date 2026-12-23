# Design: Hub Sector 1 Living Routines and Ambient NPCs

## Architecture & Simulation Integration
- **Pure Simulation (`src/sim/systems/HubLivingNpcSystem.ts`)**:
  - Deterministic state machine using `@yantra-core/sutra` behavior trees combined with `yuka` waypoint path graphs for Outpost-04 (`projection_sanctuary`).
  - Simulation steps are strictly deterministic per seed and input list in fixed 1/60s ticks, importing neither `three` nor the DOM.
- **Renderer & Object Sync (`src/engine/` or `src/game/`)**:
  - Maps ECS NPC entity positions and orientations to `Object3D` instances in Outpost-04 without modifying game state during rendering.
  - Proximity checks (3.5 m radius to protagonist K-04) trigger pause/facing orientation updates in simulation state.
- **Diegetic Barks & Text (`WorldTextLayer`)**:
  - Proximity triggers evaluate `tracery-grammar` combined with Ink story hooks to emit ambient dialogue barks.
  - Rendered via `WorldTextLayer` with cooldown gates and strict tone enforcement (`kband == 0` hard sci-fi terminology, deadpan shifts at higher `know()`).

## Data & Determinism
- Waypoint graphs and NPC schedule definitions are loaded from static JSON/TypeScript data structures inside `src/sim/data/` or generated procedurally from seed.
- No `Math.random()`, `Date.now()`, or frame deltas in simulation code.
