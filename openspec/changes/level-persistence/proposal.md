## Why

Two bugs in the character level system. Bead Collex-3lp: the +12 maximum health per level is thrown away whenever an item is equipped or the hub is entered, because `refreshStats` rebuilds maximum health from 100 plus retention. Bead Collex-fja: level and XP are not in the save, so loading a save resets the character to level 1.

## What Changes

- Maximum health becomes one pure function of level and retention: 100 plus 12 per level above 1 plus retention (at least 1). Level-ups and stat refreshes both use it.
- Changing equipment never heals; health is only cut down when it would exceed the new maximum. Level-ups and hub arrival still refill.
- The save format goes from version 1 to 2 and holds the character level and XP. A version 1 save loads as level 1 with 0 XP. The storage key stays `collex.save.v1`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `xp-leveling`: maximum health is derived from level and stats.
- `saves-settings`: a run save holds level and XP; older saves migrate.

## Impact

- Code: `src/sim/systems/rating.ts`, `src/sim/systems/flow.ts`, `src/sim/tuning.ts`, `src/sim/save.ts`, `src/sim/sim.ts`, `src/sim/create.ts`.
- Tests: `tests/unit/sim/levelPersistence.test.ts`; existing `tests/unit/sim/flow.test.ts` still passes.
