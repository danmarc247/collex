# Verification for combat-fairness-limits

On 2026-12-23, 130 tests passed across combatFairness, zoneBossFairness, lateSectorFairness,
volatileBySector, bossChoreography and fairnessMarks. The boss suite exercised each configured
pattern in all three phases across 15 zones and the Foundry capstone. It matched the unarmoured
player to the frozen enemy level after spawn scaling, checked each active marker against its
first published geometry and measured health lost on impact. The suite isolated choreography
from summons and ordinary melee. Revision `780f8148` also covers ordinary and elite Foundry Smelters
and 30 combinations of sector, enemy body and elite status in Sectors III–V.
The late-sector test measures raw incoming damage before armour, excludes
non-damaging pulses and tethers, and accounts for projectile flight time.
The [warning review](../../../../docs/engineering/combat-warnings.md) includes
the shield-break barrage and the west-facing drone regression.

The integrated verification on `0f35a5c4` passed 5,011 unit, 872 Chromium and
104 end-to-end tests. After the warning fixes, 2,153 simulation and FX tests,
62 Chromium checks and all four benchmarks passed. The owner playthrough
and the post-approval full verification remain open.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Time to leave | `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | PASS 2026-12-23. Walking away after ten steps avoided the delayed blast. |
| Standing still | `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | PASS 2026-12-23. One direct hit followed the 48-step warning. |
| Roster check | `tests/unit/sim/combatFairness.test.ts`, `tests/unit/sim/lateSectorFairness.test.ts`, `tests/unit/sim/zoneBossFairness.test.ts`, `tests/unit/fx/sectors/sector4Effects.test.ts`, `tests/unit/fx/sectors/sector5Effects.test.ts` | Collex-ljlz.7 | PASS 2026-12-23 at 780f8148. Checked 20 early and 30 late non-boss and base-body cases, all configured zone boss patterns, drone spread and range, and eight Arbiter bolt paths. |
| Aura visible | `tests/unit/sim/combatFairness.test.ts`, `tests/unit/fx/fairnessMarks.test.ts` | Collex-e6vz | PASS 2026-12-23. The view drew the burn radius published by the simulation. |
| Boss phase 3 | `tests/unit/sim/zoneBossFairness.test.ts`, `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | PASS 2026-12-23. All 16 phase-three suites landed each pattern inside its published marker. Damage stayed within 60%, or 90% after at least 60 warning steps. |
| Under-levelled | `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | PASS 2026-12-23. A five-level disadvantage allowed damage above 60%. |
| Two slams together | `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | PASS 2026-12-23. The second 20% hit after five steps took no health. |
| Small hits | `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | PASS 2026-12-23. Ten successive 3% hits landed. |
| Elite first | `tests/unit/sim/combatFairness.test.ts` | Collex-e6vz | PASS 2026-12-23. The elite won the last slot against ten ordinary candidates. |
| Shocked | `tests/unit/sim/combatFairness.test.ts` | Collex-lmux | Vitest passed 2026-12-23 — a hit that shock lifts over the limit is survived at full health |
| Crowd | `tests/unit/sim/combatFairness.test.ts`, `tests/unit/sim/lateSectorFairness.test.ts` | Collex-ljlz | Vitest passed 2026-12-23 — 12 enemies around a standing player keep to three marked attacks and all get a turn |
| Boss in a crowd | `tests/unit/sim/lateSectorFairness.test.ts`, `tests/unit/sim/bossAttackRange.test.ts` | Collex-fd8y | Passed 2026-12-23. Three late zones and the Sovereign each reached two ordinary escorts plus one boss across 1,200 steps. Multiple circles counted once through the longest warning. The sweep started on time and the next ordinary attack waited at least 15 steps. Range tests include the lance tip and rotating finale beam. |
| Waiting hounds | `tests/unit/sim/lateSectorFairness.test.ts` | Collex-h3gn | Vitest passed 2026-12-23 — 12 hounds keep their distance and pounce at least 25 times in 1,200 steps |
| Abilities of the late sectors | `tests/unit/sim/lateSectorFairness.test.ts` | Collex-h3gn | Vitest passed 2026-12-23 — five crowds of Sector IV and V keep to three marked attacks and the gap between them |
| Sector III | `tests/unit/sim/volatileBySector.test.ts` | Collex-d416 | Vitest passed 2026-12-23 — a volatile enemy leaves a marked explosion |
| Sector I | `tests/unit/sim/volatileBySector.test.ts` | Collex-d416 | Vitest passed 2026-12-23 — no enemy of a floor has the trait |
