# sim-architecture-decoupling-and-monolith-split Specification

## Purpose

TBD - created by archiving change sim-architecture-decoupling-and-monolith-split. Update Purpose after archive.

## Requirements

### Requirement: Split flow.ts monolith into cohesive domain modules
`src/sim/systems/flow.ts` SHALL be decomposed into focused submodules (`flowHub.ts`, `flowZone.ts`, `flowBoss.ts`, `flowState.ts`) with `flow.ts` under 500 lines preserving all existing exports.

#### Scenario: Flow split preserves all simulation and E2E behavior
- **WHEN** `flow.ts` is split into domain submodules
- **THEN** `npm run typecheck`, `npm run architecture:check`, and `tests/unit/sim/` pass with 0 regressions and `flow.ts` is under 500 lines

### Requirement: Eliminate top barrel bypasses on sim/items and sim/level
Cross-folder imports of `src/sim/items/types.ts` and `src/sim/level/schema.ts` SHALL route through `src/sim/items/index.ts` and `src/sim/level/index.ts`.

#### Scenario: Deep import count drops by at least 70 percent
- **WHEN** `node scripts/arch-report.mjs` runs after barrel migration
- **THEN** deep imports bypassing `src/sim/items/index.ts` and `src/sim/level/index.ts` drop to 0
