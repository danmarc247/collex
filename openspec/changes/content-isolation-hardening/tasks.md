# Tasks: Content Isolation Hardening

- [x] 1.1 Extend `SectorModule` in `src/sim/content/contracts.ts` with `onZoneEnter`, `serializeTransientState`, and `restoreTransientState` hooks and implement them in `src/sim/content/adapters/sector2Adapter.ts`
- [x] 1.2 Remove direct `act2FoundryHazards` import from `src/sim/save.ts` and hardcoded `sectorId === 'sector2'` branch from `src/game/game.ts`, delegating through `listSectorModules()` / `getSectorModule()` (depends: 1.1)
- [x] 1.3 Tighten `.dependency-cruiser.cjs` isolation rules to also forbid `src/sim/systems/act[0-9]` from core sim/game files and verify `npm run architecture:check` passes with 0 violations (depends: 1.2)
- [x] 1.4 Add unit tests in `tests/unit/content/sectorRegistry.test.ts` covering generic transient state round-trip and verify `npm run typecheck`, `npx biome check src/`, and `vitest` (depends: 1.3)
