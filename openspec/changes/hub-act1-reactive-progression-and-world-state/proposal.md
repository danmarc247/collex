# Proposal: Hub Sector 1 Reactive Progression and World State

Make Outpost-04 (`projection_sanctuary`) visibly and structurally react to K-04's Sector 01 progression, player deaths, extraction counts, and narrative milestones.

## Out of Scope
- Multiplayer synchronization of hub evolution (single-player offline/browser focus per `GAME.md`).
- Adding new external 3D asset sources or packages (uses existing Three.js TSL materials, procedural geometry, and ECS state).
- Changes to Sector 2 or beyond.

## Packages / Asset Sources
- None added. Uses existing engine modules, `three/tsl`, `koota`, and local persistence (`save.ts`).

## AGENTS.md rule exceptions
- None. Fully adheres to deterministic fixed-step simulation, `src/sim` purity, and strict WebGPU renderer constraints.
