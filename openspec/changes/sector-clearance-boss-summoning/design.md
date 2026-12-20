# Design: Sector Clearance and Boss Summoning

## Architecture & Data Flow
- **Simulation State (`src/sim/systems/sectorClearance.ts`)**: Tracks `initialHostiles`, `defeatedHostiles`, `remainingHostiles`, `clearancePct`, `bossSummonTelegraph` timer (120 steps), and gate lock status. Runs deterministically at 1/60 s without wall-clock dependency or `Math.random()`.
- **Boss Spawn Logic**: Evaluates walkable grid tiles to find one `>= 8 m` from player/K-04 origin, falling back to the farthest walkable tile if space is restricted.
- **HUD & Rendering (`src/game/hud/bossHud.ts`)**: Renders a Swiss-brutalist `>= 12px` clearance progress bar and transitions to Boss HP/Stagger banner when the boss spawns.
- **Extraction Gate**: Managed via simulation ECS traits; locked until local boss defeat signal is emitted.

## Decisions & Trade-offs
- Deterministic simulation steps guarantee reproducibility across test hooks (`?test=1`).
- No external references or dependencies used, complying fully with `GAME.md` guidelines.
