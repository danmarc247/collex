# Proposal: Sector 01 Vertical Slice Finalization

## Scope & Objective
Establish the final acceptance checklist, polish gates, and end-to-end playability bar to declare Sector 01 100% shippable. This change unifies all preceding Sector 01 subsystems (`sector1-enemies-and-rares`, `sector1-boss-encounter`, `sector1-weapons-and-gear`, `sector1-level-progression`, and `player-ailments-and-dynamic-glow`) into a pristine, zero-friction, 60 FPS vertical slice.

## Non-Goals
- No new game systems, ECS traits, or mechanics.
- No new external packages or asset sources.
- No multiplayer, offline shells, or procedural generation outside `GAME.md` scope.

## AGENTS.md Compliance
- Renderer code imports exclusively from `three/webgpu`, `three/tsl`, and `three/addons/*`.
- Deterministic simulation in `src/sim` (fixed 1/60s step, no `Math.random()`, `Date.now()`, or DOM/Three imports).
- WebGL 2 fallback (`?forceWebGL=1`) fully supported.
