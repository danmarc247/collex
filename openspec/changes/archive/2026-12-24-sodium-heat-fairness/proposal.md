# Proposal: Heat in Sodium Lightbox leaves time to fight

## Why

In Sodium Lightbox the heat meter of a hero who does nothing is full after 14 s, and at the level of the Zone the heat alone kills after 29 s. The only place that cools is one pylon on a floor about 180 m wide, and nothing warns before the meter is full (Collex-twov).

## Decision

- 24 Dec 2026, lead session on behalf of the owner ("fix all bugs, go with the recommendations"): this is a defect. A hero of the Zone's level without heat protection can fight on one spot away from vents and pools for at least 60 s without dying of heat.

## What Changes

- Farther than 2 m from every pool and vent the rig cools down by itself in Sodium Lightbox. Base cooling rises from 0.08 to 0.1 per step. Ambient heat stays 0.12, so heat still rises there, six times slower.
- An overheated rig there takes no heat from the air until it is back at 80. Before, a rig that had overheated once stayed overheated until it reached the pylon or the hero died.
- In and beside pools and vents nothing changes. Ferrofluid Forge and Amber Dew keep their values: they already meet the target.
- At 70 heat the rig warns once with a sound, and the heat meter of the dock says HEAT HIGH. It warns again only after the heat was below 60. The meter now also says OVERHEAT.
- The dock shows beside the heat meter how many vials and cleats the hero carries. Until now only the old bars at the bottom left showed that, and a style rule hid them at every size. Those bars are removed (Collex-2d52).
- Debug → REVIEW jump `heat-warning`.
- The hint after a death by overheating says how to cool down.

Out of scope: burns from enemies and the ground, more pylons, prices and strength of the consumables.

## Capabilities

### Modified Capabilities
- `foundry-and-ferrofluid`: how heat rises and falls in Sodium Lightbox, and the warning in all of Sector II.

## Impact

- `src/sim/systems/foundry/` (new `heat.ts`), the hazard event list, `src/game/hud/heatRail.ts` (taken out of `actionDock.ts`), `supplyCounts.ts` and `dockMeters.ts` in the same folder, one sound, one REVIEW jump. No save change, no package, no asset.
