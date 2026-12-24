# Proposal: Hub Sector 1 Reactive Progression and World State

Make Outpost-04 (`projection_sanctuary`) visibly and structurally react to K-04's Sector 01 progression and narrative milestones.

## Out of Scope
- Props that change with deaths, runs and `know()` (withdrawn on 2026-12-23, Collex-vgu4).
- Multiplayer synchronization of hub evolution (single-player offline/browser focus per `GAME.md`).
- Adding new external 3D asset sources or packages (uses existing Three.js TSL materials, procedural geometry, and ECS state).
- Changes to Sector 2 or beyond.

## Packages / Asset Sources
- None added. Uses existing engine modules, `three/tsl`, `koota`, and local persistence (`save.ts`).

## AGENTS.md rule exceptions
- None. Fully adheres to deterministic fixed-step simulation, `src/sim` purity, and strict WebGPU renderer constraints.
