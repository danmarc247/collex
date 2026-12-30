
## Give each rarity a lasting equipment role

Prototype T1–T6 multipliers 1.00, 1.08, 1.16, 1.22, 1.27, 1.32 against current 1.00, 1.14, 1.32, 1.56, 1.88, 2.35. Model calibration at +0, +7 and +15. Rebalance enemy health, damage, armour and retention together. Gate rollout on comparable level-matched boss times (median within 5% of baseline), survivability, roughly one useful upgrade per ten drops overall, higher early and lower late. Use the same seeds and pickup policy. Preserve quantity, existing items and tier odds. Coordinate with bench-preview and signature-tradeoffs.

## Settled for implementation

The owner asked on 30 December 2026 to implement the whole roadmap. The lead session settled these points. The owner can reopen any of them.

- T1 gains craft slots and T2 gains one peak roll above the T3 maximum of the same affix. T3 keeps the highest flexible count.
- T4 keeps its relic and gains a pair of affixes that support each other. T5 carries one skill change. T6 keeps its drawback and always states it.
- Items in old saves keep their stored stats, affixes and value. New rules apply to new drops only.
- The compressed table lives beside the current one behind a single constant. It becomes active only when task 1.4 meets every gate in this design. If a gate fails, the current table stays and the measurement is recorded.
- Rolls that need new random draws use a derived stream, so existing drop sequences do not move.

## Baseline (task 1.1)

Recorded on 30 December 2026 on top of commit 0a5e0b41, before any rule of this change:
`node scripts/rarity-sim.ts --arms current`. Four weapons and six seeds (7, 11, 23, 31, 47, 59), 576 boss fights, each played twice.
One character per weapon and seed kills everything in all 15 zones, repeats the last Sector up to level 30, and puts on
every find that raises damage times survival by more than 1 %. "+0", "+7" and "+15" are the calibration of everything
it wears; finds have none. Time: the scripted player cannot die. Won and health lost: the same fight, mortal, with three
stims; health lost is in shares of the maximum. A band mixes several bosses, so compare cells, not rows.

### Bosses, table "current"

| Level | Weapon | Fights | +0 time (s) | +0 won | +0 health lost | +7 time (s) | +7 won | +7 health lost | +15 time (s) | +15 won | +15 health lost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1-7 | baton | 12 | 188 | 50.0 % | 2.97 | 142 | 91.7 % | 2.06 | 102 | 91.7 % | 1.55 |
| 1-7 | halberd | 12 | 249 | 8.3 % | 3.29 | 198 | 25.0 % | 3.26 | 165 | 50.0 % | 2.82 |
| 1-7 | rifle | 12 | 130 | 100.0 % | 1.11 | 96 | 100.0 % | 0.39 | 76 | 100.0 % | 0.20 |
| 1-7 | shotgun | 12 | 254 | 91.7 % | 1.70 | 183 | 100.0 % | 0.79 | 146 | 100.0 % | 0.49 |
| 8-16 | baton | 10 | 69 | 100.0 % | 0.65 | 58 | 100.0 % | 0.34 | 48 | 100.0 % | 0.21 |
| 8-16 | halberd | 10 | 61 | 90.0 % | 0.91 | 40 | 100.0 % | 0.46 | 33 | 90.0 % | 0.48 |
| 8-16 | rifle | 10 | 108 | 100.0 % | 0.56 | 76 | 100.0 % | 0.18 | 61 | 100.0 % | 0.20 |
| 8-16 | shotgun | 10 | 105 | 100.0 % | 0.69 | 85 | 100.0 % | 0.10 | 74 | 100.0 % | 0.05 |
| 17-24 | baton | 14 | 76 | 100.0 % | 0.45 | 64 | 100.0 % | 0.32 | 45 | 100.0 % | 0.17 |
| 17-24 | halberd | 14 | 75 | 100.0 % | 0.34 | 58 | 100.0 % | 0.18 | 48 | 100.0 % | 0.16 |
| 17-24 | rifle | 14 | 101 | 100.0 % | 0.10 | 89 | 100.0 % | 0.09 | 83 | 100.0 % | 0.07 |
| 17-24 | shotgun | 14 | 79 | 100.0 % | 0.00 | 50 | 100.0 % | 0.00 | 44 | 100.0 % | 0.00 |
| 25-30 | baton | 12 | 46 | 100.0 % | 0.06 | 39 | 100.0 % | 0.06 | 34 | 100.0 % | 0.04 |
| 25-30 | halberd | 12 | 58 | 100.0 % | 0.07 | 46 | 100.0 % | 0.06 | 41 | 100.0 % | 0.03 |
| 25-30 | rifle | 12 | 60 | 100.0 % | 0.04 | 70 | 100.0 % | 0.00 | 59 | 100.0 % | 0.00 |
| 25-30 | shotgun | 12 | 73 | 100.0 % | 0.00 | 53 | 100.0 % | 0.00 | 43 | 100.0 % | 0.00 |

