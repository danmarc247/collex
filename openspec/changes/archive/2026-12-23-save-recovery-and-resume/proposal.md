# Proposal: Save recovery and resume

## Why

One damaged field deletes a character. `parseSave` returns nothing for an invalid save, the game starts a fresh run without a word, and the next autosave, 12 s later, overwrites the old data. Storage failures are silent as well.

Closing the tab in a Zone also loses the floor: the player restarts in the outpost. A browser game is closed by accident far more often than a desktop game.

## What Changes

- Keep the last two good saves per operative besides the current one.
- If the current save is unreadable, load the newest good copy and say so. If none is readable, keep the raw data and let the player export it before anything is overwritten.
- Say when saving fails.
- Save when the page closes and on every floor change, and resume the saved floor directly when the player selects the character.

## Capabilities

### New Capabilities
- `save-recovery`: backups, recovery, save warnings, resume, no double rewards.

### Modified Capabilities
- `saves-settings`: *What a run save holds*. An invalid save no longer means a silent fresh run.

## Out of scope

- Fixes for New Game (`prologue-onboarding-zone` task 2.3), slot switching and the backup export (bug beads). They come first, because copies of a save written to the wrong slot are worthless.
- Cloud saves and accounts.
- Restoring individual enemy states, loose drops or the exact player position inside a floor.

## Owner decision, 21 Dec 2026

A game closed in a Zone restarts the floor with all enemies back. Earned loot and XP stay. The rule *A floor pays once per Zone run* keeps this from being used to farm.

## Impact

- `src/game/storage.ts`, `src/sim/save.ts`, `src/game/boot.ts`, `src/game/game/saving.ts`, `src/game/game/intents/flow.ts`, `src/game/hud/menus/pause.ts`.
- No new package or asset source.
