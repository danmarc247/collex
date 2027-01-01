# Verification

Replace each planned check with a real test before closing its bead.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Same item, same model | `tests/unit/arsenal/impossible.test.ts`, `tests/unit/arsenal/impossibleFloor.test.ts` | Collex-cu5q.2 | Passed 2026-12-30; `review/2026-12-30/impossible-arsenal/second-four.png` |
| Unique outlines | `tests/unit/arsenal/impossibleOutlines.test.ts`: closest pair of the twenty weapons shares 66 % of its joint area, limit 80 % | Collex-cu5q.3 | Passed 2026-12-30 |
| Running and dodging | `tests/unit/arsenal/impossibleArmour.test.ts`, `tests/browser/impossibleArsenal.browser.test.ts` | Collex-cu5q.5 | Passed 2026-12-30 |
| Same run | `tests/unit/arsenal/impossible.test.ts`, `tests/unit/arsenal/impossibleFiles.test.ts` | Collex-cu5q.2 | Passed 2026-12-30 |
| Three steps side by side | `tests/unit/arsenal/impossibleFiles.test.ts`, `tests/unit/arsenal/impossible.test.ts` | Collex-cu5q.6 | Passed 2027-01-01 with the shape comparison below |
| Equip in a fight | `tests/unit/arsenal/impossibleWarm.test.ts`, `tests/browser/impossibleArsenal.browser.test.ts` | Collex-cu5q.6 | Passed 2027-01-01. Three measured WebGPU equips peaked at 25.1, 24.3 and 24.5 ms. |

The monochrome comparison in review/2027-01-01/arsenal/tiers.jpg crops three existing hammer views. The continuous class head gives way to a separated ring in Undertow and a stack of detached slabs in Quarry. The first shot uses the class mesh shared through Epic as verified by the tier selector. The three jumps are arsenal-hammer, arsenal-uncanny-burst and arsenal-uncanny-hammer.

## Equip measurements

Equip in a fight. `tests/unit/arsenal/impossible.test.ts` and `tests/browser/impossibleArsenal.browser.test.ts` check that the class model stays until the file is there; the first three WebGPU runs at 1920 × 1080 on mid with 50 enemies reached 174.8, 43.9 and 44.7 ms. The unfiltered placeholder caused a shader variant on equip. Matching the loaded texture filters removed all shader creation during the three repeat trials (42.4, 26.5 and 24.9 ms). The unchanged fight also reached 32–57 ms. One equip trial still exceeded 33 ms. The sampler regression is covered by `tests/unit/arsenal/impossibleWarm.test.ts`. After matching direct entry to the inventory preparation used by normal arrivals, three fresh fights equipped the Artifact halberd Quarry without a new shader. The worst frames over 120 equip frames were 25.1, 24.3 and 24.5 ms. The preceding fight reached 49.1, 32.7 and 33.3 ms. This result applies to equip only. Local logs are in `review/2027-01-01/arsenal/eqfinal1` through `eqfinal3`.
