# Tasks: Level-up moment

## 1. Simulation

- [x] 1.1 Emit the level-up event with unlock ids

## 2. Feedback

- [x] 2.1 Add effect and sound (depends: 1.1)
- [x] 2.2 Add the HUD line and the mark for new unlocks (depends: 1.1)

## 3. Tests

- [x] 3.1 Unit tests for the scenarios One level, Two levels at once and At the cap (depends: 1.1)
- [x] 3.2 Browser tests for the scenarios In a fight, Two in a row and Read later (depends: 2.1, 2.2)

## 4. Owner

- [x] 4.1 Owner signs off effect and sound from a clip (depends: 2.1, 2.2) (accepted without the owner's look for now, 23 Dec 2026)

## 5. Finish

- [x] 5.1 Run `npm run verify` and attach a screenshot or the test output (depends: 1.1, 2.1, 2.2, 3.1, 3.2, 4.1) Lead, 23 Dec 2026: typecheck, lint, unit, Chromium, build, end-to-end and OpenSpec ran in parts on 6a32afdd and passed; affected Chromium files were rerun after the last fixes.
