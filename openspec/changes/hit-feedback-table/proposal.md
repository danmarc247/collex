## Why

Bead Collex-xrj, item 1: `src/game/feedback.ts` holds a table of hit-stop, shake and flash per event, tests check it, but nothing in the game calls `feedbackFor`. `src/game/game.ts` applies its own `GAME` constants instead, so the table's rows for elite deaths, boss deaths, static detonations, player death, dodge, shots, prop breaks and the exit opening have no effect, and the rows that overlap use other numbers (hit-stop in seconds, shake 0.18 against 0.22 on a crit, 0.28 against 0.45 on a hurt). The baseline spec `as-built-baseline/feedback-effects` records this split ("Summary table not used by the loop") as a known fault, not as a goal. Three pieces of documentation also disagree about reduced motion: the table's header says hit-stop stays, the code removes shake and flash, and the baseline says shake and hit-stop go and flash stays.

Serves pillar 1 (kinetic soup: fast, weighty combat) and the feel rules of `GAME.md`: every action answers on at least two channels. Changing feel needs the owner's sign-off (AGENTS.md rule 13), so this change specs one source of truth and lists both sets of numbers for the owner to choose.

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

None in `openspec/specs/`. When archived, the requirement "Summary table not used by the loop" of `as-built-baseline/feedback-effects` and the per-event numbers of its "Camera shake per event", "Hit-stop" and "Flash and pulse" requirements are superseded by this change.

## Impact

- Code: `src/game/feedback.ts` (steps, pulse, `applyFeedback`), `src/game/game.ts` (`feedback()` and the hit-stop line of the loop), `src/game/storage.ts` and `src/game/hud/state.ts` (two settings), the settings panel in `src/game/hud/`.
- Tests: `tests/unit/feedback/feedbackTable.test.ts` (new), `tests/unit/sim/combat.test.ts` (rows change), `tests/browser/actors.browser.test.ts` (reduced-motion test).
- No simulation change: hit-stop freezes the real-time accumulator, never a step. No new package, no asset.
- Feel change: owner sign-off required (see `tasks.md` group 4).
