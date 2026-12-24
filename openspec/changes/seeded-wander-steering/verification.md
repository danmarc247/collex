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

Still open: playthroughs of all templates before and after (task 1.5), the Chromium files near the change, `npm run verify` with a screenshot (task 1.6).
Debug → REVIEW jump: `idle-wander` (`tests/unit/game/reviewJumps.test.ts`, passed 2026-12-24).
