# Tasks: Boss signature relics

## 1. Owner

- [ ] 1.1 Owner approves the relic list for Sector I

## 2. Simulation

- [ ] 2.1 Add signature tables, the rising chance and its saved counter
- [ ] 2.2 Implement the six Sector I effects (depends: 1.1)
- [ ] 2.3 Give `static_debt`, `second_take` and `sodium_overdrive` their described effect or remove them from items

## 3. Interface

- [ ] 3.1 Show signature relics and chance in the world overview (depends: 2.1)

## 4. Tests

- [ ] 4.1 Unit tests for the scenarios Chance rises, Never more than nine and Only this boss (depends: 2.1)
- [ ] 4.2 Unit tests for the scenarios Every relic acts and No empty promise (depends: 2.2, 2.3)
- [ ] 4.3 Browser test for the scenario After the first kill (depends: 3.1)

## 5. Finish

- [ ] 5.1 Run `npm run verify` and attach a screenshot or the test output (depends: 1.1, 2.1, 2.2, 2.3, 3.1, 4.1, 4.2, 4.3)
