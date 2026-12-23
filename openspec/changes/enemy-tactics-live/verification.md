# Verification for enemy-tactics-live

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Boss surge below 45 % health | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Elite rallies its pack after waking | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 at 80c6db36 — Elite rallies its pack after waking, and the rally window closes after 60 steps |
| Rally window closes after 60 steps | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 at 80c6db36 — Elite rallies its pack after waking, and the rally window closes after 60 steps |
| Pack members join a rallying elite | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Wounded heretic retreats | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Drone kites when the player closes in | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Melee strike inside attack range | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Runner flanks with pack support | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Lone runner advances | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Intent is held between evaluations | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| At most one evaluation per 8 steps | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Sleeping enemies are not evaluated | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Retreating heretic gains distance | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Kiting drone backs away | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Flanking runner swings to its side | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Rallying elite holds position | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Pack member closes on the rally point | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Boss surges faster | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Strike timing is unchanged | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Same seed, same tactics | `tests/unit/sim/tactics.test.ts` | Collex-tbf | Vitest passed 2026-12-22 |
| Step budget with a full sector awake | `TACTICS_BUDGET=1 npm test -- unit/sim/tactics.test --silent=false` | Collex-tbf | 2026-12-23, 600 enemies, 60 warmup and 300 timed steps. Mean 3.87 ms with one campaign running, 4.70 ms under heavier concurrent load. |
