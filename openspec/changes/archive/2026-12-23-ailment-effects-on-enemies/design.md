Skills: `threejs-webgpu-tsl`, `game-feel`, `look-and-lighting`, `game-audio`, `test-strategy`.

## State or event

What lasts is read from the observation of each frame: the ailments of an enemy and the slag clouds. A mark
can therefore never outlive what it stands for, also after travel. What happens once comes from events: the
five combos and the callouts.

## Ailments on the body

| Option | For | Against |
|---|---|---|
| A. Sprites around the enemy | easy to see | hides the figure, more overdraw in a crowd |
| B. A second mesh per ailment | strong shape | draw calls grow |
| C. A pattern in the surface of the figure | no draw call, stays on the body | small on far figures |

Chosen: **C**. The table of `jointedBatch.ts` already holds a light value per part. The same number now also
holds four flags. Bosses and the plain drones get the same pattern through their own materials.

| Ailment | Tint | Pattern | Motion |
|---|---|---|---|
| Burn | orange | upright tongues, strongest at the feet | rises |
| Poison | green | round drops | runs down |
| Shock | violet to cyan | thin zigzag lines around the body | travels slowly, never blinks |
| Cold | pale ice | hard-edged frost plates from the top down | none |

Burn, poison and shock use the colours of the player's own glow. With reduced motion or reduced flashing all
patterns stand still. They differ in shape, so they stay readable.

## Combos

Rings, particles and the small light pool that exist already, with one ring entry per combo. The ring ends at
the radius of the damage. The slag mark is a plain disc without the hazard stripes of enemy attacks, because
the cloud hurts enemies only. Its rim is the true radius and its filling shrinks with the remaining time.

## Limits

At most 3 combos within 0.2 s throw particles; the rings of all are drawn. Callouts: one per enemy in 3 s, one
in 0.35 s overall, 3 at once.
