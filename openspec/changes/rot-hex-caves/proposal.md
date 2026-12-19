## Why

Cave interiors are carved by Labyrinthos (`labyrinthos@1.1.2`), which is AGPL-3.0: a licence problem for this public repository that the owner has not ruled on. Its cellular automaton also counts eight square neighbours and the result is then laid onto hexes, so rock shapes follow a square grid. The owner proposed rot.js (`rot-js@2.2.1`, BSD-3-Clause, no dependencies), whose automaton, field of view and path finder run on a true six-neighbour hex lattice.

## What Changes

- New adapter `src/sim/level/rotAdapter.ts`: odd-r to rot double-width conversion, a seeded wrapper that leaves rot's global random generator exactly as it found it, `generateRotCaveMask`, and two pure helpers `hexFov` and `hexPath`.
- `LABYRINTH.engine: 'rot' | 'labyrinthos'` picks the cave engine; default `'rot'`. Everything after the mask (lanes, centre ring, pocket fill, reserved chambers) is unchanged.
- The hex rule is tuned for combat with packs of 6 to 16 enemies: rock along the chamber edge, a few outcrops, passages at least two cells wide wherever possible, about 60 to 75 % open floor per chamber.
- Labyrinthos stays installed and selectable so the owner can compare; removing it later is one setting and one package.
- Only deep `rot-js/lib/...` imports (the package root pulls in DOM display code). rot's square-only generators (`Digger`, `Uniform`, `Rogue`, mazes) use wall-clock time limits and are not used.

Out of scope: hubs, enemy placement, using `hexFov` / `hexPath` in the game (they have no caller yet), removing Labyrinthos.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `labyrinth-interiors`: cave interiors come from a selectable engine, rot-js by default; hex field of view and path helpers are added.

## Impact

- Package: `rot-js@2.2.1` (BSD-3-Clause), pinned exactly.
- Code: `src/sim/level/rotAdapter.ts` (new), `labyrinth.ts`, `tuning.ts` (`LABYRINTH`), `src/engine/libraryRegistry.ts`, debug library lab sample.
- Golden level hashes change only for sectors that roll cave interiors.
- Tests: `tests/unit/level/rotCaves.test.ts` (new), `tests/unit/level/labyrinth.test.ts`.
- Archive order: `labyrinth-layouts` first (it creates the `labyrinth-interiors` spec this change modifies).
