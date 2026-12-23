# Design: Save recovery and resume

Skills: `game-systems`, `ui-input-accessibility`, `test-strategy`.

## Decision: copies in IndexedDB under the slot key

`idb-keyval` is installed and already holds the saves. Copies get the slot key plus `.bak1` and `.bak2`.

## Decision: resume at floor start

Storing every enemy and drop would tie the save format to the simulation. The floor and the checkpoint already exist in the Zone progress.

## Decision: list the kills instead of a lower reward

The floor has the same seed, so each planned enemy has a stable spawn number. A list of numbers is small (150 to 200 per floor), pays every enemy exactly once and fits the XP budget of `campaign-level-pacing`. A flat penalty after a reload would punish players whose browser crashed.

## Found in the code (22 Dec 2026)

- Enemies paid in an earlier part of a run give no XP again (`campaignXp.ts`), but still drop items and currency, and broken containers pay every time. A reload can be farmed.
- The seed of a Zone comes from `sectorsCleared`. Clearing a campaign Zone does not change that number, so the next run gets the same floors. An exit of an ordinary sector does change it, so an unfinished run can get other floors while its list of paid enemies stays.
- `loadRawSave` hands an unreadable save to `createGame`, which starts a fresh run and saves over it.

## Options for the run

1. Derive the seed as before and list more numbers. Keeps the seed problem.
2. Save the whole floor. Rejected above.
3. **Chosen:** a record per Zone run with its seed and its opened containers. It starts with the first deployment and ends when the Zone boss dies.

## Options for the resume point

1. Write the floor checkpoint on every descent, in each of the sector state machines. Touches code that three sessions change.
2. **Chosen:** the save names the Zone and floor being played. Loading turns that into the floor checkpoint of the Zone. Selecting the character resumes that floor directly. The player can return to the outpost through Pause and use the gate to reach the same floor again.

## Modules

| Module | Holds |
|---|---|
| `src/sim/systems/zoneRuns.ts` | seed, finished runs and opened containers per Zone |
| `src/sim/systems/resumePoint.ts` | which Zone floor is being played; back to a checkpoint on load |
| `src/sim/systems/zoneSave.ts` | the two save fields, their schema and their loading |
| `src/game/storage/copies.ts` | when a copy is due, the two copies, the newest valid one |
| `src/game/game/saving.ts` | failed writes in a row |
| `src/game/hud/saveNotice.ts` | restored copy and unreadable save on the title screen |
| `src/game/game/intents/flow.ts` | direct launch into the saved floor |
| `src/game/hud/menus/pause.ts` | return to the outpost after the prologue |

`save.ts`, `create.ts`, `storage.ts`, `boot.ts` and `game.ts` only call them.

## Details

- Play time is counted from save to save, at most 15 s each, and stored with the save. Without any copy the first valid save is copied at once.
- The old save is read before the new one is written; copies and play time follow in one transaction. A write that starts while the page closes must not wait for a read.
- Items that lie on the ground when the game closes are lost, as after an extraction.

## Order

1. Zone runs that pay once. 2. Copies, write failures, `pagehide`, floor change. 3. Resume point and title screen. Each is one push.

## Risk

A write started in `pagehide` is not guaranteed to finish. The save on every floor change limits the loss to one floor, and the 12 s autosave stays.
