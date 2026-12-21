# Design: Campaign level pacing

Skills: `game-systems`, `test-strategy`. Changes `src/sim` only.

## Decision: budget per Zone, not a lower XP constant

- **Lower `killBase` and `killPerLevel`.** Simple, but every change to pack size breaks the pacing again. That is how the current state came about.
- **Budget per Zone (chosen).** The pacing follows the level table whatever the density is, so the owner can change enemy counts freely.
- **XP for goals instead of kills.** Fits story games; this game's first pillar is killing in masses.

## Notes

- The weight sum must be known before the first kill. Floors are generated one at a time, so use the planned spawn total and elite share per floor and correct the last floor by the real remainder.
- Budgets for reference: Zone 1 (level 1 to 3) 222 XP, Zone 2 331, Zone 3 492, Zone 6 1,621, Zone 8 3,592. Level 27 to 30 needs 65,244 XP; divided by 5.5 clears this gives 11,860.
- The save schema accepts whole XP only today; widen it and keep old saves valid.
- `xp-leveling` also says the cap is 99. The code caps at 30. Correct that text when this change is archived.