### Finds, table "current"

| Level | Weapon | Finds per run | Useful, worn +0 | worn +7 | worn +15 |
| --- | --- | --- | --- | --- | --- |
| 1-7 | baton | 96 | 21.6 % | 13.4 % | 10.3 % |
| 1-7 | halberd | 96 | 21.4 % | 12.9 % | 10.1 % |
| 1-7 | rifle | 96 | 22.3 % | 14.3 % | 11.0 % |
| 1-7 | shotgun | 96 | 22.5 % | 13.6 % | 10.8 % |
| 8-16 | baton | 157 | 12.1 % | 5.3 % | 4.2 % |
| 8-16 | halberd | 157 | 12.1 % | 6.0 % | 4.2 % |
| 8-16 | rifle | 157 | 12.3 % | 5.3 % | 4.0 % |
| 8-16 | shotgun | 157 | 12.5 % | 4.9 % | 3.8 % |
| 17-24 | baton | 172 | 6.9 % | 3.5 % | 2.4 % |
| 17-24 | halberd | 172 | 6.9 % | 3.5 % | 2.1 % |
| 17-24 | rifle | 172 | 7.9 % | 4.1 % | 2.6 % |
| 17-24 | shotgun | 172 | 7.4 % | 4.2 % | 2.9 % |
| 25-30 | baton | 264 | 4.1 % | 2.0 % | 1.4 % |
| 25-30 | halberd | 264 | 4.1 % | 1.8 % | 1.5 % |
| 25-30 | rifle | 264 | 4.0 % | 2.0 % | 1.6 % |
| 25-30 | shotgun | 264 | 3.3 % | 1.8 % | 1.3 % |

### Useful finds by rarity (finds in brackets)

| Table | Worn | T1 | T2 | T3 | T4 | T5 | T6 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| current | +0 | 6.6 % (8680) | 7.5 % (5108) | 17.0 % (1696) | 20.2 % (644) | 30.0 % (360) | 83.3 % (36) |
| current | +7 | 3.2 % (8680) | 4.1 % (5108) | 9.3 % (1696) | 8.9 % (644) | 16.4 % (360) | 69.4 % (36) |
| current | +15 | 2.4 % (8680) | 2.9 % (5108) | 6.1 % (1696) | 7.6 % (644) | 15.6 % (360) | 69.4 % (36) |

## Compressed table beside the current one (task 1.3)

Recorded on 30 December 2026 with the rarity roles in place: `node scripts/rarity-sim.ts --seeds 101,103,107,109,113,127`.
These seeds are not the ones the enemy factors were fitted on. `ACTIVE_TIER_TABLE` in `src/sim/items/tierTables.ts`
stays on `current`. Three arms see the same finds, bosses and pickup rule: `current`, `compressed` (1.00 / 1.08 / 1.16 /
1.22 / 1.27 / 1.32, same enemies) and `retuned` (compressed, with weaker enemies). A ratio is the time of one fight
divided by the time of the same fight under `current`; 192 fights per calibration, 40 to 56 per band.

