# Proposal: sell only consumables that work at Outpost II

## Why

The supply counter of Outpost II sells six consumables. Four do nothing, and the dearest one is a normal stim (Collex-rtwp).

## What Changes

- The counter sells none of the six until an item has an effect of its own (Collex-dj1g). The Slag-Guard Stim goes too: it did the same as the normal stim in the list below and cost more.
- The greeting no longer offers coolant.
- The restock tier row names what the current and the next tier give: the repair discount and the best heat shield.

## Impact

- Code: `act2FoundryHazards.ts`, `stations/merchant.ts`, `strings.ts`.
- Old saves load; their counts are kept for the later effects (Collex-dj1g).
- Visible: all six rows leave the merchant panel. Needs the owner's look.
