# Verification for seeded-wander-steering

| Scenario | Test | Bead | Evidence |
|---|---|---|---|
| Same seed, same way | `tests/unit/sim/enemyWandering.test.ts` | Collex-4duw | Vitest passed 2026-12-24 |
| Other rolls stay | `tests/unit/sim/enemyWandering.test.ts` | Collex-4duw | Vitest passed 2026-12-24 |
| Stays in its room | `tests/unit/sim/enemyWandering.test.ts` | Collex-4duw | Vitest passed 2026-12-24 |
| Never wakes a pack | `tests/unit/sim/enemyWanderingWake.test.ts` | Collex-4duw | Vitest passed 2026-12-24 |
| Stops when it notices the player | `tests/unit/sim/enemyWandering.test.ts` | Collex-4duw | Vitest passed 2026-12-24 |
| Step time | `tests/unit/sim/enemyWandering.test.ts` | Collex-4duw | Vitest passed 2026-12-24 |
| Count by seed | `tests/unit/sim/npcRoutines.test.ts` | Collex-4duw | Vitest passed 2026-12-24 |
| Loop | `tests/unit/sim/npcRoutines.test.ts` | Collex-4duw | Vitest passed 2026-12-24 |
| Player at the entrance | `tests/unit/sim/npcRoutines.test.ts`, `tests/unit/engine/hubNpcView.test.ts` | Collex-4duw | Vitest passed 2026-12-24 |
| Player close | `tests/unit/sim/npcRoutines.test.ts` | Collex-4duw | Vitest passed 2026-12-24 |
| No collision | `tests/unit/sim/npcRoutines.test.ts` | Collex-4duw | Vitest passed 2026-12-24 |

All suites passed on 2026-12-24 with a1b53d19 (109 E2E). The Chromium files near the change passed on 2026-12-24: `operatorClick.browser`, `levelView.browser`, 13 tests.
Debug → REVIEW jump: `idle-wander` (`tests/unit/game/reviewJumps.test.ts`, passed 2026-12-24).

## Playthroughs without and with wandering (task 1.5, 2026-12-24)

The same code without and with this change; three templates at levels 1, 5, 10, 15, 20, 27 and 30 on seed 7.

- Clears: 20 of 21 both ways, no deaths. The Technician at level 5 gets stuck in Cyanotype Vault both ways.
- Clear time of the 20 pairs: median 0.7 % longer; all between -8 % and +6 % but one.
- Health lost over the 17 cleared pairs outside the finale: about 6 % more in total, higher in 12 and lower in 5.
- The one outlier, the Technician at level 1 (+26 % on seed 7), was played on three more seeds: +5 % on seeds 11 and 31; on seed 23 it died after 2.9 minutes without wandering and cleared with it.

No number was changed.
