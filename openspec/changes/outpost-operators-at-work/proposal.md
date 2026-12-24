## Why

The operators at the stations of Outpost-04 stand like statues: their files have a skeleton, but the view merges them into still geometry and only turns the head (`Collex-qrk.2`). In Outposts II to V the staff does move, but nobody sees it: the figure of the shop stands inside the shelf wall and the figure of the records desk sits inside the closed booth.

## What Changes

- The three operators of Outpost-04 keep their skeleton. Each has a working loop that fits the station (compares two pads, plugs a probe in and out, taps on a tablet) and the idle loop of its file, with a soft change and its own start time. They stop working and turn to the player who comes near.
- The staff of Outposts II to V stands beside the station, works in bouts with clips it already has, and turns to the player.
- Out of view the motion stops. With reduced motion everybody keeps a still pose and only the head turns.
- Outpost I no longer gets a second, hidden set of staff behind its operators.

## Capabilities

### New Capabilities
- `outpost-operators`: what the people at the stations of the five outposts do.

### Modified Capabilities
None.

## Out of scope

- The crew that walks around (`npc-routines`), new models or clips, new station models for Outposts II to V (`Collex-qrk`), and anything in the simulation.

## Impact

- `src/game/view/level/stations/`: `operatorMotion.ts`, `operatorModel.ts`, `operatorFigure.ts` (new), `stationsView.ts`, `stationBuilders.ts`.
- `src/game/view/actors/`: `castMotion.ts` (new), `cast.ts`, `tuning.ts`, `anim-table.ts`.
- Debug → REVIEW: `operators-at-work` and `operators-at-work-iv`. The MODELS tab shows the work and idle loops.
- Look change: the owner can judge it in the jumps (rule 13).
