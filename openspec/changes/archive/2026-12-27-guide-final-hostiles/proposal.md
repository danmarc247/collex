## Why

A bearing can point straight into a wall when the last enemy is a turret in the next room. Finding the right door interrupts the fight and loot loop.

## What Changes

Show a short route to the closest reachable remaining enemy on the corner radar during cleanup. Keep enemy positions off the full map and respect manual pins.

## Capabilities

### Modified Capabilities

- `minimap` — show the next few steps of the path through known floor.
- `enemy-tactics` — let awake enemies pursue around long walls even before cleanup.

## Impact

Minimap feed and radar painter. No new map searches or saved state.
