# Tasks: Autoplay Bot Chunk Split & Multi-Sector Playthrough

- [x] 1.1 Extract `src/game/hud/debug/autoplayBridge.ts` and update `src/game/game.ts`, `src/game/hud/debugAtlas.ts`, and `src/game/hud/debug/autoplayTab.ts` so `npm run build` has zero `[INEFFECTIVE_DYNAMIC_IMPORT]` warnings
- [x] 1.2 Add deterministic floor-hazard avoidance and boss-telegraph dodge heuristics to `src/sim/ai/autoplayBot.ts`
- [x] 1.3 Add deterministic Sector 2 Foundry playthrough test to `tests/unit/playthrough/autoplayZone.test.ts` and verify `npm run typecheck`, `npm run architecture:check`, `npx biome check src/`, and `npm run build` (depends: 1.1, 1.2)
