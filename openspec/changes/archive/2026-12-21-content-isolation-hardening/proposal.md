# Proposal: Content Isolation Hardening (Zero Act/Sector Leaks in Core)

## Why

The initial content plugin registry (`src/sim/content/`) decoupled `sector1..3Progress` and `hub_*` from core `src/sim/` and `src/game/`, but two subtle leaks remain on `HEAD`:
1. `src/sim/save.ts` directly imports `src/sim/systems/act2FoundryHazards.ts` (bypassing `.dependency-cruiser.cjs`'s `sector[0-9]` regex because the filename uses `act2*`).
2. `src/game/game.ts` still contains an explicit `if (zoneMod?.sectorId === 'sector2')` branch instead of delegating zone-entry hooks and HUD snapshots through `SectorModule`.

## What Changes

1. **Extend `SectorModule` Lifecycle Hooks (`src/sim/content/contracts.ts`):** Add optional `onZoneEnter?(sim, zoneId)`, `serializeTransientState?(sim)`, and `restoreTransientState?(sim, raw)` hooks so sector-specific hazard/subsystem state is owned entirely inside its sector adapter (`sector2Adapter.ts`, etc.).
2. **Eliminate Remaining Core Leaks (`src/sim/save.ts`, `src/game/game.ts`):** Route `act2FoundryHazards` persistence through `sector2Adapter` and remove the hardcoded `sectorId === 'sector2'` branch in `src/game/game.ts`.
3. **Tighten `.dependency-cruiser.cjs`:** Expand `core-sim-no-direct-sector-hub-zone-imports` and `core-game-no-direct-sector-imports` to also forbid `^src/sim/systems/act[0-9]` so no future Act/Sector subsystem can leak back into core.
