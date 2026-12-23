## Why

Collex-xrj identified conflicting tuning in the loop and the event table. The owner approved the shared table and the five-cue preview on 2026-12-22.

Combat feedback should be consistent across hits, deaths, and explosions.

## What Changes

- One table in `src/game/feedback.ts` is the only place that holds hit-stop, shake, flash and pulse per event. `game.ts` calls `feedbackFor` and drops the `GAME.hitStop` and `GAME.shake` constants.
- The table is in simulation steps (1/60 s) for hit-stop and gains a pulse column, so every number the loop applies is in it.
- Rules for clamps, stacking inside one frame, stacking across frames, and a short refractory time after a hit-stop so a mob cannot freeze the game in a chain.
- Settings scale: a shake scale and a flash scale (0 to 1) in the saved settings. Reduced motion forces shake 0, hit-stop 0 and caps the flash.
- A pure reducer `applyFeedback` carries all of this so unit tests need no browser.

## Capabilities

### New Capabilities
- `hit-feedback`: the event table, clamps, stacking, reduced motion, settings scale and the loop contract.

### Modified Capabilities

The current `feedback-effects` spec uses the shared event table, including reduced motion and the display safety limit.

## Impact

- Code: `src/game/feedback.ts` (steps, pulse, `applyFeedback`), `src/game/game.ts` (`feedback()` and the hit-stop line of the loop), `src/game/storage.ts` and `src/game/hud/state.ts` (two settings), the settings panel in `src/game/hud/`.
- Tests: `tests/unit/feedback/feedbackTable.test.ts` (new), `tests/unit/sim/combat.test.ts` (rows change), `tests/browser/actors.browser.test.ts` (reduced-motion test).
- No simulation change: hit-stop freezes the real-time accumulator, never a step. No new package, no asset.
- The owner approved the preview on 2026-12-22.
