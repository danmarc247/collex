# Proposal: Campaign level pacing

## Why

The owner wants the player at level 27 after all Zones except the final one, and then a repeatable grind to 30 (21 Dec 2026). The level table (`docs/engineering/campaign-zone-level-table.md`) plans the steps. The live game does not come close:

- A scripted player reached level 3 after 8 s, level 5 after about 25 s and level 10 after about 2.5 min on the first map (seeds 7 and 11, 21 Dec 2026).
- A full clear of `corroded_noir` (about 1,465 kills on 3 floors) ends near level 24.
- Cause: one kill pays `18 + 8 x level` XP, tuned for maps with a few dozen enemies. Floors now hold 420 to 600.

Levels then mean nothing, rarity and chassis milestones pass unnoticed, and 14 of 15 Zones have nothing left to give.

## What Changes

- Each campaign Zone gets a fixed XP budget: 1.15 times the XP between its planned entry and exit level. Floors share it equally; on a floor, enemies share it by rank.
- Enemies on the first pass use the Zone's fixed level. Once all 15 Zones are cleared, and after the finale, they follow the player's level.
- An enemy that was paid for once pays nothing when the same floor is started again.
- Sector V Zones use the levels 24, 25 and 26 of the table; the code had 25, 27 and 29.
- The owner's level-difference factor (0.35 to 1.55) stays and applies on top.
- Each floor keeps the Scrip, tape and redactions it paid before the enemy counts were lowered; one kill pays more instead. Items keep their chance per kill.
- XP keeps fractions, so no kill is worth zero.
- After all 15 Zones are cleared, a Zone pays 11,860 XP, so 5 to 6 clears lead from level 27 to 30.
- A headless pacing test clears all 15 Zones and compares the level with the table.

## Capabilities

### New Capabilities
- `zone-loot`: expected loot of a campaign floor.
- `xp-leveling` gets new requirements *Zone XP budget*, *Zone enemy level*, *Repeated floors* and *Kill shares on a floor*.

### Modified Capabilities
- `xp-leveling`: *Kill XP*.

## Out of scope

- Rarity (`progressive-rarity-unlock-pacing`), stims, boss and chest loot.
- The level curve (100 x 1.22^n) and the level 30 cap.
- How the save restarts a floor (`save-recovery-and-resume`).

## Owner decisions (21 Dec 2026)

- **Enemies per floor: A.** 150 to 200 per campaign floor, in fewer but equally dense packs. Built separately.
- **Level 27** after every Zone except the final one, then repeat Zones to 30.
- **After the finale** all Zones scale to the player's level; nothing else is planned yet.
- **Closing the game in a Zone** restarts the floor; enemies come back without paying twice.

## Impact

- New `src/sim/systems/campaignXp.ts`; `src/sim/systems/{rating,combat,enemies,flowState}.ts`; `src/sim/save.ts` (fractional XP, paid enemies); `src/sim/content/adapters/sector5Adapter.ts`; XP texts in the HUD.
- No new package or asset source.
