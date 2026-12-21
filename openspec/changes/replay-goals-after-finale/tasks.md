# Tasks: Replay goals after the finale

## 1. Owner

- [ ] 1.1 Owner decides whether and when replay goals are built, and picks the conditions

## 2. Simulation

- [ ] 2.1 Add the unlock and the threat settings (depends: 1.1)
- [ ] 2.2 Add the condition system and the chosen conditions (depends: 2.1)
- [ ] 2.3 Save records per Zone and boss (depends: 1.1)
- [ ] 2.4 Add boss rematches (depends: 1.1)

## 3. Interface

- [ ] 3.1 Add threat, conditions, records and rematches to the gate and world overview (depends: 2.1, 2.2, 2.3, 2.4)

## 4. Tests

- [ ] 4.1 Unit tests for the scenarios Before the finale, After the finale, Threat 3 and Locked (depends: 2.1)
- [ ] 4.2 Unit tests for the scenarios Shown before the start, Applied and Faster run (depends: 2.2, 2.3)
- [ ] 4.3 Tests for the scenarios Try again and No farming of trash (depends: 2.4)
- [ ] 4.4 Headless test for the scenario Three chassis (depends: 2.1)

## 5. Finish

- [ ] 5.1 Run `npm run verify` and attach a screenshot or the test output (depends: 1.1, 2.1, 2.2, 2.3, 2.4, 3.1, 4.1, 4.2, 4.3, 4.4)
