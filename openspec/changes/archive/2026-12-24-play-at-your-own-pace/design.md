## Decisions

- Speed scales the time that is turned into fixed steps, not the length of a step. The simulation stays deterministic, and pictures between steps are still interpolated.
- While a panel holds the game, a queued command (equip, buy, socket) still runs one step, so that the panel shows its result.
- Aim assist only changes the aim point in the actions, and only while an attack or skill is asked for. It never picks where the hero walks, and never overrides an enemy under the cursor or one that is locked.
- The attack toggle ends when a menu opens, when the hero walks by keys after a click attack, and when nobody is left to hit after a click.
