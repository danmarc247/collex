# Tasks: Sim Internal Decoupling, Monolith Split (`flow.ts`) & Barrel Discipline

- [x] 1.1 Split `src/sim/systems/flow.ts` (3,281 lines) into `flowHub.ts`, `flowZone.ts`, `flowBoss.ts`, and `flowState.ts` with `flow.ts` facade < 500 lines
- [x] 1.2 Ensure `src/sim/items/index.ts` and `src/sim/level/index.ts` re-export all public types/schemas and migrate all 218 deep imports across `src/` to use the barrels (depends: 1.1)
- [x] 1.3 Extract pure leaf sim types/traits below `sim/systems` to reduce the `sim/*` folder SCC and verify `npm run architecture:check`, `npm run typecheck`, and `npm test` (depends: 1.2)
