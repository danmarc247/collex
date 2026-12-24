# Proposal: Signature relics of Sectors II to IV

## Why

The three bosses of Sector I each own two signature relics, the Sector V bosses their trophies. The nine Zone bosses in between drop nothing of their own that changes how the player fights, so there is no reason to beat a particular one again.

## Owner decisions

- 23 Dec 2026: each boss of Sectors II, III and IV gets one signature relic, nine in total.
- 21 Dec 2026: agents pick relics and effects within the rarity gates (`GAME.md`).

## What Changes

- Nine new relics, one per Zone boss, on the drop rule Sector I already uses: tier 4, from character level 12, 20 % and rising.
- Each has its own trigger and its own result. None only adds a number, and none repeats another relic, gem, cue core, passive or skill.
- No effect can trigger itself or another of the nine without a new action of the player.
- One small visual cue per relic.
- `boss-signature-relics` now says that the rule of two relics is for Sector I.

## Capabilities

### New Capabilities
- `sector-signature-relics`: source, effects and loop safety of the nine relics.

### Modified Capabilities
- None.

## Out of scope

- Values of bosses, enemies or the player.
- The renamed tier 4 items of the Foundry reward table. They stay as they are.
- New icons: a relic shows the icon of its base item, as in Sector I.

## Impact

- `src/sim/items` (table, texts, ids), `src/sim/systems/relics` (one module per effect), one line each in `player.ts`, `projectiles.ts` and `combat/playerDamage.ts`, one new cue file in `src/game/view/fx`.
- No new package or asset source.
