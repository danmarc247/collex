# Verification

Replace each planned check with a real test before closing its bead.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Same item, same model | Unit test: the model follows from the item's number, class and tier, also after writing and reading; hand, bag picture and character view ask the same function. Floor: the weapon lies there in place of the box, at most four at a time | open | `tests/unit/arsenal/impossible.test.ts`, `impossibleFloor.test.ts`, `review/2026-12-30/impossible-arsenal/second-four.png` |
| Unique outlines | Test on the finished files at the size of the game: of all twenty weapons the closest pair (the two shotguns with a wide mouth) shares 66 % of its joint area; the limit is 80 %. It covers each new one by itself | open | `tests/unit/arsenal/impossibleOutlines.test.ts` |
| Three steps side by side | File test: one impossible part and one movement in tier 5, at least three and two in tier 6. Judged by eye for all twenty models | open | `tests/unit/arsenal/impossibleFiles.test.ts`, `review/2026-12-30/impossible-arsenal/shots/` |
| Running and dodging | Artifact and Legendary armour: unit test with the real clips and the real body of K-04 for all five weapon classes (stand, run, turn, three blows, dodge, hit, fall): no corner more than 2 cm in body or floor; plates give way and stay within 45 cm of their place outside the fall. Browser test: each piece shows only its own plates. Legendary armour: the same test, no corner deeper than 2 cm; its worn plates are never late | open | `tests/unit/arsenal/impossibleArmour.test.ts`, `tests/browser/impossibleArsenal.browser.test.ts` |
| Same run | Unit test: 240 steps of a fight end in the same state with the class model and with the own one; file test: ends of the weapon within 7 cm of its class | open | `tests/unit/arsenal/impossible.test.ts`, `impossibleFiles.test.ts` |
| Equip in a fight | Unit and browser test: the class model stays until the file is there and its three maps lie on the card, one per picture. Longest frame on `mid`: not measured yet | open | `tests/unit/arsenal/impossible.test.ts`, `tests/browser/impossibleArsenal.browser.test.ts` |
