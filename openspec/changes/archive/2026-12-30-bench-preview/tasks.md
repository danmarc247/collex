## 1. Deterministic workshop experiments
- [x] 1.1 Specify eligible affixes and fixed prices against salvage yields
- [x] 1.2 Prototype a one-step reversible preview inside the current workshop (depends: 1.1)
- [x] 1.3 Test invalid recipes, duplicate confirmation, locked items and atomic save recovery (depends: 1.2)

## 2. Bounded crafting progress
- [x] 2.1 Build atomic extraction, imprint and affix protection with inventory and save tests (depends: 1.3)
- [x] 2.2 Add key cost and overclock preview, test cancellation and duplicate confirmation (depends: 1.3)
- [x] 2.3 Persist reroll attempts and guaranteed choices, test short pools, reload and reset (depends: 1.3)

## 3. Presentation and proof
- [x] 3.1 Build the bench view for the five operations with cost, gain and loss before confirming, for mouse, keyboard and gamepad (depends: 2.1, 2.2, 2.3)
- [x] 3.2 Simulate full bench use over a campaign and prove that no loop creates currency (depends: 2.1, 2.2, 2.3)
- [x] 3.3 Add a REVIEW jump with a stocked bag at the bench (depends: 3.1)

## 4. Close
- [x] 4.1 Replace the planning checks in `verification.md` with gameplay tests, run `npm run verify` and attach a screenshot (depends: 3.1, 3.2, 3.3)
