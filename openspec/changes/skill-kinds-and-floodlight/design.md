# Design

Skills that apply: `game-systems`, `threejs-webgpu-tsl`, `game-feel`, `test-strategy`.

## Skills that last

The cast itself does not change: energy, phases, cooldown, dodge cancel. In its first active step a skill of a new kind leaves a `LastingEffect` in `skills/lasting.ts`. That list belongs to the world and the level, is advanced once per step inside `skillsStep`, and is never saved. It empties on death and on a change of level.

- Damage is fixed when the effect starts, so a later change of weapon does not matter.
- Every effect has its own list of struck targets. A cast that follows does not disturb it.
- A second cast of the same reflection or buff replaces the first. Nothing stacks.
- Reflection runs before `projectileStep`, so `projectiles.ts` stays as it is. A returned shot is an ordinary shot of the player with the skill's damage, never with that of the enemy. Thrown canisters fly over it.
- The buff adds to the stat sheet the way `adrenalineSpeed.ts` does, and takes the same amount off again.

## Strobe

`strobeCone.ts` is called after the third strike. It deals no damage: a baton with a free ranged hit would be stronger than the baton. Normal enemies stagger at once, each at most every 180 steps. Elites and bosses only get stagger build-up under the existing boss limits. Sleeping enemies stay asleep. Walls stop the light.

## View

- Marks that last are read from the observation, moments come as the event `heroEffect`.
- All marks use the pooled decal batch. Marks of the hero are cyan or amber outlines without hazard stripes, and each kind has its own shape: hexagon (strike), double ring (reflection), circle that empties (zone), star (buff).
- The light cone starts at most every 0.35 s, below three flashes per second. With *Reduce flashing* it fades in and out at a low level and no light is lit.

## Balance

Damage per second of cooldown stays inside the range of the existing gear skills (0.30 to 0.69 of weapon damage). The template playthroughs run before and after.
