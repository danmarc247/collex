## Why

The owner said on 19 Dec 2026: "The maps are still fairly small." A sector is a square of 128 to 148 cells a side today (`SECTOR_PARAMS[theme].size`), stacks grow by 8 cells a floor up to 176, and the level schema allows at most 220. The owner also wants mob density to keep rising, so a bigger sector must not simply spread the same enemies thinner.

## What Changes

- Sector side length grows in two measured steps: first to about 1.25 times today's size, then to about 1.5 times, each step taken only when the budgets below still hold.
- The level schema limit rises from 220 to 320 cells a side; the stacks cap `STACKS_SCALING.maxSize` rises with it.
- Enemy totals follow floor area: enemies per 100 floor cells stays at or above today's value at every depth, up to `MAX_SPAWNS`. If the cap would cut density, the cap is the owner's decision.
- Room and corridor counts grow with the area; room sizes stay as they are, so a bigger sector has more places, not emptier ones.
- Generation, simulation step and frame budgets are measured before and after each step and written into the bead.

Depends on two performance beads, because today's renderer and actor handling do not scale with area: `Collex-zg4` (walls and floors are one mesh each, so nothing is culled) and `Collex-acg` (a skinned actor exists for every enemy in the level).

Out of scope: new themes, new room templates, streaming or chunked loading of a sector, changing hubs (see `hub-maps`).

## Capabilities

### New Capabilities
- `sector-scale`: how large a sector is, how enemy totals follow its area, and the budgets a larger sector must keep.

### Modified Capabilities

None.

## Impact

- Code: `src/sim/level/tuning.ts` (`SECTOR_PARAMS`, `STACKS_SCALING`), `src/sim/level/schema.ts` (size limit), `src/sim/level/placement.ts` and `placementTuning.ts` (totals by area), minimap and world map scaling.
- Tests: level golden hashes for every sector, e2e snapshot and screenshot goldens, the step-budget and generation-time checks (to be moved to `tests/bench` first).
- Budgets in `GAME.md` are binding; this change may not raise one.
- Bead: `Collex-se9`.