**Result: the compressed table passes only together with weaker enemies, and even then one gate fails: boss time at
calibration +7 is 7.8 % too long at levels 17-24 and 15.4 % at 25-30.**

- Enemy factors of `retuned` (`tests/unit/playthrough/scaling/rarity/retune.data.ts`, straight lines in between):
  health 1.00 at level 9, 0.94 at 13, 0.895 at 17, 0.88 at 22, 0.86 at 26, 0.82 at 30; damage 1.00 at 7, 0.955 at 11,
  0.925 at 17, 0.875 at 22, 0.825 at 26, 0.73 at 30. They come from the character sheets, not from these fights.
- Enemy armour stays: 6 on a boss is too little to matter. The player's lost armour and Retention are paid back through
  enemy damage, because the loss differs by calibration and Retention has no enemy side.
- One curve cannot serve all three calibrations at level 25-30. If time follows health, +7 needs at least 9.0 % less
  health than `retuned`, and +15 allows at most 8.4 % less. This is arithmetic, not a measurement. The factors were not
  changed after this run.
- Legendary finds lose most: 29 % useful under `current`, 12 % under `compressed`, below an Epic and a Rare. Decide this
  before a rollout; the skill change is not part of the pickup rule.
- The pickup rule reads damage times survival. It sees no craft slots, no donors, no pairs and no skill changes, so
  "useful" may undercount Tier 1, 2, 4 and 5.

A rollout (tasks 1.4 and 2.2) has to: set `ACTIVE_TIER_TABLE`, apply the two curves where enemy health and damage are
scaled by level, and decide what items in old saves keep, because their stats are stored and stay as they are.

### "compressed" against "current", median of paired fights

| Level | +0 time | +0 sheet DPS | +0 toughness | +7 time | +7 sheet DPS | +7 toughness | +15 time | +15 sheet DPS | +15 toughness |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1-7 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 |
| 8-16 | 1.099 | 0.951 | 0.971 | 1.058 | 0.948 | 0.960 | 1.049 | 1.000 | 0.965 |
| 17-24 | 1.162 | 0.878 | 0.912 | 1.231 | 0.866 | 0.852 | 1.139 | 0.890 | 0.914 |
| 25-30 | 1.320 | 0.829 | 0.830 | 1.316 | 0.791 | 0.789 | 1.201 | 0.879 | 0.789 |

### Gates of "compressed"

| Gate | Result | Measured |
| --- | --- | --- |
| Boss time at +0, all levels | FAIL | median ratio 1.094 over 192 fights |
| Boss time at +0, each level band | FAIL | 1-7: 1.000, 8-16: 1.099, 17-24: 1.162, 25-30: 1.320 |
| Survival at +0 | pass | won 92.7 %, before 93.2 % |
| Boss time at +7, all levels | FAIL | median ratio 1.091 over 192 fights |
| Boss time at +7, each level band | FAIL | 1-7: 1.000, 8-16: 1.058, 17-24: 1.231, 25-30: 1.316 |
| Survival at +7 | pass | won 95.8 %, before 96.9 % |
| Boss time at +15, all levels | pass | median ratio 1.040 over 192 fights |
| Boss time at +15, each level band | FAIL | 1-7: 1.000, 8-16: 1.049, 17-24: 1.139, 25-30: 1.201 |
| Survival at +15 | pass | won 99.0 %, before 100.0 % |
| Useful finds, about one in ten | pass | 9.4 % |
| Useful finds, more early than late | pass | 16.3 % up to level 16, 5.4 % after |

### "retuned" against "current", median of paired fights

