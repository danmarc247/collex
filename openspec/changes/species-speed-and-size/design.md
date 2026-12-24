# Design: speed and size of a species

## One factor per enemy

The registry's scale is the height of a figure relative to the player's 1.7 m. The view already draws each kind at such a height (stand-in 0.90, runner 0.95, enforcer 1.24, heretic 1.04), and an elite 1.52 times as large. The size factor of an enemy is therefore

`scale of the species / height of its kind`, and for an elite species also divided by 1.52, because its scale already holds the growth of an elite.

The heights moved to the simulation (`KIND_SIZE`), and the view reads them from there, so both work with the same numbers. A drone has no such height; it counts as 0.95, the scale of its core species, which keeps its present size.

The factor multiplies the height of the figure, the radius of the body, and for melee kinds the reach, the start distance, the length of a lunge and the distance of a slam. The floor mark is made from the same reach, so mark and hit agree.

An ordinary enemy that becomes an elite on waking keeps its factor and grows as every elite does.

## What stays

- **Shots and throws** keep their range: it is a property of the shot, not of the body.
- **Guards and Zone bosses** keep their body and speed. Their size was approved by the owner, and fight length and arena gaps are tuned to it.
- **Abilities with their own radius** (auras, pounces, blasts) keep it.
- **Radius below 1 m**: every resulting body stays below it, so no ordinary enemy needs the wide route of a guard.

## Where it is kept

The factor belongs to one living enemy and is released with it (`createEnemyMap`). The scaled numbers are made once per enemy and archetype, not every step. A corpse keeps the size its figure had.
