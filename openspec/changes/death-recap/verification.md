# Verification Traceability: death-recap

The look and the words of the death screen are not approved by these tests; that is up to the owner.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Mixed damage | `tests/unit/sim/damageHistory.test.ts` | Collex-dnpj.4 | PASS (2026-12-22, rev e5d0a6b0) — `vitest run tests/unit/sim/damageHistory.test.ts` |
| Old damage drops out | `tests/unit/sim/damageHistory.test.ts` | Collex-dnpj.4 | PASS (2026-12-22, rev e5d0a6b0) — `vitest run tests/unit/sim/damageHistory.test.ts` |
| Same result | `tests/unit/sim/damageHistory.test.ts` | Collex-dnpj.4 | PASS (2026-12-22, rev e5d0a6b0) — `vitest run tests/unit/sim/damageHistory.test.ts` |
| Killed by an elite | `tests/unit/sim/damageHistory.test.ts` | Collex-dnpj.5 | PASS (2026-12-22, rev e5d0a6b0) — `vitest run tests/unit/sim/damageHistory.test.ts` |
| Killed by an ailment | `tests/unit/sim/damageHistory.test.ts` | Collex-dnpj.5 | PASS (2026-12-22, rev e5d0a6b0) — `vitest run tests/unit/sim/damageHistory.test.ts` |
| Cleared on respawn | `tests/unit/sim/damageHistory.test.ts` | Collex-dnpj.5 | PASS (2026-12-22, rev e5d0a6b0) — `vitest run tests/unit/sim/damageHistory.test.ts` |
| Recap visible | `tests/browser/deathRecap.browser.test.ts` | Collex-dnpj.6 | PASS (2026-12-22, rev e5d0a6b0) — `vitest run -c vitest.browser.config.ts tests/browser/deathRecap.browser.test.ts` |
| Single source | `tests/browser/deathRecap.browser.test.ts` | Collex-dnpj.6 | PASS (2026-12-22, rev e5d0a6b0) — `vitest run -c vitest.browser.config.ts tests/browser/deathRecap.browser.test.ts` |
| Hints are true | `tests/unit/game/deathHint.test.ts` | Collex-dnpj.6 | PASS (2026-12-22, rev e5d0a6b0) — `vitest run tests/unit/game/deathHint.test.ts` |
| Way on in a small window | `tests/browser/deathRecap.browser.test.ts` | Collex-dnpj.6 | PASS (2026-12-22, rev e5d0a6b0) — `vitest run -c vitest.browser.config.ts tests/browser/deathRecap.browser.test.ts` |
| Best depth | `tests/browser/deathRecap.browser.test.ts` | Collex-dnpj.6 | PASS (2026-12-22, rev e5d0a6b0) — `vitest run -c vitest.browser.config.ts tests/browser/deathRecap.browser.test.ts` |
| Die and redeploy | `tests/e2e/death-recap.spec.ts` | Collex-dnpj.6 | PASS (2026-12-22, rev e5d0a6b0) — `playwright test tests/e2e/death-recap.spec.ts` |
