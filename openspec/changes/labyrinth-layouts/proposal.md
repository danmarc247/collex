## Why

The owner asked for Labyrinthos.js to shape level layout. The package (`labyrinthos@1.1.2`) was installed and wrapped in `src/sim/level/labyrinthosAdapter.ts`, but nothing used the adapter, and the adapter read the cellular-automata output inverted. Sectors should now really use it, without changing the hub, the anchor rooms or the layout of seeds that do not roll it.

## What Changes

- Some sectors get Labyrinthos cellular-automata cave interiors in a few plain combat chambers: rock outcrops and ragged rock along the chamber edge, walled like any other edge.
- The choice is made from the sector's own seed on a separate RNG stream (`labyrinth`), so layout, decoration, spawns and lights of every sector keep their streams. Chance per sector: tenement 30 %, foundry 40 %, stacks 35 %, stacks from depth 3 on 55 %.
- Start, exit, elite or boss chambers, anchor rooms, corridor lanes and each chamber's centre stay as they were. Chamber floor that the rock cuts off is filled in, so connectivity does not change.
- The adapter reads each algorithm's tile convention correctly and no longer offers `Metroidvania`, which calls `Math.random()`.

## Capabilities

### New Capabilities
- `labyrinth-interiors`: when a sector uses Labyrinthos cave interiors, which chambers get them, and what must stay intact.

### Modified Capabilities

None.

## Impact

- Code: `src/sim/level/labyrinth.ts` (new), `labyrinthosAdapter.ts`, `generate.ts`, `tuning.ts`.
- Package: none new; `labyrinthos@1.1.2` is already a dependency (licence AGPL-3.0, noted for the owner).
- Golden level hashes change only for sectors that roll the interiors: `stacks/7/1` and `stacks/7/6`.
- Tests: `tests/unit/level/labyrinth.test.ts`.
