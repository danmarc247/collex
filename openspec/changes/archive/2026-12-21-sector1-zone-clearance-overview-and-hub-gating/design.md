# Design: Sector 1 Zone Clearance Overview and Hub Gating

## Architecture
- **Sim Logic (`src/sim/systems/sectorProgress.ts`)**: Pure functions operating on ECS/Sim state without Three.js or DOM dependencies.
- **Persistence (`src/sim/save.ts`)**: Zod schema updates with backward compatibility defaults for `SectorProgressSchema`.
- **UI (`src/game/hud/SectorOverviewHUD.ts`)**: HTML/CSS Swiss-brutalist panel displaying the checklist and lock status.

## Components & Data Flow
1. `SectorProgressSystem` evaluates zone clearance and updates state.
2. `getSector1Overview(state)` aggregates progress metrics.
3. `canTravelToHub(state, hubId)` checks prerequisites for hub transitions.
