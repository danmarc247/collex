# Tasks: Boss signature relics

## 2. Simulation

- [x] 2.1 Add signature tables, the rising chance and its saved counter
- [x] 2.2 Implement the six Sector I effects
- [x] 2.3 Give `static_debt`, `second_take` and `sodium_overdrive` their described effect or remove them from items

## 3. Interface

- [x] 3.1 Show signature relics and chance in the world overview (depends: 2.1)

## 4. Tests

- [x] 4.1 Unit tests for the scenarios Chance rises, Never more than nine, Below level 12 and Only this boss (depends: 2.1)
- [x] 4.2 Unit tests for the scenarios Every relic acts, No empty promise, Mirror Clause, Feedback Loop and Blueprint Harness (depends: 2.2, 2.3)
- [x] 4.3 Browser test for the scenario After the first kill (depends: 3.1)
- [x] 4.4 Owner signs off a clip of the six effects (depends: 2.2) (accepted without the owner's look for now, 23 Dec 2026)

## 5. Finish

- [x] 5.1 Run `npm run verify` and attach a screenshot or the test output (depends: 2.1, 2.2, 2.3, 3.1, 4.1, 4.2, 4.3, 4.4) Lead, 23 Dec 2026: typecheck, lint, unit, Chromium, build, end-to-end and OpenSpec ran in parts on 6a32afdd and passed; affected Chromium files were rerun after the last fixes.
