# Proposal: Zone points of interest

## Why

Killing is the only thing to do in a Zone. The code places no rewarded side room, no choice and no reason to leave the direct path, although a floor is up to 196 x 196 cells. The random events planned in `arpg-campaign-and-build-depth` 1.4 interrupt the walk; they do not reward exploring.

## What Changes

- One or two optional places per floor, off the main path and marked only when near.
- Three kinds: a locked store with loot, a power relay with a timed bonus, and a rigged offer with a known price.
- None is needed to finish a floor.

## Capabilities

### New Capabilities
- `zone-points-of-interest`: placement, kinds, rewards.

### Modified Capabilities
- None.

## Out of scope

- Field events (`Collex-xlxh.4`), bounties (`Collex-u4ps`) and quests.
- Collectables and achievements.

## Open for the owner

- `GAME.md` does not mention optional places. Approve them, or drop this change.

## Impact

- `src/sim/level/generate.ts`, `src/sim/level/placement.ts`, new system in `src/sim/systems/`, `src/game/view/level/`, minimap markers.
- No new package or asset source.
