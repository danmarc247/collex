# Verification for combat-fairness-limits

On 2026-12-23, `npm test -- tests/unit/sim/combatFairness.test.ts tests/unit/fx/fairnessMarks.test.ts`
passed all 42 tests on e8131746 with the Collex-e6vz pack test. The roster run covered six base
kinds and three Foundry variants, each normal and elite. It does not establish coverage of every
later-sector attack. The damage test injects a hit against an unarmoured player and does not
exercise each zone boss in phase 3. Those two scenarios remain open.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Time to leave | `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | PASS 2026-12-23. Walking away after ten steps avoided the delayed blast. |
| Standing still | `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | PASS 2026-12-23. One direct hit followed the 48-step warning. |
| Roster check | `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | Pending full coverage as described above. |
| Aura visible | `tests/unit/sim/combatFairness.test.ts`, `tests/unit/fx/fairnessMarks.test.ts` | Collex-e6vz | PASS 2026-12-23. The view drew the burn radius published by the simulation. |
| Boss phase 3 | `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | Pending full coverage as described above. |
| Under-levelled | `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | PASS 2026-12-23. A five-level disadvantage allowed damage above 60%. |
| Two slams together | `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | PASS 2026-12-23. The second 20% hit after five steps took no health. |
| Small hits | `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | PASS 2026-12-23. Ten successive 3% hits landed. |
| Elite first | `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | PASS 2026-12-23. The elite won the last slot against ten ordinary candidates. |
| Shocked | `tests/unit/sim/combatFairness.test.ts` | Collex-lmux | Vitest passed 2026-12-23 — a hit that shock lifts over the limit is survived at full health |
| Crowd | `tests/unit/sim/combatFairness.test.ts`, `tests/unit/sim/lateSectorFairness.test.ts` | Collex-ljlz | Vitest passed 2026-12-23 — 12 enemies around a standing player keep to three marked attacks and all get a turn |
| Boss in a crowd | `tests/unit/sim/lateSectorFairness.test.ts` | Collex-h3gn | Vitest passed 2026-12-23 — a late boss starts its sweep on time, and the next normal enemy waits |
| Waiting hounds | `tests/unit/sim/lateSectorFairness.test.ts` | Collex-h3gn | Vitest passed 2026-12-23 — 12 hounds keep their distance and pounce at least 25 times in 1,200 steps |
| Abilities of the late sectors | `tests/unit/sim/lateSectorFairness.test.ts` | Collex-h3gn | Vitest passed 2026-12-23 — five crowds of Sector IV and V keep to three marked attacks and the gap between them |
| Sector III | `tests/unit/sim/volatileBySector.test.ts` | Collex-d416 | Vitest passed 2026-12-23 — a volatile enemy leaves a marked explosion |
| Sector I | `tests/unit/sim/volatileBySector.test.ts` | Collex-d416 | Vitest passed 2026-12-23 — no enemy of a floor has the trait |
