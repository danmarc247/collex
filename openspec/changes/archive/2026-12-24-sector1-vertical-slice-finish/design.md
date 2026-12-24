# Design: Sector 01 Vertical Slice Finalization

## Applicable Skills
- `superpowers` (TDD, systematic debugging, verification before completion)
- `verify-game` (Playwright E2E smoke, WebGL 2 fallback checks, golden screenshot validation)
- `performance-budgets` (60 FPS frame time monitoring, shadow map optimization)
- `threejs-webgpu-tsl` (WebGPU renderer setup, TSL materials for player glow and ailments)
- `ui-input-accessibility` (HUD overlays, Escape key dismissal, font sizes `>=12px`)
- `game-audio` (foley footstep audio synthesis without synth blips)

## Cross-Change Dependencies
This change depends on and unifies:
1. `sector1-level-progression`
2. `sector1-weapons-and-gear`
3. `sector1-enemies-and-rares`
4. `sector1-boss-encounter`
5. `player-ailments-and-dynamic-glow`

## Systems Affected
- `src/sim/`: Simulation rules, ailment systems, deterministic step checks.
- `src/engine/`: WebGPURenderer, shadow map configuration, audio foley loaders, TSL glow pipelines.
- `src/game/`: UI overlays, shop transactions, inventory accessibility, conversation typewriter effect.
- `tests/`: Vitest unit and Chromium tests.

## Decisions (24 December 2026)

- "Watertight ceilings" became "pure black outside the floor": rooms are open to the camera from above and have no ceilings.
- Task 1.8 and its requirement (one run from Outpost-04 to the extraction) are removed here. `sector1-polish-vertical-slice-e2e-and-signoff` task 1.1 asks for the same and owns it.
- Task 1.9 (full verify and pictures) is removed. The one shared verify run of the lead and the owner acceptance of 23 December 2026 (looks count as accepted for now, each with a REVIEW jump) cover it; this change does not repeat them.
