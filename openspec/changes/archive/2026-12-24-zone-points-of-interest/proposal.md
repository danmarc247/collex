# Proposal: Zone points of interest

## Why

Killing is the only thing to do in a Zone. The code places no rewarded side room, no choice and no reason to leave the direct path, although a floor is up to 196 x 196 cells. The random events once planned in `arpg-campaign-and-build-depth` (withdrawn on 23 December 2026) would interrupt the walk; they do not reward exploring.

## What Changes

- A trial in Zones 2 and 3 of Sector I: one optional place per floor, off the main path and marked only when near.
- Two kinds: a locked store with loot, and a rigged offer with a known price.
- None is needed to finish a floor.

## Capabilities

### New Capabilities
- `zone-points-of-interest`: placement, kinds, rewards.

### Modified Capabilities
- None.

## Out of scope

- Field events (`Collex-xlxh.4`), bounties (`Collex-u4ps`) and quests.
- Other Zones and a third kind (a power relay with a timed bonus). They need a new change after the owner has judged the trial.
- Collectables and achievements.

## Owner decision, 21 Dec 2026

"Let's try it." The owner plays the trial and decides whether it spreads, changes or goes.

## Impact

- `src/sim/level/generate.ts`, `src/sim/level/placement.ts`, new system in `src/sim/systems/`, `src/game/view/level/`, minimap markers.
- No new package or asset source.
