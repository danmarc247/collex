# Equipment and encounter evidence

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Compare loadouts at fixed level | `tests/unit/playthrough/scaling/loadouts.test.ts`, `tests/unit/playthrough/scaling/encounter.test.ts`, `tests/unit/playthrough/scaling/scaling.measure.test.ts` | Collex-n4oy.1 | PASS 2026-12-23 at 39996ef9 for controlled gear changes and matched opponent fixtures. The isolated comparisons below are single attempts, with repeat visits reported by the campaign separately. |
| Unarmed endgame | `tests/unit/playthrough/scaling/scaling.measure.test.ts`, `tests/unit/playthrough/campaign/record.test.ts` | Collex-n4oy.3 | PASS 2026-12-23 for the representative late boss. All three unarmed characters died, while all earned sets won. The three unarmed finale attempts timed out before victory. This establishes no guarantee against a skilled unarmed clear. |
| Recovery after loss | `tests/unit/playthrough/scaling/recovery.test.ts`, `tests/unit/sim/bagCare.test.ts` | Collex-n4oy.3 | PASS 2026-12-23 at 37fca5e1. Both a new and a level 30 postgame character started empty with zero Scrip and stims, earned Scrip in Sector I, returned and equipped a merchant weapon. |
| Complete the campaign | `tests/unit/playthrough/campaign/campaign.measure.test.ts`, `tests/unit/playthrough/campaign/batch.test.ts` | Collex-n4oy.6 | PASS for the 53af6b4b baseline on 2026-12-23. Nine mortal clears including all three weapons. Two of nine runs at b550374d stopped in Sodium Lightbox. PASS again on 2026-12-24 for e1b02297 with the route fix of 028ce39c: nine of nine, see the follow-up below. Later boss phase changes are not covered. |
| Measure reactions in every boss fight | `tests/unit/sim/zoneBossFairness.test.ts`, `tests/unit/playthrough/campaign/scriptedPlayer.test.ts`, `tests/unit/playthrough/scaling/scaling.measure.test.ts` | Collex-tfcf | PASS 2026-12-23 for the warning and reaction measurements in `tests/unit/playthrough/scaling/route.measure.test.ts`. All 64 attempts produced outcomes. Ignoring the warnings costs 2.46 health bars at Frost Monolith and 2.02 in the finale of the trial; the current numbers stay (see design.md). |

See the [stat audit and matched trial results](../../../../docs/engineering/equipment-scaling.md).

At `40d429c3`, the shared beam test checks both endpoints and the area
outside the moving beam. Repeating 12 finale trials per version after the
fix still gave the mark-blind earned sets three wins each. The new
comparison supersedes the earlier finale measurements. The current numbers
stay.

## Campaign follow-up on 24 December 2026

Collex-n4oy.6 measured `e1b02297` with the route search fix later included in
`028ce39c`. These measurements predate the changes to late boss timing.
All nine mortal runs cleared all 15 Zones, repeated four of them to reach
level 30 and won the finale on their first attempt.

| Seed | Weapon | Simulated minutes in Zones | Deaths | Navigation timeouts |
|---|---|---:|---:|---:|
| 7 | halberd | 366.7 | 1 | 0 |
| 7 | rifle | 366.2 | 0 | 0 |
| 7 | shotgun | 486.8 | 0 | 1 |
| 11 | halberd | 431.0 | 1 | 0 |
| 11 | rifle | 335.2 | 0 | 0 |
| 11 | shotgun | 476.1 | 0 | 0 |
| 23 | halberd | 457.9 | 2 | 0 |
| 23 | rifle | 402.1 | 0 | 0 |
| 23 | shotgun | 443.5 | 0 | 0 |

All four deaths were on halberd runs. The shotgun run on seed 7 timed out
once in Synaptic Cortex and cleared it on retry (Collex-8v99). First clears and
repeat fights are listed separately in
[campaign survival](../../../../docs/engineering/campaign-survival.md). The reports are under
`~/.cache/collex/campaign/out/e1b02297-fix` on the measurement machine.
