## Why

The registry of species (`src/sim/enemies/ecology.ts`) gives every species a scale and a speed multiplier. The world map and the debug atlas read them, but in the game only the health multiplier counts. A Mite of the swarm is as large and as slow as any other runner, and a Juggernaut looks like any enforcer. Bead Collex-6jn.6.2.

## What Changes

- The speed multiplier and the scale of the species count for every ordinary and elite enemy a floor is built with.
- The size of the body and the reach of melee attacks grow and shrink with the figure, so hits, floor marks and collisions fit what the player sees.
- The figure, the corpse and the flying enemies are drawn at the scale of the registry.
- Shots and throws keep their range. Guards of a floor and Zone bosses keep the body and the speed they are tuned with.

## Capabilities

### Modified Capabilities

- `enemy-ecology`: two new requirements, *Speed and size of a species* and *Body and reach fit the visible size*.

## Impact

- New: `src/sim/enemies/speciesBody.ts` (numbers), `src/sim/systems/enemies/species.ts` (species of a living enemy).
- Changed: spawn block of `enterLevel.ts`, enemy step, wind-up, strike and turn taking, promotion to elite, the observation of an enemy, figure and drone drawing.
- Balance: small enemies reach less far and are quicker, large ones the reverse. The template playthroughs are run and reported; balance is not changed here.
- Enemies that are added during a fight (summons) have no species and stay as they are.
- No new package.
