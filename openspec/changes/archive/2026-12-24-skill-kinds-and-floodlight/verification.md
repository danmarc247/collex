# Verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Third hit staggers at a distance | `tests/unit/sim/strobeCone.test.ts` | Collex-gad.3.3 | passed 2026-12-24 |
| Not again at once | `tests/unit/sim/strobeCone.test.ts` | Collex-gad.3.3 | passed 2026-12-24 |
| Outside the light | `tests/unit/sim/strobeCone.test.ts` | Collex-gad.3.3 | passed 2026-12-24 |
| Elites and bosses | `tests/unit/sim/strobeCone.test.ts` | Collex-gad.3.3 | passed 2026-12-24 |
| Only this class | `tests/unit/sim/strobeCone.test.ts` | Collex-gad.3.3 | passed 2026-12-24 |
| Fast combos | `tests/unit/fx/heroMarks.test.ts` | Collex-gad.3.3 | passed 2026-12-24 |
| Reduce flashing | `tests/unit/fx/heroMarks.test.ts` | Collex-gad.3.3 | passed 2026-12-24 |
| The strike lands later | `tests/unit/sim/lastingSkills.test.ts` | Collex-7tb8 | passed 2026-12-24 |
| An enemy that left is safe | `tests/unit/sim/lastingSkills.test.ts` | Collex-7tb8 | passed 2026-12-24 |
| A wall limits the aim | `tests/unit/sim/lastingSkills.test.ts` | Collex-7tb8 | passed 2026-12-24 |
| A shot comes back | `tests/unit/sim/lastingSkills.test.ts` | Collex-7tb8 | passed 2026-12-24 |
| After the time | `tests/unit/sim/lastingSkills.test.ts` | Collex-7tb8 | passed 2026-12-24 |
| Canisters pass | `tests/unit/sim/lastingSkills.test.ts` | Collex-7tb8 | passed 2026-12-24 |
| Eight pulses | `tests/unit/sim/lastingSkills.test.ts` | Collex-7tb8 | passed 2026-12-24 |
| Other skills go on | `tests/unit/sim/lastingSkills.test.ts` | Collex-7tb8 | passed 2026-12-24 |
| On and off again | `tests/unit/sim/lastingSkills.test.ts` | Collex-7tb8 | passed 2026-12-24 |
| New gear in between | `tests/unit/sim/lastingSkills.test.ts` | Collex-7tb8 | passed 2026-12-24 |
| Death ends them | `tests/unit/sim/lastingSkills.test.ts` | Collex-7tb8 | passed 2026-12-24 |
| Same seed, same fight | `tests/unit/sim/lastingSkills.test.ts` | Collex-7tb8 | passed 2026-12-24 |
| Gear grants each skill | `tests/unit/sim/lastingSkills.test.ts` | Collex-7tb8 | passed 2026-12-24 |
| The skill screen tells the truth | `tests/unit/hud/itemComparison.test.ts`, `tests/unit/sim/loadoutPreview.test.ts` | Collex-7tb8 | passed 2026-12-24 |
| Each kind has its mark | `tests/browser/heroMarks.browser.test.ts` | Collex-7tb8 | passed 2026-12-24 on WebGL 2, pictures checked |
| Third hit draws the ring | `tests/unit/fx/heroMarks.test.ts`, `tests/browser/heroMarks.browser.test.ts` | Collex-du61 | passed 2026-12-24 on WebGL 2, pictures checked |
| Reduced motion | `tests/unit/fx/heroMarks.test.ts`, `tests/browser/heroMarks.browser.test.ts` | Collex-du61 | passed 2026-12-24 on WebGL 2, pictures checked |

## Balance, measured 2026-12-24

Scripted characters play the Zone of their level, seeds 7 and 11, on the same code with and without this change.

| Comparison | Runs | Zones cleared | Steps in runs cleared on both sides |
|---|---|---|---|
| Template characters, levels 1 to 30 | 42 | 39 before, 39 after, same three deaths | 2,563,583 to 2,564,625 (+0.0 %) |
| Prop-Tool, two characters, levels 5 to 20 | 16 | 16 before, 16 after | 1,261,953 to 1,252,550 (-0.7 %) |
| All four new skills on keys 1 to 4, three characters, levels 10 to 20, against their normal skills | 18 | 18 before, 18 after | 1,367,348 to 1,458,427 (+6.7 %) |

Single runs differ by up to 13 % with the Prop-Tool and 27 % with the new skills. The template characters never carry the Prop-Tool, so only the second row measures the light cone.
