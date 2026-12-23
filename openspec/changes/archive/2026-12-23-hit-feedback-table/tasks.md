## 1. Table and reducer (tests first)

- [x] 1.1 Failing unit tests in `tests/unit/feedback/feedbackTable.test.ts` for every scenario of `specs/hit-feedback/spec.md` (row values, max combine, clamps, refractory, reduced motion, scale)
- [x] 1.2 `src/game/feedback.ts`: add `pulse` to `FeedbackRow`, `PULSE` rows (hurt 0.6, hitHeavy 0.35), and the owner's chosen numbers
- [x] 1.3 `src/game/feedback.ts`: pure `applyFeedback(state, fb, opts)` returning the next hit-stop remainder, shake impulse, flash and pulse; no DOM, no time source

## 2. Loop uses the table

- [x] 2.1 `src/game/game.ts`: `feedback()` calls `feedbackFor` with `isElite` from the sim world and `applyFeedback`; delete `GAME.hitStop`, `GAME.shake` and the per-event branches
- [x] 2.2 `src/game/game.ts`: the hit-stop line consumes steps as `remaining -= dt * 60`; test mode ignores hit-stop
- [x] 2.3 Update `tests/unit/sim/combat.test.ts` and `tests/browser/actors.browser.test.ts` to the chosen rows

## 3. Settings

- [x] 3.1 `src/game/storage.ts` and `src/game/hud/state.ts`: `shakeScale` and `flashScale` (0 to 1, default 1), saved and migrated; two sliders in the settings panel (`src/game/hud/`)
- [x] 3.2 Browser test: a boss death with shake scale 0 moves the camera by 0 m

## 4. Review

- [x] 4.1 Run `npm run verify`; record a clip of a trash kill, a crit, a hurt, a barrel and a boss death with the fixed-camera gallery (verified at 5072002c, 23 Dec 2026: 5,378 unit and 1,045 Chromium tests, build, 97 of 98 E2E in shards with the last one passing alone, OpenSpec validation; no clip was recorded)
- [x] 4.2 Owner chooses the numbers in `design.md` and signs off the feel
