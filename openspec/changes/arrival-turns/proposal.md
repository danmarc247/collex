# Circle in on every arrival

## Why
The owner missed the camera circling in. The opening had been cut to one turn, the other arrivals turned by 18 to 30 degrees only, and a stall right after loading could use up the whole move.

## What Changes
- Zone 0 opens with two full turns.
- Every other Zone turns by 90 degrees and every Outpost by 45, from slightly above to the play view.
- A long frame moves an arrival on by at most a quarter of a second.

## Impact
`src/game/camera.ts`, spec `map-arrivals`.
