# Proposal: Idle enemies and outpost crew wander

## Why

Sleeping packs stand on one spot until they see the player, and the crew of an outpost walks the same rectangle of half a metre by one metre. Both look switched off (Collex-4duw).

## Owner decision

- 23 Dec 2026: Yuka stays at 0.7.8. Its own wander behaviour calls `Math.random`, which the simulation may not use, so Collex gets its own, drawn from the seed of the simulation.

## What Changes

- Sleeping enemies of a room pack stroll a few steps around their place, rest and stroll on. Guards, elites, corridor patrols, turrets and the guards of a locked store stay as they are.
- The bystanders of an outpost stroll around their spot in the same way, and stand and look at a player who comes close.
- Every wanderer draws from a random stream of its own, so loot, spawns and fights keep their rolls.
- Wandering never wakes a pack, never leaves the room and keeps away from its edges, where the doors are.

## Capabilities

### Modified Capabilities
- `enemy-movement-and-roaming`: idle packs wander.
- `npc-routines`: bystanders wander instead of walking a fixed loop.

## Out of scope

The three operators keep their shifts. No new package, asset, sound or save field.

## Impact

- New: `src/sim/ai/wander.ts`, `src/sim/systems/enemies/wandering.ts`. Wiring: `enemies/roaming.ts`, `npc/routines.ts`, `systems/npcs.ts`.
