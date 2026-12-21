# Proposal: Fix OPA Exec Timeout Hang, Shared GPU Cache Leaks & Rulebook Health Mismatch

## Why

A full codebase & test audit surfaced three concrete bugs:
1. **`npm test` intermittent hang (`scripts/impact-plan.ts:627`):** `execFileSync(opaBin, ['eval', ...])` has no `timeout`, allowing a stalled `.tools/bin/opa` child to freeze Vitest's fork worker indefinitely past `testTimeout` (30s).
2. **Undisposed shared GPU geometry/material caches:** `disposeSharedWeaponCache()` (`src/game/view/actors/weaponMounts.ts:509`, ~50 GPU allocations) and `disposeSharedHubNpcCache()` (`src/game/view/actors/hubNpcView.ts:659`) are never called during production actor/scene teardown (`src/game/view/actors/index.ts`).
3. **Rulebook health-retention `test.fails` mismatch:** `tests/unit/rulebook/damage-model.test.ts:323` (`Health rises with retention: current health also rises to 120`) remains marked `test.fails`.

## What Changes

1. Add bounded `timeout: 15_000` (and clear error diagnostics) to all `execFileSync` OPA invocations across `scripts/impact-plan.ts`, `scripts/evidence-reconcile.ts`, and `scripts/prediction-observatory.ts`.
2. Wire `disposeSharedWeaponCache()` and `disposeSharedHubNpcCache()` into `src/game/view/actors/index.ts` `dispose()` alongside `disposeSharedChassis()` and `disposeSharedProvingDummyCache()`.
3. Fix the retention health-scaling mismatch in `src/sim/` and convert `tests/unit/rulebook/damage-model.test.ts:323` from `test.fails` to a passing `test`.
