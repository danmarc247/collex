## 1. Quick replay board and optional side rooms
- [x] 1.1 Map board choices to existing gates and optional encounters without extra menus
- [x] 1.2 Add replay, reroute and return from a short side room near the last pack (depends: 1.1)
- [x] 1.3 Measure time to first fight and test gate parity, route continuity, seeds and rewards (depends: 1.2)

## 2. Optional zone contracts
- [x] 2.1 Implement stable three-choice offers and direct replay, test all 15 zones and reload (depends: 1.1)
- [x] 2.2 Implement five encounter variants with clearability, hazard readability and density tests (depends: 2.1)
- [x] 2.3 Verify normalized target weights, XP and equipment counts across seeds (depends: 2.2)
- [x] 2.4 Persist compatible combinations and optional mastery, test finale access with zero contracts (depends: 2.3)

## 3. Presentation and proof
- [x] 3.1 Show offers, threat and reward in all gate panels and the active contract in the HUD (depends: 2.1)
- [x] 3.2 Play every contract with the autoplay bot over three seeds and compare time, deaths and pay with an ordinary replay (depends: 2.2, 2.3)
- [x] 3.3 Add REVIEW jumps for the board and each contract (depends: 3.1, 2.2)

## 4. Close
- [x] 4.1 Replace the planning checks in `verification.md` with gameplay tests, run `npm run verify` and attach a screenshot (depends: 3.1, 3.2, 3.3)
