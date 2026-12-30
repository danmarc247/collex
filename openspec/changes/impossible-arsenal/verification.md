# Verification

Replace each planned check with a real test before closing its bead.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Same item, same model | `tests/unit/arsenal/impossible.test.ts`, `tests/unit/arsenal/impossibleFloor.test.ts` | Collex-cu5q.2 | Passed 2026-12-30; `review/2026-12-30/impossible-arsenal/second-four.png` |
| Unique outlines | `tests/unit/arsenal/impossibleOutlines.test.ts`: closest pair of the twenty weapons shares 66 % of its joint area, limit 80 % | Collex-cu5q.3 | Passed 2026-12-30 |
| Running and dodging | `tests/unit/arsenal/impossibleArmour.test.ts`, `tests/browser/impossibleArsenal.browser.test.ts` | Collex-cu5q.5 | Passed 2026-12-30 |
| Same run | `tests/unit/arsenal/impossible.test.ts`, `tests/unit/arsenal/impossibleFiles.test.ts` | Collex-cu5q.2 | Passed 2026-12-30 |

Open:

- Three steps side by side: `tests/unit/arsenal/impossibleFiles.test.ts` checks the parts and movements named in the files; the judgement by eye (`review/2026-12-30/impossible-arsenal/shots/`) has no dated approval.
- Equip in a fight: `tests/unit/arsenal/impossible.test.ts` and `tests/browser/impossibleArsenal.browser.test.ts` check that the class model stays until the file is there; the longest frame on `mid` is not measured.
