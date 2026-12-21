# Design: Fix OPA Exec Timeout Hang, Shared GPU Cache Leaks & Rulebook Health Mismatch

- **OPA Timeout Guard:** Pass `timeout: 15_000` (configurable via env/option) to `execFileSync(opaBin, ...)` in `scripts/impact-plan.ts`, `scripts/evidence-reconcile.ts`, and `scripts/prediction-observatory.ts` so a stuck child process is killed deterministically and Vitest can never hang.
- **GPU Cache Disposal:** Call `disposeSharedWeaponCache()` and `disposeSharedHubNpcCache()` inside `Actors.dispose()` (`src/game/view/actors/index.ts`), verified by existing `tests/browser/actors.browser.test.ts` memory-baseline checks.
- **Rulebook Health Retention:** Ensure current health scales cleanly when max health rises from retention, matching `tests/unit/rulebook/damage-model.test.ts:323`.
