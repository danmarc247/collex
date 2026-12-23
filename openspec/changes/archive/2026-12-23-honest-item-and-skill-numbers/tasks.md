# Tasks: Honest item and skill numbers

## 1. Simulation

- [x] 1.1 Export the pure loadout preview including calibration, sockets, chassis, passives and level

## 2. Interface

- [x] 2.1 Use the preview in the character sheet and the item comparison; list conditional bonuses separately (depends: 1.1)
- [x] 2.2 Show skill damage per hit and per second (depends: 1.1)
- [x] 2.3 Show prices and missing amounts at all benches and vendors
- [x] 2.4 Show affix ranges in the live item details

## 3. Tests

- [x] 3.1 Tests for the scenarios Sheet equals fight, Chassis change and Weapon swap (depends: 2.1, 2.2)
- [x] 3.2 Tests for the scenarios Calibrated weapon, Conditional affix and Comparison is true (depends: 2.1)
- [x] 3.3 Tests for the scenarios Not enough Tape and Range contains the value (depends: 2.3, 2.4)

## 4. Finish

- [x] 4.1 Run `npm run verify` and attach a screenshot or the test output (depends: 1.1, 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3)