| Level | +0 time | +0 sheet DPS | +0 toughness | +7 time | +7 sheet DPS | +7 toughness | +15 time | +15 sheet DPS | +15 toughness |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1-7 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 |
| 8-16 | 1.036 | 0.951 | 0.971 | 1.007 | 0.948 | 0.960 | 0.962 | 1.000 | 0.965 |
| 17-24 | 0.999 | 0.878 | 0.912 | 1.078 | 0.866 | 0.852 | 0.992 | 0.890 | 0.914 |
| 25-30 | 1.041 | 0.829 | 0.830 | 1.154 | 0.791 | 0.789 | 1.037 | 0.879 | 0.789 |

### Gates of "retuned"

| Gate | Result | Measured |
| --- | --- | --- |
| Boss time at +0, all levels | pass | median ratio 1.000 over 192 fights |
| Boss time at +0, each level band | pass | 1-7: 1.000, 8-16: 1.036, 17-24: 0.999, 25-30: 1.041 |
| Survival at +0 | pass | won 93.2 %, before 93.2 % |
| Boss time at +7, all levels | pass | median ratio 1.013 over 192 fights |
| Boss time at +7, each level band | FAIL | 1-7: 1.000, 8-16: 1.007, 17-24: 1.078, 25-30: 1.154 |
| Survival at +7 | pass | won 95.8 %, before 96.9 % |
| Boss time at +15, all levels | pass | median ratio 1.000 over 192 fights |
| Boss time at +15, each level band | pass | 1-7: 1.000, 8-16: 0.962, 17-24: 0.992, 25-30: 1.037 |
| Survival at +15 | pass | won 99.5 %, before 100.0 % |
| Useful finds, about one in ten | pass | 9.4 % |
| Useful finds, more early than late | pass | 16.3 % up to level 16, 5.4 % after |

### Useful finds by rarity (finds in brackets)

| Table | Worn | T1 | T2 | T3 | T4 | T5 | T6 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| current | +0 | 6.7 % (8488) | 8.6 % (5164) | 14.0 % (1760) | 13.6 % (740) | 29.0 % (424) | 100.0 % (40) |
| current | +7 | 3.5 % (8488) | 5.3 % (5164) | 8.0 % (1760) | 7.6 % (740) | 15.3 % (424) | 90.0 % (40) |
| current | +15 | 2.6 % (8488) | 4.3 % (5164) | 5.1 % (1760) | 5.7 % (740) | 7.8 % (424) | 65.0 % (40) |
| compressed | +0 | 7.0 % (8488) | 10.5 % (5164) | 14.2 % (1760) | 12.2 % (740) | 12.3 % (424) | 97.5 % (40) |
| compressed | +7 | 3.6 % (8488) | 5.6 % (5164) | 8.6 % (1760) | 6.2 % (740) | 5.0 % (424) | 75.0 % (40) |
| compressed | +15 | 2.6 % (8488) | 4.4 % (5164) | 5.1 % (1760) | 4.7 % (740) | 4.7 % (424) | 75.0 % (40) |
| retuned | +0 | 7.0 % (8488) | 10.5 % (5164) | 14.2 % (1760) | 12.2 % (740) | 12.3 % (424) | 97.5 % (40) |
| retuned | +7 | 3.6 % (8488) | 5.6 % (5164) | 8.6 % (1760) | 6.2 % (740) | 5.0 % (424) | 75.0 % (40) |
| retuned | +15 | 2.6 % (8488) | 4.4 % (5164) | 5.1 % (1760) | 4.7 % (740) | 4.7 % (424) | 75.0 % (40) |

## Rollout decision (tasks 1.4 and 2.2)

30 December 2026: the current table (1.00 / 1.14 / 1.32 / 1.56 / 1.88 / 2.35) stays. The flatter table missed the boss time gate at calibration +7 even with weaker enemies (1.08 at levels 17-24, 1.15 at 25-30), and useful Legendary finds fell from 29 % to 12 %. Its numbers and its enemy factors are removed from the code; the measurements above are the record. The rarity roles themselves are in the game.
