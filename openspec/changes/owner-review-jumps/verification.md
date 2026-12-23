# Review jumps

| Scenario | Test | Bead | Result |
| --- | --- | --- | --- |
| Start a check | `tests/unit/game/reviewJumps.test.ts`, `tests/browser/reviewJumps.browser.test.ts` | Collex-jnfz.1 | PASS 2026-12-23 at 206f6350 · deterministic seed, level, scene, weapon, enemies on the Foundry floor, jump links and exit |
| Protect progress |  `tests/unit/game/reviewJumps.test.ts` | Collex-jnfz.2 | PASS 2026-12-23 at 206f6350. No reads or writes through browser storage adapters in the unit fixture. |
| Respect debug access | `tests/unit/game/reviewJumps.test.ts` | Collex-jnfz.1 | PASS 2026-12-23 at 206f6350 · default, test and unknown cases |
| Production build | `tests/unit/hud/overlayRouting.test.ts` and `tests/browser/debugView.browser.test.ts` | Collex-jnfz.3 | PASS 2026-12-23 at 206f6350. No flag needed outside automated test mode. |
| Toggle with Tab | `tests/unit/hud/overlayRouting.test.ts` and `tests/browser/debugView.browser.test.ts` | Collex-jnfz.3 | PASS 2026-12-23 at 206f6350. No flag needed outside automated test mode. |
| Test mode | `tests/unit/hud/overlayRouting.test.ts` and `tests/browser/debugView.browser.test.ts` | Collex-jnfz.3 | PASS 2026-12-23 at 206f6350. No flag needed outside automated test mode. |
| Escape closes first | `tests/unit/hud/overlayRouting.test.ts` and `tests/browser/debugView.browser.test.ts` | Collex-jnfz.3 | PASS 2026-12-23 at 206f6350. No flag needed outside automated test mode. |

The production browser run of `tests/e2e/review-jumps.spec.ts` is still in progress.
