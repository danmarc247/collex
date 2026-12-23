# Verification for death-recap

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Mixed damage | `tests/unit/sim/damageHistory.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Mixed damage: a melee hit, a hazard and burn give one entry of each kind |
| Old damage drops out | `tests/unit/sim/damageHistory.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Old damage drops out after 601 steps |
| Same result | `tests/unit/sim/damageHistory.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Same result: reading the history in every step changes nothing |
| Killed by an elite | `tests/unit/sim/damageHistory.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Killed by an ailment | `tests/unit/sim/damageHistory.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Cleared on respawn | `tests/unit/sim/damageHistory.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Recap visible | `tests/browser/deathRecap.browser.test.ts` | Collex-dnpj.6 | PASS (2026-12-23) — 84 damage and 40 % above the run counters. The dialog describes all three rows and the hint. Axe reported zero violations at both sizes. |
| Single source | `tests/browser/deathRecap.browser.test.ts` | Collex-dnpj.6 | PASS (2026-12-23) — A single damage source produced exactly one row. |
| Hints are true | `tests/unit/game/deathHint.test.ts` | Collex-dnpj.6 | PASS (2026-12-22, rev e5d0a6b0) — `vitest run tests/unit/game/deathHint.test.ts` |
| Way on in a small window | `tests/browser/deathRecap.browser.test.ts` | Collex-dnpj.6 | PASS (2026-12-22, rev e5d0a6b0) — `vitest run -c vitest.browser.config.ts tests/browser/deathRecap.browser.test.ts` |
| Best depth | `tests/browser/deathRecap.browser.test.ts` | Collex-dnpj.6 | PASS (2026-12-22, rev e5d0a6b0) — `vitest run -c vitest.browser.config.ts tests/browser/deathRecap.browser.test.ts` |
| Die and redeploy | `tests/e2e/death-recap.spec.ts` | Collex-dnpj.6 | PASS (2026-12-22, rev e5d0a6b0) — `playwright test tests/e2e/death-recap.spec.ts` |

## Merged game checks on 23 December 2026

At `3fd078ed` with expanded keyboard and accessibility assertions,
`npm test -- damageHistory deathHint deathRecap` passed 23 tests and
`npm run test:browser -- deathRecap` passed 10 Chromium cases. Pressing Enter
after scrolling and returning focus to Redeploy emitted exactly one respawn.
The burn death and redeployment Playwright case passed in the full run at
`bf904bfb`.

The HUD fixture shows the same three damage sources at
[1280 × 720](../../../../docs/engineering/media/death-1280.png) and
[640 × 360](../../../../docs/engineering/media/death-640.png).
At the smaller size the run counters scroll into view while Redeploy stays in place.

## Finale attribution · 23 December 2026

At `e56e7603`, the seed 11 shotgun campaign logged 11 Sovereign specials
as melee. Two live regressions reproduced this at 74% and 39% boss
health. `tests/unit/sim/finaleRuntime.test.ts` now verifies the boss ID,
rank and attack kind for both cases. `tests/unit/game/deathRecap.test.ts`
checks the fatal sentence, breakdown and dodge hint for each attack.
All 64 focused unit checks and 10 Chromium recap checks passed. Collex-9eri
changes attribution only. The existing owner review remains separate.

## Regression check on 23 December 2026

At `5bc1fef2`, the combined run passed 556 unit tests in 47 files and 284 Chromium tests in 19 files. This change contributed the following checks.

- `tests/browser/deathRecap.browser.test.ts`
- `tests/unit/game/deathHint.test.ts`
- `tests/unit/game/deathRecap.test.ts`
- `tests/unit/sim/damageHistory.test.ts`
- `tests/unit/sim/finaleRuntime.test.ts`

## Full verification

On 23 December 2026, `npm run verify` passed on an isolated copy of `baa735af` with the Cryo Vent test fixture from `db41f658`. The Outpost-04 transition test also captured screenshots at 1440 × 900 after its two-zone check. The run passed 5,313 unit tests, 1,010 Chromium tests, the production build, all 105 Playwright cases and all 177 OpenSpec validations. Five unit tests and ten browser tests were skipped. One unit test was marked todo.
