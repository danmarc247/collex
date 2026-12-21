# Tasks: Enemy support roles

## 1. Owner

- [ ] 1.1 Owner approves the four roles and their Sectors

## 2. Simulation

- [ ] 2.1 Implement the shield carrier (depends: 1.1)
- [ ] 2.2 Implement the turret (depends: 1.1)
- [ ] 2.3 Implement the repairer (depends: 1.1)
- [ ] 2.4 Implement the caller (depends: 1.1)
- [ ] 2.5 Place roles by Zone with the pack limits (depends: 1.1)

## 3. View and sound

- [ ] 3.1 Give each role its shape, its line or marker and its sounds (depends: 2.1, 2.2, 2.3, 2.4)

## 4. Tests

- [ ] 4.1 Unit tests for the scenarios Shot from the front, Shot from behind and Behind a wall (depends: 2.1, 2.2)
- [ ] 4.2 Unit tests for the scenarios Repair, Interrupted, Stopped in time and Limit (depends: 2.3, 2.4)
- [ ] 4.3 Generator tests for the scenarios Zone 1 stays simple and Pack limit (depends: 2.5)
- [ ] 4.4 Owner signs off a clip of each role (depends: 3.1)

## 5. Finish

- [ ] 5.1 Run `npm run verify` and attach a screenshot or the test output (depends: 1.1, 2.1, 2.2, 2.3, 2.4, 2.5, 3.1, 4.1, 4.2, 4.3, 4.4)
