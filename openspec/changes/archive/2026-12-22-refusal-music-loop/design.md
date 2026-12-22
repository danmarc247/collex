## Context

The Collapse suspends the game's audio context and plays its own rumble and sweep, which are cut hard at the snap.

## Decisions

- **Silent during the Collapse.** Music over it would hide the cut to black. The loop stops with the HUD transition and returns at the prompt.
- **One context.** The prompt wakes the shared context instead of opening another, so master volume and limiter still apply. Effects and ambience are set to zero because the place is gone.

## Risks / Trade-offs

- Without `refused.mp3` the prompt stays silent, as before.
