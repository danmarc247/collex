## Why

Break up combat chambers with seeded rock formations while preserving routes, reserved rooms and the other random streams.

## What Changes

Define the sector roll, chamber selection, safe lanes and connectivity checks. The separate `rot-hex-caves` change supplies the mask engine after the owner removed Labyrinthos.

## Capabilities

### New Capabilities
- `labyrinth-interiors`: layout rules shared by cave sectors.

## Impact

The carving pass runs in `src/sim/level/labyrinth.ts` before wall construction. Verify generated levels and golden hashes, then review the appearance in game.
