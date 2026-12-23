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
| Default tab | `tests/browser/debugView.browser.test.ts` | Collex-jnfz.2 | PASS 2026-12-23 at be9c3b12. Sandbox opens first and reports bound and unbound commands. |
| Log after command | `tests/browser/debugView.browser.test.ts` | Collex-jnfz.2 | PASS 2026-12-23 at be9c3b12. Sandbox opens first and reports bound and unbound commands. |
| No game binding | `tests/browser/debugView.browser.test.ts` | Collex-jnfz.2 | PASS 2026-12-23 at be9c3b12. Sandbox opens first and reports bound and unbound commands. |

On 23 December 2026 at `206f6350`, `tests/e2e/review-jumps.spec.ts` passed in the production WebGL 2 build. The Kroll preset opened dialogue and left the page without touching local storage, session storage or IndexedDB even with saving requested. The unit fixture at `be9c3b12` checks all 17 temporary starts. The browser fixture checks the visible panel and keyboard navigation at 640×360 and 1280×720.
