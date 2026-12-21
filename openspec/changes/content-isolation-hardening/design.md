# Design: Content Isolation Hardening

- `SectorModule` gains optional lifecycle hooks (`onZoneEnter`, `serializeTransientState`, `restoreTransientState`) consumed generically by `src/sim/save.ts` and `src/game/game.ts`.
- `.dependency-cruiser.cjs` adds `systems/act[0-9]` to both `severity: 'error'` isolation rules so `npm run architecture:check` blocks any direct `act2*`..`act5*` import from core sim/game files.
- Unit tests in `tests/unit/content/sectorRegistry.test.ts` verify transient state hooks round-trip generically without core edits.
