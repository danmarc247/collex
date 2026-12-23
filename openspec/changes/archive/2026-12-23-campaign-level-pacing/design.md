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

## Decision: material per floor stays, items follow the kills

Decided by the coordination session for the owner on 22 Dec 2026; the owner can still change it. Lower enemy counts would have cut loot to about 37 percent.

- **Scrip, tape, redactions:** same per floor as before. The factor per kill is the reference count divided by the enemies really placed, so it also holds when counts change again.
- **Items:** the drop table's chance per kill. Clears are faster with fewer enemies; with the factor, an estimated 1,250 items per hour would drop instead of about 450 and fill the 40-slot bag every 1 to 3 minutes.

`CAMPAIGN_XP.itemsPerFloor` and `materialPerFloor` set this separately: 0 is the drop table per kill, 1 is the same per floor.

Expected loot of one full clear without boss and chests: before the lower counts → now. Average of 3 seeds, Friction and Compliance 0, Sector II without affixed enemies.

| Zone | Enemies | Items | Scrip | Tape |
|---|---|---|---|---|
| `corroded_noir` | 1433 → 532 | 237 → 92 | 7,631 → 7,802 | 277 → 287 |
| `subdeck_media` | 1949 → 706 | 322 → 122 | 14,883 → 14,868 | 579 → 588 |
| `cyanotype_vault` | 2444 → 877 | 405 → 153 | 24,269 → 24,254 | 979 → 987 |
| `sodium_lightbox` | 1579 → 570 | 493 → 182 | 33,436 → 33,366 | 3,352 → 3,345 |
| `ferrofluid_forge` | 2099 → 756 | 655 → 242 | 44,467 → 44,488 | 4,458 → 4,460 |
| `amber_dew` | 2649 → 942 | 827 → 302 | 56,112 → 55,610 | 5,626 → 5,575 |
| `bloom_gallery` | 1579 → 570 | 257 → 97 | 30,100 → 30,027 | 1,205 → 1,194 |
| `triptych_monolith` | 2099 → 756 | 340 → 130 | 44,746 → 45,278 | 1,841 → 1,851 |
| `polarized_prism` | 2649 → 942 | 428 → 161 | 62,656 → 62,776 | 2,584 → 2,583 |

## Notes

- Budgets before the factor: Zone 1 (level 1 to 3) 222 XP, Zone 2 331, Zone 3 492, Zone 6 1,621, Zone 8 3,592. Level 27 to 30 needs 65,244 XP; divided by 5.5 clears this gives 11,860.
- `enterLevel()` already knows Zone, floor and floor count, so the plan is made there. Bosses and enemies placed at load are in the plan; everything spawned later is a summon and pays nothing.
- Paid enemies are stored per Zone and floor by their place in the spawn list. The list is the same for the same seed. Killing the boss ends the run and drops the Zone's record.
- The save schema accepts whole XP only today; widen it and keep old saves valid.
- `xp-leveling` also says the cap is 99. The code caps at 30. Correct that text when this change is archived.
