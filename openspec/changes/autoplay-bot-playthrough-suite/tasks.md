# Tasks: Autonomous Playthrough Bot & Debug Auto-Play

- [ ] 1.1 Implement pure `src/sim/ai/autoplayBot.ts` (frontier exploration, combat/kite/dodge, drop pickup, stall backtracking, exit extraction)
- [ ] 1.2 Wire Debug Window `AUTO-PLAY` toggle & telemetry readout in `src/game/hud/debug/` and `src/game/game.ts` (depends: 1.1)
- [ ] 1.3 Add deterministic headless playthrough tests in `tests/unit/playthrough/autoplayZone.test.ts` covering Zone 0 and Sector 1 clearance (depends: 1.1)
- [ ] 1.4 Run `npm run typecheck`, `npm run architecture:check`, `npx biome check src/`, and `vitest` (depends: 1.2, 1.3)
