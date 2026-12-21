# Proposal: Sim Internal Decoupling, Monolith Split (`flow.ts`) & Barrel Discipline

## Why

While top-level layer boundaries (`game -> engine -> shared`, `game -> sim -> shared`) have 0 violations, `scripts/arch-report.mjs` identifies three remaining structural debts:
1. **11-folder `sim/*` internal SCC (`Collex-1mh`):** 10 root `src/sim/*.ts` files both import from and are imported by `src/sim/*` subfolders.
2. **298 deep imports bypassing `index.ts` barrels (`Collex-ryi`):** 218 of them bypass `src/sim/items/index.ts` (`types.ts`) and `src/sim/level/index.ts` (`schema.ts`).
3. **Oversized monolith `src/sim/systems/flow.ts` (3,281 lines):** Combines hub transitions, zone deployment, boss triggers, and progression checkpoints in a single file.

## What Changes

1. Extract pure leaf schemas/types (`src/sim/core/` or `src/shared/`) so `sim/items/types.ts`, `sim/level/schema.ts`, and core trait definitions sit below `sim/systems` with zero upward imports.
2. Split `src/sim/systems/flow.ts` (`3,281 L`) into cohesive modules (`flowHub.ts`, `flowZone.ts`, `flowBoss.ts`, `flowState.ts`) with `flow.ts` as a thin facade (< 400 lines).
3. Migrate the top 218 barrel bypasses (`sim/items/types.ts` and `sim/level/schema.ts`) to import through `src/sim/items` and `src/sim/level` barrels.
