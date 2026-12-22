# Proposal: Bag care and left-behind loot

## Why

On the first map the 40 bag slots were full after about 2.5 minutes in two measured runs. From then on the interface works against the player:

- Changing floor deletes everything on the ground without a warning (`enterLevel` in `src/sim/systems/flowState.ts`), top-tier items included.
- Items are marked as junk one at a time, and a sold item is gone for good.
- One click equips at once, and lock and junk buttons sit in a panel that changes on hover.

## What Changes

- Valuable items left on a floor are sent to a recovery shelf in the outpost.
- Junk can be marked by tier in one action, and the last sales can be bought back.
- A single click or focus selects an item. Double-clicking, pressing Enter or choosing Equip equips it.

## Capabilities

### New Capabilities
- `bag-care`: recovery shelf, bulk junk, buyback, selection.

### Modified Capabilities
- None.

## Out of scope

- A stash shared by several characters. Owner, 21 Dec 2026: not for now; every character stays separate.
- Making the existing stash work at all (separate bug bead; it comes first), and the reset for a new character (`prologue-onboarding-zone` task 2.3).
- How many items drop (`progressive-rarity-unlock-pacing`) and hiding labels (`loot-filter`).
- Saving junk marks (`Collex-5a53`).

## Impact

- `src/sim/systems/flowState.ts`, `src/sim/economy/`, `src/sim/save.ts`, `src/game/hud/inventory.ts`.
- No new package or asset source.
