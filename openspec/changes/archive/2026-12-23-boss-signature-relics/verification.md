# Verification for boss-signature-relics

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Chance rises | `tests/unit/items/signatureDrops.test.ts` | Collex-57or.6 | PASS 2026-12-23 at 4ffd27f9 — Three misses raise the fourth roll to 50%. The distribution check used 4,000 seeds per chance. |
| Never more than nine | `tests/unit/items/signatureDrops.test.ts` | Collex-57or.6 | PASS 2026-12-23 at 4ffd27f9 — Across 500 seeds and 30 eligible kills each, no run reached nine consecutive misses. |
| Below level 12 | `tests/unit/sim/signatureDrop.test.ts` | Collex-57or.6 | PASS 2026-12-23 at 4ffd27f9 — The level 7 kill accrued a miss. Ten prior misses guaranteed a tier 4 relic at the boss level on reaching level 12. The record survived save and reload. |
| Only this boss | `tests/unit/items/signatureDrops.test.ts` | Collex-57or.6 | PASS 2026-12-23 at 4ffd27f9 — The normal generator produced no signature relic in 10,000 seeded rolls. |
| Every relic acts | `tests/unit/sim/relicEffects.test.ts` | Collex-57or.7 | PASS 2026-12-23 at 4ffd27f9 — Every listed signature triggered an event absent in the unequipped control. |
| No empty promise | `tests/unit/sim/relicEffects.test.ts` | Collex-57or.7 | PASS 2026-12-23 at 4ffd27f9 — The source scan found a simulation reader for every listed effect ID. |
| Mirror Clause | `tests/unit/sim/relicEffects.test.ts` | Collex-57or.7 | PASS 2026-12-23 at 4ffd27f9 — The third strike hit both targets and the rear strike dealt half damage. |
| Feedback Loop | `tests/unit/sim/relicEffects.test.ts` | Collex-57or.7 | PASS 2026-12-23 at 4ffd27f9 — Three targets gave no refund. Four halved the remaining cooldown. |
| Blueprint Harness | `tests/unit/sim/relicEffects.test.ts` | Collex-57or.7 | PASS 2026-12-23 at 4ffd27f9 — The first loss granted 90 steps of projectile immunity. A second loss 300 steps later gave no protection. |
| After the first kill | `tests/browser/worldAtlas.browser.test.ts` | Collex-57or.8 | PASS 2026-12-23 at 4ffd27f9 — The first miss revealed both names as not found and 30% from level 12. A drop marked only Mirror Clause found and reset the chance to 20%. Focus stayed on the zone. |

## First boss discovery

The level 7 fixture shows a missed roll in Corroded Noir. The chance shown applies
to the next eligible kill. The report uses the saved kill record, so switching to
a character without a kill hides both names. The browser test checks this transition
and the level 12 unlock. The separate six-effect clip still needs owner review.

![World atlas with Corroded Noir focused and both relics listed below the boss](../../../../docs/engineering/media/atlas-relics.png)
