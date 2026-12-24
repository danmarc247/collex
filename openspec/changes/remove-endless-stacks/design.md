# Design: Remove the endless Stacks

Skills: `level-generation`, `game-systems`, `ink-story`, `test-strategy`.

## Decision: keep one floor, unchanged

The former floor 1 stays as the preview floor. Its pinned hash (`tests/golden/levels.json`, `stacks/7/1`) is the same as before, so the Debug previews look as they did. One random draw that fed the plywood of deeper floors is kept, unused: without it the decoration of every seed would change.

The floor keeps its 600 enemies. The step-time tests and benchmarks use it as the heaviest sector.

## Decision: old saves

`bestDepth` is optional when a save is read and is never written. A save without an Outpost record used it to tell which Outposts were open. Dropping it would close Outposts for such a character. The shop level of such a save falls to what its cleared sectors give.

## Decision: story

Every chapter was already reachable through the campaign. The Stacks were a second way in for chapters 5, 8, 9 and 13. Passive knowledge loses the part from best depth and keeps its cap of 25, which deaths and Friction still reach.

## Left alone

- `regional-tilesets`: the rotation of 14 tilesets picks the look of the preview floor.
- `gameplay-rulebook` (an open change) no longer describes the endless floors either.
