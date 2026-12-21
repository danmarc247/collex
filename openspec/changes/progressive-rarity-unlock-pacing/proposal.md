# Proposal: Progressive Rarity Unlock Pacing

Revised 21 Dec 2026 on the owner's request: "Do not show any green/uncommon items early. We start strictly with common and progress slowly." The earlier text allowed Uncommon from level 1.

## Why

The live game already keeps levels 1 and 2 Common for normal drops, but that does not hold in play:

- **Levels pass too fast.** Level 3 comes after about 3 to 7 kills, and a full clear of the first floor ends near level 13.
- **The gate reads enemy level.** Elites spawn up to 2 levels above a level 1 player and already drop Uncommon.
- **Other sources ignore the gate.** The first merchant shows Uncommon or better in 99 % of restocks. The Vending Machine never gives Common. Bounties, the boss dossier and Foundry loot have their own rules.
- **Three designs compete:** the live level curve, the unused `rarityPacing.ts`, and a third ceiling in `hubBounties.ts`.

## What Changes

1. **One ceiling, set by campaign progress,** for every item source. Common only until Zone 1 is cleared; then one tier per milestone.
2. **Slow rise:** shares keep the live curve but are read at the zone's level, so the first Uncommon drops are 4 %.
3. **Which design is live:** `dynamicRarityScaling.ts` owns the shares and `rarityPacing.ts` owns the ceiling, pity and boss milestones. The ceiling in `hubBounties.ts` goes.
4. **Green means Uncommon** on item surfaces, and nothing else.
5. **As before:** pity, first-kill boss rewards, and stronger beams, sounds and callouts per tier.

## Capabilities

- New: `progressive-rarity-pacing`.
- Changed in the open change `gameplay-rulebook`: *Tier weights*, *Merchant-09 stock*, *Vending Machine pull*.
- Replaces the archived `dynamic-character-level-rarity-scaling` rule that Uncommon unlocks at character level 3.

## Out of Scope

- Item stats, affix ranges, calibration and scrap values.
- Removing items from old saves.
- Locking the Foundry in the hub gate (separate bug).
- New packages or assets.

## Open for the owner

Is "Zone 1 cleared" the right moment for the first green item? Later would be the Sector 1 boss.
