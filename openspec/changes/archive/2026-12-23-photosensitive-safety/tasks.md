# Tasks: Photosensitive safety

## 1. Limits

- [x] 1.1 Rework `strobe`, `dying` and `buzz` in `src/engine/flicker.ts` to stay inside the limit, with the tube sound in step
- [x] 1.2 Limit full-screen flashes in one place in the game loop

## 2. Setting and notice

- [x] 2.1 Add *Reduce flashing* to settings, storage and all light, flash and transition code, including the outpost tubes (depends: 1.1, 1.2)
- [x] 2.2 Add the first-start notice (depends: 2.1)

## 3. Tests

- [x] 3.1 Unit tests for the scenarios Every flicker kind and Still deterministic (depends: 1.1)
- [x] 3.2 Tests for the scenarios Hit every step, Hit and explosion, Setting on, Reduce flashing on and Test mode (depends: 1.2, 2.1)
- [x] 3.3 Browser tests for the scenarios Setting on in the outpost, Zone transition, Applies at once, First start and Second start (depends: 2.2)
- [x] 3.4 Count flashes in recorded frames of the reference scenes and attach the result (depends: 1.1, 1.2)

## 4. Owner

- [x] 4.1 Owner signs off the calmer flicker from a before and after clip (depends: 1.1) (approved by the owner on 23 Dec 2026 as built)

## 5. Finish

- [x] 5.1 Run `npm run verify` and attach a screenshot or the test output (depends: 1.1, 1.2, 2.1, 2.2, 3.1, 3.2, 3.3, 3.4, 4.1) (verified at 5072002c, 23 Dec 2026: 5,378 unit and 1,045 Chromium tests, build, 97 of 98 E2E in shards with the last one passing alone, OpenSpec validation)
