# Proposal: Progressive Rarity Unlock Pacing

Revised 21 Dec 2026 on the owner's request: "Do not show any green/uncommon items early. We start strictly with common and progress slowly." The earlier text allowed Uncommon from level 1.

Owner decision the same day: "character level wins". Rarity unlocks by character level, not by campaign progress.

## Why

The live game is meant to keep levels 1 and 2 Common, but a new character still meets better items:

- **The gate reads enemy level.** Elites spawn up to 2 levels above a level 1 player and already drop Uncommon.
- **Other sources ignore the gate.** The first merchant shows Uncommon or better in 99 % of restocks. The Vending Machine never gives Common. Bounties, the boss dossier and Foundry loot have their own rules.
- **Three designs compete:** the live level curve, the unused campaign gates in `rarityPacing.ts`, and a third ceiling in `hubBounties.ts`.

## What Changes

1. **One ceiling, set by the character's level,** for every item source: Uncommon 3, Rare 6, Epic 12, Legendary 18, Artifact 25.
2. **One curve:** `dynamicRarityScaling.ts` owns gates and shares. The campaign gates in `rarityPacing.ts` and the ceiling in `hubBounties.ts` go. Pity and boss first-kill rewards stay, under the level gate.
3. **Green means Uncommon** on item surfaces, and nothing else.
4. **As before:** stronger beams, sounds and callouts per tier.

## Capabilities

- New: `progressive-rarity-pacing`.
- Changed in the open change `gameplay-rulebook`: *Tier weights*, *Merchant-09 stock*, *Vending Machine pull*.
- Extends the archived change `dynamic-character-level-rarity-scaling`, whose level gates stay.

## Out of Scope

- Item stats, affix ranges, calibration and scrap values.
- Removing items from old saves.
- Locking the Foundry in the hub gate (separate bug).
- New packages or assets.

## Open for the owner

Level 3 comes after about 3 to 7 kills, and a full clear of the first floor ends near level 13 (measured on Zone 1). Green items will therefore still appear within minutes. "Progress slowly" needs slower levelling early on; that is a separate change and needs a decision.
