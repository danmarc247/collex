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
- `tests/`: Vitest unit tests, Playwright E2E full-run smoke test (`npm run e2e`).

## Verification Scripts
- `npm run typecheck` (`tsc --noEmit`)
- `npm run lint` (`biome check`)
- `npm test` (Vitest unit tests)
- `npm run test:browser` (Browser integration tests)
- `npm run e2e` (Playwright full-run smoke test)
- `npm run verify` (Full validation suite)
