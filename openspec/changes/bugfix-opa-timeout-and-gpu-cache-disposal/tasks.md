# Tasks: Fix OPA Exec Timeout Hang, Shared GPU Cache Leaks & Rulebook Health Mismatch

- [ ] 1.1 Add bounded `timeout: 15_000` to OPA `execFileSync` calls in `scripts/impact-plan.ts`, `scripts/evidence-reconcile.ts`, and `scripts/prediction-observatory.ts` with unit test verification
- [ ] 1.2 Wire `disposeSharedWeaponCache()` and `disposeSharedHubNpcCache()` into `src/game/view/actors/index.ts` teardown and verify `tests/browser/actors.browser.test.ts` passes with zero GPU leaks
- [ ] 1.3 Fix health-retention current HP scaling and convert `tests/unit/rulebook/damage-model.test.ts:323` from `test.fails` to passing `test`
