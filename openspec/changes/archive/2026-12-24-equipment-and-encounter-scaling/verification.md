# Equipment and encounter evidence

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Compare loadouts at fixed level | `tests/unit/playthrough/scaling/loadouts.test.ts`, `tests/unit/playthrough/scaling/encounter.test.ts`, `tests/unit/playthrough/scaling/scaling.measure.test.ts` | Collex-n4oy.1 | PASS 2026-12-23 at 39996ef9 for controlled gear changes and matched opponent fixtures. The isolated comparisons below are single attempts, with repeat visits reported by the campaign separately. |
| Unarmed endgame | `tests/unit/playthrough/scaling/scaling.measure.test.ts`, `tests/unit/playthrough/campaign/record.test.ts` | Collex-n4oy.3 | PASS 2026-12-23 for the representative late boss. All three unarmed characters died, while all earned sets won. The three unarmed finale attempts timed out before victory. This establishes no guarantee against a skilled unarmed clear. |
| Recovery after loss | `tests/unit/playthrough/scaling/recovery.test.ts`, `tests/unit/sim/bagCare.test.ts` | Collex-n4oy.3 | PASS 2026-12-23 at 37fca5e1. Both a new and a level 30 postgame character started empty with zero Scrip and stims, earned Scrip in Sector I, returned and equipped a merchant weapon. |
| Complete the campaign | `tests/unit/playthrough/campaign/campaign.measure.test.ts`, `tests/unit/playthrough/campaign/batch.test.ts` | Collex-n4oy.6 | PASS for the 53af6b4b baseline on 2026-12-23. Nine mortal clears including all three weapons. Later runs at b550374d exhausted retries in Sodium Lightbox. The baseline cannot certify the release. |
| Measure reactions in every boss fight | `tests/unit/sim/zoneBossFairness.test.ts`, `tests/unit/playthrough/campaign/scriptedPlayer.test.ts`, `tests/unit/playthrough/scaling/scaling.measure.test.ts` | Collex-tfcf | PASS 2026-12-23 for the warning and reaction measurements in `tests/unit/playthrough/scaling/route.measure.test.ts`. All 64 attempts produced outcomes. Ignoring the warnings costs 2.46 health bars at Frost Monolith and 2.02 in the finale of the trial; the current numbers stay (see design.md). |

See the [stat audit and matched trial results](../../../../docs/engineering/equipment-scaling.md).

At `40d429c3`, the shared beam test checks both endpoints and the area
outside the moving beam. Repeating 12 finale trials per version after the
fix still gave the mark-blind earned sets three wins each. The new
comparison supersedes the earlier finale measurements. The current numbers
stay. A campaign run on the current code is still open (task 2.3).
