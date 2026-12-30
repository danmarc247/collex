# Verification

Replace each planned check with a real test before closing its bead.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Same item, same model | Unit test: the model follows from the item's number, class and tier, also after writing and reading; hand, bag picture and character view ask the same function. Floor: the weapon lies there in place of the box, at most four at a time | open | `tests/unit/arsenal/impossible.test.ts`, `impossibleFloor.test.ts`, `review/2026-12-30/impossible-arsenal/second-four.png` |
| Unique outlines | Measured on the design sheet: closest pair shares 61 % of the joint area. A test on the finished files follows once all twenty are built | open | `review/2026-12-30/impossible-arsenal/sheet.png` |
| Three steps side by side | File test: one impossible part and one movement in tier 5, at least three and two in tier 6. Judged by eye for five of twenty models | open | `tests/unit/arsenal/impossibleFiles.test.ts`, `review/2026-12-30/impossible-arsenal/shots/` |
| Running and dodging | Planned | open | Open |
| Same run | Unit test: 240 steps of a fight end in the same state with the class model and with the own one; file test: ends of the weapon within 7 cm of its class | open | `tests/unit/arsenal/impossible.test.ts`, `impossibleFiles.test.ts` |
| Equip in a fight | Unit and browser test: the class model stays until the file is there and its three maps lie on the card, one per picture. Longest frame on `mid`: not measured yet | open | `tests/unit/arsenal/impossible.test.ts`, `tests/browser/impossibleArsenal.browser.test.ts` |
