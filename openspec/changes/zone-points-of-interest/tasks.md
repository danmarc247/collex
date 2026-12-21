# Tasks: Zone points of interest

## 1. Owner

- [ ] 1.1 Owner approves optional places and the three kinds

## 2. Simulation

- [ ] 2.1 Choose rooms off the main path and place points per seed (depends: 1.1)
- [ ] 2.2 Implement locked store, power relay and rigged offer (depends: 1.1)

## 3. View and interface

- [ ] 3.1 Show the three kinds with existing kit pieces, the bonus timer and the minimap markers (depends: 2.1, 2.2)

## 4. Tests

- [ ] 4.1 Generator tests for the scenarios Off the path and Optional (depends: 2.1)
- [ ] 4.2 Unit tests for the scenarios Guards dead, Use a relay, Take it and Leave it (depends: 2.2)
- [ ] 4.3 Browser test for the scenario Walk past (depends: 3.1)
- [ ] 4.4 Owner signs off the look from the gallery (depends: 3.1)

## 5. Finish

- [ ] 5.1 Run `npm run verify` and attach a screenshot or the test output (depends: 1.1, 2.1, 2.2, 3.1, 4.1, 4.2, 4.3, 4.4)
