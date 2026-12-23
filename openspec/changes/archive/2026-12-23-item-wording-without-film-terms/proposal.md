# Item texts without film wording

## Why

`DESIGN.md` bans film-set wording through Sector II, but the item flavour spec prescribed the name suffixes Take, Cut, Reel and Slate. The owner decided on 23 December 2026 that `DESIGN.md` applies and the spec changes. Items of every tier use one generator in all Sectors, so its texts stay free of these words everywhere.

## What Changes

- Tier 5 suffixes become Batch, Lot, Series and Unit. The film words in the other name templates, tells, relics, cue cores, socket pairs and stat labels are replaced.
- A saved item with an earlier name shows the present one.
- Item ids, effects, values and the order of random rolls stay the same.

## Capabilities

### Modified Capabilities

- `item-flavor`: name tables, placeholders, bricks and saved names.

## Impact

`src/sim/items/`, item icons, and the specs of open changes that name the cue cores. Story and dialogue are out of scope.
