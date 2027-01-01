## Context

The first frame after travel can take longer than a short camera sweep. Letting it advance the entire move hides the arrival.

## Decisions

Keep arc, pullback, pitch and duration together in `ARRIVALS` in `src/game/camera.ts`. Zone 0 gets two turns in five seconds. Ordinary Zones get a quarter turn in 2.2 seconds. Outposts start higher and take two seconds for an eighth turn. The finale retains its separate near-overhead approach.

The camera advances by at most 250 ms on a single frame. Simulation time and input remain independent. Reduced motion and automated test entry skip the sweep and glitch.

## Trade-offs

A slow frame can lengthen the arrival in real time. The previous single turn remains available only as the comparison jump.
