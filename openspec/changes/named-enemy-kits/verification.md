# Verification Traceability: named-enemy-kits

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Each named enemy shows its kit | `tests/browser/enemyKits.browser.test.ts` | Collex-i2w9 | PASSED 2026-12-22 (browser run) |
| Sector II archetype decides | `tests/browser/enemyKits.browser.test.ts` | Collex-i2w9 | PASSED 2026-12-22 (browser run) |
| Kits come and go with the zone | `tests/browser/enemyKits.browser.test.ts` | Collex-i2w9 | PASSED 2026-12-22 (browser run) |
| Kit file missing | `tests/browser/enemyKits.browser.test.ts` | Collex-i2w9 | PASSED 2026-12-22 (browser run) |
| Frozen and dead flyers | `tests/browser/enemyKits.browser.test.ts` | Collex-i2w9 | PASSED 2026-12-22 (browser run) |
| Crowd builds no figure | `tests/browser/enemyKits.browser.test.ts` | Collex-i2w9 | PASSED 2026-12-22 (browser run) |
| Crowd within the draw budget | `tests/e2e/crowd-performance.spec.ts` | Collex-i2w9 | PASSED 2026-12-22 (e2e run) |

The owner approved clear plates for II, III and V and metal plates for IV on 22 December 2026. All 15 rebuilt GLBs passed validation and the one-material file check. The Chromium kit tests check that all kits in each zone use at most two materials together. The Foundry load check in `tests/browser/lateModels.browser.test.ts` includes the shared hound clip file and all four kits.

## Integrated verification

On 22 December 2026 the owner approved the visuals, sound and existing dialogue. The integrated asset changes on 5fc7eba8 passed `npm run verify` with 4,164 unit tests, 601 Chromium checks, 75 Playwright checks and 173 OpenSpec validations. One unit test was skipped and one marked todo. No new traceability regressions appeared. On 2dc7f098, type checking, lint, build and an additional 195 unit, 314 Chromium and 14 Playwright checks passed. Browser evidence uses the WebGL 2 fallback. See Collex-3xxq for the review galleries and performance results.
