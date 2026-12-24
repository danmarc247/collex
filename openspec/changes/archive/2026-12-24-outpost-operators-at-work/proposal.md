## Why

The operators at the stations of Outpost-04 stand like statues: their files have a skeleton, but the view merges them into still geometry and only turns the head (`Collex-qrk.2`). Outposts II to V have box-kit stations and standard figures instead of the models of Outpost-04, and nobody there reacts to a click (`Collex-qrk`).

## What Changes

- The three operators keep their skeleton. Each has a working loop that fits the station (compares two pads, plugs a probe in and out, taps on a tablet) and the idle loop of its file, with a soft change and its own start time. They stop working and turn to the player who comes near.
- Out of view the motion stops. With reduced motion everybody keeps a still pose and only the head turns.
- Outposts II to V use the station models and operators of Outpost-04 in the colours of their Sector. Only the gate stays a kit piece.
- A click on a person at a station works in every outpost.
- In Outpost-04 the crew that walks keeps a few steps away from the operators.
- The kit stations and the standard staff figures with their three model files are gone.

## Capabilities

### New Capabilities
- `outpost-operators`: the stations of the five outposts and the people who work there.

### Modified Capabilities
None.

## Out of scope

- New models or clips. Rules, collision and services of the stations stay the same.

## Impact

- `src/game/view/level/stations/`: `stationsView.ts`, `stationBuilders.ts`; new `stationModels.ts`, `stationPalette.ts`, `foundrySigns.ts`, `operatorModel.ts`, `operatorFigure.ts`, `operatorMotion.ts`, `frustumOf.ts`.
- `src/game/view/zones/hubGalleryView.ts`: the older consoles of Outpost III stay only at the gate.
- `src/game/view/actors/`: the staff leaves the staged cast.
- `src/sim/level/hubs/npcRoutes.ts`: three places in Outpost-04. The walking crew stands elsewhere there; level hashes stay the same.
- Debug → REVIEW: `operators-at-work` and `operators-at-work-iv`. The MODELS tab shows the work and idle loops.
- Look change: the owner can judge it in the jumps (rule 13).
