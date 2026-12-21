# Design: Campaign level pacing

Skills: `game-systems`, `test-strategy`. Changes `src/sim` only.

## Decision: budget per Zone, not a lower XP constant

- **Lower `killBase` and `killPerLevel`.** Simple, but every change to pack size breaks the pacing again. That is how the current state came about.
- **Budget per Zone (chosen).** The pacing follows the level table whatever the density is, so the owner can change enemy counts freely.
- **XP for goals instead of kills.** Fits story games; this game's first pillar is killing in masses.

## Decision: split per floor

Floors are generated one at a time, so the rank weights of a whole Zone are not known at the first kill. Every floor therefore gets an equal share, divided by the weights on that floor. The boss spawns late; its weight of 8 is reserved on the last floor.

## Decision: factor 1.15

The level-difference factor pays less than 1 on average, because the player outgrows a Zone while clearing it and most small enemies stand below the Zone level. A simulation with 170 enemies per floor gave these levels after each Zone:

| Factor | Zone 3 | Zone 9 | Zone 12 | Zone 15 |
|---|---|---|---|---|
| 1.15 | 7.1 | 19 | 24.1 | 27.2 |

From 27.2 it takes about 6 clears to reach 30.

## Notes

- Budgets before the factor: Zone 1 (level 1 to 3) 222 XP, Zone 2 331, Zone 3 492, Zone 6 1,621, Zone 8 3,592. Level 27 to 30 needs 65,244 XP; divided by 5.5 clears this gives 11,860.
- `enterLevel()` already knows Zone, floor and floor count, so the plan is made there. Bosses and enemies placed at load are in the plan; everything spawned later is a summon and pays nothing.
- Paid enemies are stored per Zone and floor by their place in the spawn list. The list is the same for the same seed. Killing the boss ends the run and drops the Zone's record.
- The save schema accepts whole XP only today; widen it and keep old saves valid.
- `xp-leveling` also says the cap is 99. The code caps at 30. Correct that text when this change is archived.
