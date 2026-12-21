# Verification: sim-architecture-decoupling-and-monolith-split

| Scenario | Verification | Bead | Evidence |
| --- | --- | --- | --- |
| Flow split preserves all simulation and E2E behavior | `tests/unit/sim/sector1CoreLoop.test.ts` | `Collex-2jpx.1` | passed 2026-12-21 (`flow.ts` 3,281 -> 101 lines; `flowState.ts`, `flowZone.ts`, `flowBoss.ts`, `flowHub.ts`; `typecheck`, `architecture:check`, `biome`, and 21 unit tests pass) |
| Deep import count drops by at least 70 percent | `tests/unit/architecture/boundaries.test.ts` | `Collex-2jpx.2`, `Collex-2jpx.3` | passed 2026-12-21 (`sim/items/types` 84 -> 0, `sim/level/schema` 78 -> 0; total `sim/items`+`sim/level` deep imports 218 -> 23, -89.4%; `depcruise` 0 errors, 0 warnings) |
