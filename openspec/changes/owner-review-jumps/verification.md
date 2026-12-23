# Review jumps

| Scenario | Test | Bead | Result |
| --- | --- | --- | --- |
| Start a check | `tests/unit/game/reviewJumps.test.ts`, `tests/browser/reviewJumps.browser.test.ts` | Collex-jnfz.1 | PASS · deterministic seed, level, scene, weapon, enemies on the Foundry floor, jump links and exit |
| Protect progress | `tests/unit/game/reviewJumps.test.ts`, `tests/e2e/review-jumps.spec.ts` | Collex-jnfz.2 | Unit guards passed. Live browser check pending. |
| Respect debug access | `tests/unit/game/reviewJumps.test.ts` | Collex-jnfz.1 | PASS · disabled, test and unknown cases |
