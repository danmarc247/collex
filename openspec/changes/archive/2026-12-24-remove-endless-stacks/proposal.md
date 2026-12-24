# Proposal: Remove the endless Stacks

## Why

The endless floors came before the campaign. The five Sectors, the final map and the repeat visits now hold everything the owner wants to play, and the Stacks still changed numbers of the campaign: the shop level, the story unlocks and the saves (Collex-64a1).

## Owner decisions

- 23 Dec 2026: the endless Stacks go, with code, texts, tests and spec text.
- The scene id `stacks` stays: the final map and the Debug previews of Sectors III to V run in it.

## What Changes

- The gate accepts no travel to the Stacks. The Debug button DEPLOY: STACKS is gone.
- The scene `stacks` is one floor of 196 cells at enemy level 3. Its exit leads to the Outpost.
- No best depth is counted, shown or saved. The shop level is round(1 + 0.75 × sectors cleared).
- Chapters 5, 9 and 13 unlock only in Sectors III, IV and V. The bark for entering the Stacks is gone.
- An older save still loads. Its best depth only helps to find the Outposts it had opened.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `sector-growth`, `enemy-placement`, `enemy-ecology`, `labyrinth-interiors`, `enemy-tactics`: one Stacks floor instead of a rising row.
- `xp-leveling`, `saves-settings`, `death-recap`: no best depth.
- `story`, `finale-stage`, `debug-view`: no endless floor as a place.

## Impact

- `src/sim/level`, `src/sim/systems/flow`, `src/sim/save`, `src/game/hud`, `src/game/story`, `story/*.ink`.
- No new package or asset.
