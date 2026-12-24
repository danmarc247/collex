## Why

Below 20 frames per second the game plays in slow motion, because it runs at most three steps of 1/60 s per picture, and it says nothing about it. The automatic resolution does not help the slowest computers either: it takes every frame over 250 ms for a stall and starts again, so it never scales down. The owner decided on 23 Dec 2026 that the game offers lower graphics quality and never changes it without the player's yes.

## What Changes

- When play stays below 20 frames per second for 10 seconds, a quiet notice offers lower graphics quality, once per session.
- The automatic resolution also scales down when long frames follow each other. A single long frame stays a stall.

Out of scope: changing quality without asking, a benchmark at the start, new quality tiers.

## Capabilities

### New Capabilities
- `slow-game-notice` covers when a slow game asks for lower quality and how the player answers.

### Modified Capabilities
- `quality-tiers` gains the rule for computers whose frames are always long.

## Impact

Collex-bwbi. `src/engine/slowFrames.ts`, `src/engine/adaptiveResolution.ts`, `src/game/game/slowGame.ts`, `src/game/hud/slowNotice.ts`. No new package and no change to the simulation.
