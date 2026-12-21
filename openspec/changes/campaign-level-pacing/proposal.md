# Proposal: Campaign level pacing

## Why

The level table (`docs/engineering/campaign-zone-level-table.md`, owner rule) plans level 2 to 3 at the end of Zone 1 and level 27 after 15 Zones. The live game does not come close:

- A scripted player reached level 3 after 8 s, level 5 after about 25 s and level 10 after about 2.5 min on the first map (seeds 7 and 11, 21 Dec 2026).
- A full clear of `corroded_noir` (about 1,465 kills on 3 floors) ends near level 24.
- Cause: one kill pays `18 + 8 x level` XP, tuned for maps with a few dozen enemies. Floors now hold 420 to 600.

Levels then mean nothing, rarity and chassis milestones pass unnoticed, and 14 of 15 Zones have nothing left to give.

## What Changes

- Each campaign Zone gets a fixed XP budget: the XP between its planned entry and exit level. Kills share that budget by enemy rank.
- The owner's level-difference factor (0.35 to 1.55) stays and applies on top.
- XP keeps fractions, so no kill is worth zero.
- After all 15 Zones are cleared, a Zone pays 11,860 XP, so 5 to 6 clears lead from level 27 to 30.
- A headless pacing test clears every reachable Zone and compares the level with the table.

## Capabilities

### New Capabilities
- None (new requirement *Zone XP budget* in `xp-leveling`).

### Modified Capabilities
- `xp-leveling`: *Kill XP*.

## Out of scope

- Rarity and drop tables (`progressive-rarity-unlock-pacing`).
- The level curve (100 x 1.22^n) and the level 30 cap.
- Making enemies use the fixed Zone level (separate bug bead).

## Open for the owner

- **Enemies per floor.** With this change a level takes hundreds of kills in Zone 1, because 420 to 600 enemies stand on each floor. The scripted player kills about 35 per minute, so Zone 1 takes roughly 40 minutes and Sector II's 12 floors about 3 hours. Options: (A, recommended) 150 to 200 enemies per campaign floor, in fewer but equally dense packs; (B) keep the numbers and open the exit at 70 % clearance; (C) keep both and accept long Zones.

## Impact

- `src/sim/systems/rating.ts`, `src/sim/tuning.ts`, `src/sim/systems/combat.ts` (kill call), `src/sim/save.ts` (fractional XP), Zone deploy in `src/sim/systems/flowZone.ts`.
- No new package or asset source.
