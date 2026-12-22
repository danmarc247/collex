# Verification Traceability: boss-motion-and-edge-light

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Steps match the ground | `tests/unit/actors/bossMotion.test.ts` | Collex-n662 | PASSED 2026-12-22 (unit run) |
| The blow lands with the hit | `tests/unit/actors/bossMotion.test.ts` | Collex-n662 | PASSED 2026-12-22 (unit run) |
| Attacks of its Sector | `tests/unit/actors/bossMotion.test.ts`, `tests/unit/actors/bossFigure.test.ts` | Collex-n662 | PASSED 2026-12-22 (unit run) |
| Phase change | `tests/unit/actors/bossMotion.test.ts`, `tests/unit/actors/bossFigure.test.ts` | Collex-n662 | PASSED 2026-12-22 (unit run) |
| Frozen boss | `tests/unit/actors/bossMotion.test.ts` | Collex-n662 | PASSED 2026-12-22 (unit run) |
| Death | `tests/unit/actors/bossMotion.test.ts` | Collex-n662 | PASSED 2026-12-22 (unit run) |
| Outline in the dark | `tests/browser/bossLook.browser.test.ts` | Collex-n662 | PASSED 2026-12-22 (browser run, red before the change) |
| Body in weak light | `tests/browser/bossLook.browser.test.ts` | Collex-n662 | PASSED 2026-12-22 (browser run, red before the change) |
| Hits | `tests/unit/actors/bossFigure.test.ts`, `tests/browser/bossLook.browser.test.ts` | Collex-n662 | PASSED 2026-12-22 (unit and browser run) |
| Bar over the head | `tests/unit/hud/bossBarHeight.test.ts` | Collex-n662 | PASSED 2026-12-22 (unit run) |
| Immunity cage | `tests/unit/actors/bossFigure.test.ts` | Collex-n662 | PASSED 2026-12-22 (unit run) |
| Zone boss and guard | `tests/unit/hud/bossBarHeight.test.ts` | Collex-n662 | PASSED 2026-12-22 (unit run, red before the change) |
| Width and hit area | `tests/browser/bossLook.browser.test.ts` | Collex-n662 | PASSED 2026-12-22 (browser run, six bosses in both sizes) |

## Integrated verification

On 22 December 2026 the owner approved the visuals, sound and existing dialogue. The integrated asset changes on 5fc7eba8 passed `npm run verify` with 4,164 unit tests, 601 Chromium checks, 75 Playwright checks and 173 OpenSpec validations. One unit test was skipped and one marked todo. No new traceability regressions appeared. On 2dc7f098, type checking, lint, build and an additional 195 unit, 314 Chromium and 14 Playwright checks passed. Browser evidence uses the WebGL 2 fallback. See Collex-3xxq for the review galleries and performance results.
